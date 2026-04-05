/**
 * CircleBridge wraps Circle's REST APIs for USDC minting,
 * Stellar transfers, USDC redemption, and fiat payouts.
 *
 * All mutating calls include an idempotency key header derived
 * from PaymentRecord ID + stage name to prevent duplicate operations.
 */
export class CircleBridge {
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.apiKey = apiKey;
  }

  // ── Helpers ─────────────────────────────────────────────────────

  private headers(idempotencyKey?: string): Record<string, string> {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.apiKey}`,
    };
    if (idempotencyKey) {
      h['X-Request-Id'] = idempotencyKey;
    }
    return h;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    idempotencyKey?: string,
  ): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: this.headers(idempotencyKey),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `Circle API error ${res.status}: ${text}`,
      );
    }

    const json = (await res.json()) as { data: T };
    return json.data;
  }

  // ── Minting (fiat → USDC) ───────────────────────────────────────

  async mintUSDC(params: {
    amount: number;
    sourceCurrency: 'usd';
    idempotencyKey: string;
  }): Promise<{ mintId: string; usdcAmount: string; status: string }> {
    const data = await this.request<{
      id: string;
      amount: { amount: string; currency: string };
      status: string;
    }>(
      'POST',
      '/v1/mints',
      {
        amount: {
          amount: (params.amount / 100).toFixed(2),
          currency: params.sourceCurrency,
        },
      },
      params.idempotencyKey,
    );

    return {
      mintId: data.id,
      usdcAmount: data.amount.amount,
      status: data.status,
    };
  }

  async getMintStatus(
    mintId: string,
  ): Promise<{ status: string; usdcAmount: string }> {
    const data = await this.request<{
      status: string;
      amount: { amount: string };
    }>('GET', `/v1/mints/${mintId}`);

    return {
      status: data.status,
      usdcAmount: data.amount.amount,
    };
  }

  // ── Stellar Transfer ────────────────────────────────────────────

  async transferUSDC(params: {
    fromWalletId: string;
    toWalletId: string;
    amount: string;
    stellarMemo?: string;
    idempotencyKey: string;
  }): Promise<{
    transferId: string;
    stellarTxHash: string;
    status: string;
  }> {
    const data = await this.request<{
      id: string;
      transactionHash: string;
      status: string;
    }>(
      'POST',
      '/v1/transfers',
      {
        source: { type: 'wallet', id: params.fromWalletId },
        destination: { type: 'wallet', id: params.toWalletId },
        amount: { amount: params.amount, currency: 'USD' },
        ...(params.stellarMemo ? { memo: params.stellarMemo } : {}),
      },
      params.idempotencyKey,
    );

    return {
      transferId: data.id,
      stellarTxHash: data.transactionHash,
      status: data.status,
    };
  }

  // ── Redemption (USDC → fiat) ────────────────────────────────────

  async redeemUSDC(params: {
    amount: string;
    destinationCurrency: 'usd';
    idempotencyKey: string;
  }): Promise<{ redemptionId: string; status: string }> {
    const data = await this.request<{
      id: string;
      status: string;
    }>(
      'POST',
      '/v1/redemptions',
      {
        amount: { amount: params.amount, currency: params.destinationCurrency },
      },
      params.idempotencyKey,
    );

    return {
      redemptionId: data.id,
      status: data.status,
    };
  }

  // ── Payout ──────────────────────────────────────────────────────

  async payoutFiat(params: {
    amount: number;
    bankAccountId: string;
    idempotencyKey: string;
  }): Promise<{
    payoutId: string;
    status: string;
    estimatedArrival: Date;
  }> {
    const data = await this.request<{
      id: string;
      status: string;
      estimatedArrival: string;
    }>(
      'POST',
      '/v1/payouts',
      {
        amount: {
          amount: (params.amount / 100).toFixed(2),
          currency: 'usd',
        },
        destination: { type: 'wire', id: params.bankAccountId },
      },
      params.idempotencyKey,
    );

    return {
      payoutId: data.id,
      status: data.status,
      estimatedArrival: new Date(data.estimatedArrival),
    };
  }
}
