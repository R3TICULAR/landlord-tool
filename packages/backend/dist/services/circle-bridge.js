"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CircleBridge = void 0;
/**
 * CircleBridge wraps Circle's REST APIs for USDC minting,
 * Stellar transfers, USDC redemption, and fiat payouts.
 *
 * All mutating calls include an idempotency key header derived
 * from PaymentRecord ID + stage name to prevent duplicate operations.
 */
class CircleBridge {
    baseUrl;
    apiKey;
    constructor(baseUrl, apiKey) {
        this.baseUrl = baseUrl.replace(/\/+$/, '');
        this.apiKey = apiKey;
    }
    // ── Helpers ─────────────────────────────────────────────────────
    headers(idempotencyKey) {
        const h = {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
        };
        if (idempotencyKey) {
            h['X-Request-Id'] = idempotencyKey;
        }
        return h;
    }
    async request(method, path, body, idempotencyKey) {
        const res = await fetch(`${this.baseUrl}${path}`, {
            method,
            headers: this.headers(idempotencyKey),
            ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Circle API error ${res.status}: ${text}`);
        }
        const json = (await res.json());
        return json.data;
    }
    // ── Minting (fiat → USDC) ───────────────────────────────────────
    async mintUSDC(params) {
        const data = await this.request('POST', '/v1/mints', {
            amount: {
                amount: (params.amount / 100).toFixed(2),
                currency: params.sourceCurrency,
            },
        }, params.idempotencyKey);
        return {
            mintId: data.id,
            usdcAmount: data.amount.amount,
            status: data.status,
        };
    }
    async getMintStatus(mintId) {
        const data = await this.request('GET', `/v1/mints/${mintId}`);
        return {
            status: data.status,
            usdcAmount: data.amount.amount,
        };
    }
    // ── Stellar Transfer ────────────────────────────────────────────
    async transferUSDC(params) {
        const data = await this.request('POST', '/v1/transfers', {
            source: { type: 'wallet', id: params.fromWalletId },
            destination: { type: 'wallet', id: params.toWalletId },
            amount: { amount: params.amount, currency: 'USD' },
            ...(params.stellarMemo ? { memo: params.stellarMemo } : {}),
        }, params.idempotencyKey);
        return {
            transferId: data.id,
            stellarTxHash: data.transactionHash,
            status: data.status,
        };
    }
    // ── Redemption (USDC → fiat) ────────────────────────────────────
    async redeemUSDC(params) {
        const data = await this.request('POST', '/v1/redemptions', {
            amount: { amount: params.amount, currency: params.destinationCurrency },
        }, params.idempotencyKey);
        return {
            redemptionId: data.id,
            status: data.status,
        };
    }
    // ── Payout ──────────────────────────────────────────────────────
    async payoutFiat(params) {
        const data = await this.request('POST', '/v1/payouts', {
            amount: {
                amount: (params.amount / 100).toFixed(2),
                currency: 'usd',
            },
            destination: { type: 'wire', id: params.bankAccountId },
        }, params.idempotencyKey);
        return {
            payoutId: data.id,
            status: data.status,
            estimatedArrival: new Date(data.estimatedArrival),
        };
    }
}
exports.CircleBridge = CircleBridge;
//# sourceMappingURL=circle-bridge.js.map