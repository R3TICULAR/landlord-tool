import type { Pool } from 'pg';
import type {
  PaymentRecord,
  PaymentStatus,
  PaginationParams,
  PaginatedResult,
  UserRole,
} from '@crypto-landlord/shared';
import type { FeeService } from './fee-service';
import type { StripeGateway } from './stripe-gateway';
import type { CircleBridge } from './circle-bridge';
import type { WalletService } from './wallet-service';
import type { ComplianceService } from './compliance-service';
import type { NotificationService } from './notification-service';
import { transitionPaymentStatus } from './payment-state-machine';
import { getFriendlyStatusLabel } from './notification-service';

// ── Settlement pipeline stage names (used for idempotency keys) ──

const STAGE = {
  STRIPE_CONFIRM: 'stripe_confirm',
  USDC_MINT: 'usdc_mint',
  STELLAR_TRANSFER: 'stellar_transfer',
  USDC_REDEEM: 'usdc_redeem',
  FIAT_PAYOUT: 'fiat_payout',
} as const;

// ── Retry configuration for Stellar failures ──

const STELLAR_RETRY_CONFIG = {
  maxRetries: 3,
  baseDelayMs: 2000, // 2s, 4s, 8s exponential backoff
};

// ── BullMQ queue/worker interfaces (minimal typing for orchestration) ──

export interface PaymentQueue {
  add(name: string, data: Record<string, unknown>, opts?: Record<string, unknown>): Promise<void>;
}

export interface RefundRecord {
  paymentId: string;
  refundId: string;
  amount: number;
  status: string;
  reason: string;
  createdAt: Date;
}

// ── Helper: sleep for retry delays ──

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * PaymentService orchestrates the full payment lifecycle:
 * initiation, settlement pipeline, refunds, and status queries.
 *
 * Requirements: 1.1, 1.2, 1.4, 2.1–2.4, 3.1–3.4, 4.2, 5.1, 5.3–5.5,
 *               7.1, 9.1–9.5
 */
export class PaymentService {
  constructor(
    private pool: Pool,
    private feeService: FeeService,
    private stripeGateway: StripeGateway,
    private circleBridge: CircleBridge,
    private walletService: WalletService,
    private complianceService: ComplianceService,
    private notificationService: NotificationService,
    private settlementQueue?: PaymentQueue,
  ) {}

  // ── 10.3: initiatePayment ───────────────────────────────────────

  /**
   * Initiate a one-time rent payment.
   *
   * 1. Check compliance status — reject if KYC failed or account restricted
   * 2. Create tenant custodial wallet on first payment
   * 3. Calculate fees via FeeService
   * 4. Create PaymentRecord (status = initiated)
   * 5. Create Stripe payment intent
   * 6. Enqueue settlement pipeline job
   *
   * Requirements: 1.1, 1.2, 1.4, 4.2, 7.1
   */
  async initiatePayment(params: {
    tenantId: string;
    landlordId: string;
    propertyId: string;
    amount: number;
    paymentMethodId: string;
  }): Promise<PaymentRecord> {
    const { tenantId, landlordId, propertyId, amount, paymentMethodId } = params;

    // 1. Check compliance — reject if restricted (Req 12.4)
    const compliance = await this.complianceService.getComplianceStatus(tenantId);
    if (compliance.restricted) {
      throw new Error('Payment rejected: account is restricted due to compliance requirements');
    }

    const landlordCompliance = await this.complianceService.getComplianceStatus(landlordId);
    if (landlordCompliance.restricted) {
      throw new Error('Payment rejected: landlord account is restricted due to compliance requirements');
    }

    // 2. Create tenant custodial wallet on first payment (Req 4.2)
    const existingWallet = await this.walletService.getWallet(tenantId);
    if (!existingWallet) {
      const { walletId } = await this.walletService.createWallet(tenantId, 'tenant');
      await this.walletService.ensureUSDCTrustline(walletId);
    }

    // 3. Calculate fees (Req 7.1)
    const fees = this.feeService.calculateServiceFee(amount, 'card');

    // 4. Create PaymentRecord with status = initiated (Req 1.4)
    const insertResult = await this.pool.query<{
      id: string;
      created_at: Date;
      updated_at: Date;
    }>(
      `INSERT INTO payment_records
         (tenant_id, landlord_id, property_id, amount, service_fee, total_charged, net_to_landlord, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'initiated')
       RETURNING id, created_at, updated_at`,
      [tenantId, landlordId, propertyId, amount, fees.serviceFee, fees.totalAmount, fees.netToLandlord],
    );

    const row = insertResult.rows[0];

    // 5. Create Stripe payment intent (Req 1.2)
    const intent = await this.stripeGateway.createPaymentIntent({
      amount: fees.totalAmount,
      currency: 'usd',
      paymentMethodId,
      tenantId,
      metadata: {
        paymentId: row.id,
        landlordId,
        propertyId,
      },
    });

    // Store Stripe intent ID on the record
    await this.pool.query(
      `UPDATE payment_records SET stripe_payment_intent_id = $1 WHERE id = $2`,
      [intent.intentId, row.id],
    );

    // 6. Enqueue settlement pipeline if queue is available
    if (this.settlementQueue) {
      await this.settlementQueue.add('processSettlement', { paymentId: row.id });
    }

    const paymentRecord = this.buildPaymentRecord({
      id: row.id,
      tenantId,
      landlordId,
      propertyId,
      amount,
      serviceFee: fees.serviceFee,
      totalCharged: fees.totalAmount,
      netToLandlord: fees.netToLandlord,
      status: 'initiated' as PaymentStatus,
      stripePaymentIntentId: intent.intentId,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });

    // Notify tenant (Req 5.3)
    await this.notificationService.broadcastStatusUpdate(row.id, 'initiated', tenantId);

    return paymentRecord;
  }

  // ── 10.4: processSettlement ─────────────────────────────────────

  /**
   * Execute the 5-stage settlement pipeline for a payment.
   *
   * Stage 1: Confirm Stripe payment (webhook-driven)
   * Stage 2: Mint USDC via CircleBridge (idempotent)
   * Stage 3: Transfer USDC on Stellar to landlord wallet
   * Stage 4: Redeem USDC to fiat via CircleBridge
   * Stage 5: Payout fiat to landlord bank account
   *
   * Each stage updates PaymentRecord status and emits a notification.
   * Stellar failures retry with exponential backoff (2s, 4s, 8s), max 3 retries.
   *
   * Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.4
   */
  async processSettlement(paymentId: string): Promise<PaymentRecord> {
    let record = await this.loadPaymentRecord(paymentId);

    // ── Stage 1: Confirm Stripe payment ──
    if (record.status === 'initiated') {
      const { status } = await this.stripeGateway.confirmPaymentIntent(
        record.stripePaymentIntentId!,
      );

      if (status !== 'succeeded') {
        return this.failPayment(record, `Stripe confirmation failed: ${status}`);
      }

      record = await this.transitionStatus(record, 'processing');
      await this.notificationService.broadcastStatusUpdate(paymentId, 'processing', record.tenantId);
      await this.notificationService.sendInApp(
        record.tenantId,
        'Your payment has been received and is being processed.',
        'info',
      );
    }

    // ── Stage 2: Mint USDC via Circle (idempotent) ──
    if (record.status === 'processing' && !record.circleMintId) {
      try {
        const idempotencyKey = `${paymentId}:${STAGE.USDC_MINT}`;
        const mint = await this.circleBridge.mintUSDC({
          amount: record.amount,
          sourceCurrency: 'usd',
          idempotencyKey,
        });

        await this.pool.query(
          `UPDATE payment_records
           SET circle_mint_id = $1, fiat_to_usdc_rate = 1.0, updated_at = NOW()
           WHERE id = $2`,
          [mint.mintId, paymentId],
        );

        record = await this.loadPaymentRecord(paymentId);
      } catch (err) {
        return this.failPayment(record, `USDC minting failed: ${(err as Error).message}`);
      }
    }

    // ── Stage 3: Transfer USDC on Stellar to landlord wallet ──
    if (record.status === 'processing' && record.circleMintId && !record.stellarTxHash) {
      const tenantWallet = await this.walletService.getWallet(record.tenantId);
      const landlordWallet = await this.walletService.getWallet(record.landlordId);

      if (!tenantWallet || !landlordWallet) {
        return this.failPayment(record, 'Missing custodial wallet for tenant or landlord');
      }

      const idempotencyKey = `${paymentId}:${STAGE.STELLAR_TRANSFER}`;
      const usdcAmount = (record.amount / 100).toFixed(2);

      let transfer: { transferId: string; stellarTxHash: string; status: string } | null = null;

      // Retry with exponential backoff for Stellar failures (Req 2.4)
      for (let attempt = 0; attempt <= STELLAR_RETRY_CONFIG.maxRetries; attempt++) {
        try {
          transfer = await this.circleBridge.transferUSDC({
            fromWalletId: tenantWallet.walletId,
            toWalletId: landlordWallet.walletId,
            amount: usdcAmount,
            idempotencyKey,
          });
          break; // success
        } catch (err) {
          if (attempt < STELLAR_RETRY_CONFIG.maxRetries) {
            const delay = STELLAR_RETRY_CONFIG.baseDelayMs * Math.pow(2, attempt);
            await sleep(delay);
          } else {
            return this.failPayment(
              record,
              `Stellar transfer failed after ${STELLAR_RETRY_CONFIG.maxRetries} retries: ${(err as Error).message}`,
            );
          }
        }
      }

      if (transfer) {
        await this.pool.query(
          `UPDATE payment_records
           SET stellar_tx_hash = $1, status = 'settled', settled_at = NOW(), updated_at = NOW()
           WHERE id = $2`,
          [transfer.stellarTxHash, paymentId],
        );

        record = await this.loadPaymentRecord(paymentId);
        await this.notificationService.broadcastStatusUpdate(paymentId, 'settled', record.tenantId);
        await this.notificationService.sendInApp(
          record.tenantId,
          'Your payment has been settled successfully.',
          'success',
        );
      }
    }

    // ── Stage 4: Redeem USDC to fiat via Circle ──
    if (record.status === 'settled' && !record.circleRedemptionId) {
      try {
        const idempotencyKey = `${paymentId}:${STAGE.USDC_REDEEM}`;
        const usdcAmount = (record.amount / 100).toFixed(2);

        const redemption = await this.circleBridge.redeemUSDC({
          amount: usdcAmount,
          destinationCurrency: 'usd',
          idempotencyKey,
        });

        await this.pool.query(
          `UPDATE payment_records
           SET circle_redemption_id = $1, usdc_to_fiat_rate = 1.0, updated_at = NOW()
           WHERE id = $2`,
          [redemption.redemptionId, paymentId],
        );

        record = await this.loadPaymentRecord(paymentId);
      } catch (err) {
        return this.failPayment(record, `USDC redemption failed: ${(err as Error).message}`);
      }
    }

    // ── Stage 5: Payout fiat to landlord bank account ──
    if (record.status === 'settled' && record.circleRedemptionId && !record.circlePayoutId) {
      const landlord = await this.loadLandlord(record.landlordId);

      if (!landlord.bankAccountId) {
        return this.failPayment(record, 'Landlord has no registered bank account');
      }

      try {
        const idempotencyKey = `${paymentId}:${STAGE.FIAT_PAYOUT}`;

        const payout = await this.circleBridge.payoutFiat({
          amount: record.netToLandlord,
          bankAccountId: landlord.bankAccountId,
          idempotencyKey,
        });

        await this.pool.query(
          `UPDATE payment_records
           SET circle_payout_id = $1, status = 'paid_out', paid_out_at = NOW(), updated_at = NOW()
           WHERE id = $2`,
          [payout.payoutId, paymentId],
        );

        record = await this.loadPaymentRecord(paymentId);
        await this.notificationService.broadcastStatusUpdate(paymentId, 'paid_out', record.landlordId);
        await this.notificationService.sendInApp(
          record.landlordId,
          `Funds of $${(record.netToLandlord / 100).toFixed(2)} have been transferred to your bank account.`,
          'success',
        );
        await this.notificationService.sendInApp(
          record.tenantId,
          'Your payment has been completed and funds transferred to your landlord.',
          'success',
        );
      } catch (err) {
        return this.failPayment(record, `Fiat payout failed: ${(err as Error).message}`);
      }
    }

    return record;
  }

  // ── 10.8: initiateRefund ────────────────────────────────────────

  /**
   * Initiate a refund with pipeline-stage-aware logic.
   *
   * Pre-settlement (status = processing):
   *   → Stripe refund for full totalCharged
   *
   * Post-settlement (status = settled):
   *   → Reverse USDC transfer on Stellar
   *   → Redeem reversed USDC to fiat
   *   → Stripe refund to tenant
   *
   * Updates PaymentRecord: current → failed → refunding → refunded
   * Notifies tenant; escalates to operator on failure.
   *
   * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5
   */
  async initiateRefund(paymentId: string, reason: string): Promise<RefundRecord> {
    let record = await this.loadPaymentRecord(paymentId);
    const originalStatus = record.status;

    // Transition to failed first
    if (record.status === 'processing' || record.status === 'settled') {
      record = await this.transitionStatus(record, 'failed', reason);
      await this.notificationService.broadcastStatusUpdate(paymentId, 'failed', record.tenantId);
    }

    // Transition to refunding
    record = await this.transitionStatus(record, 'refunding');
    await this.notificationService.broadcastStatusUpdate(paymentId, 'refunding', record.tenantId);
    await this.notificationService.sendInApp(
      record.tenantId,
      `A refund of $${(record.totalCharged / 100).toFixed(2)} is being processed. Please allow up to 5 business days.`,
      'info',
    );

    try {
      // Post-settlement: reverse USDC transfer and redeem (Req 9.2)
      if (originalStatus === 'settled' && record.stellarTxHash) {
        const tenantWallet = await this.walletService.getWallet(record.tenantId);
        const landlordWallet = await this.walletService.getWallet(record.landlordId);

        if (tenantWallet && landlordWallet) {
          const usdcAmount = (record.amount / 100).toFixed(2);
          const reverseIdempotencyKey = `${paymentId}:reverse_transfer`;

          // Reverse: transfer USDC from landlord back to tenant
          await this.circleBridge.transferUSDC({
            fromWalletId: landlordWallet.walletId,
            toWalletId: tenantWallet.walletId,
            amount: usdcAmount,
            idempotencyKey: reverseIdempotencyKey,
          });

          // Redeem reversed USDC to fiat
          const redeemIdempotencyKey = `${paymentId}:reverse_redeem`;
          await this.circleBridge.redeemUSDC({
            amount: usdcAmount,
            destinationCurrency: 'usd',
            idempotencyKey: redeemIdempotencyKey,
          });
        }
      }

      // Stripe refund for full totalCharged (Req 9.1)
      const refund = await this.stripeGateway.refundPayment(
        record.stripePaymentIntentId!,
        record.totalCharged,
      );

      // Transition to refunded
      await this.pool.query(
        `UPDATE payment_records SET refund_id = $1, status = 'refunded', updated_at = NOW() WHERE id = $2`,
        [refund.refundId, paymentId],
      );

      record = await this.loadPaymentRecord(paymentId);
      await this.notificationService.broadcastStatusUpdate(paymentId, 'refunded', record.tenantId);
      await this.notificationService.sendInApp(
        record.tenantId,
        `Your refund of $${(record.totalCharged / 100).toFixed(2)} has been completed.`,
        'success',
      );

      return {
        paymentId,
        refundId: refund.refundId,
        amount: record.totalCharged,
        status: 'refunded',
        reason,
        createdAt: new Date(),
      };
    } catch (err) {
      // Escalate to operator on refund failure (Req 9.5)
      await this.notificationService.sendInApp(
        record.tenantId,
        'Your refund is being reviewed. We apologize for the delay and will update you shortly.',
        'warning',
      );

      // Notify operator (use landlordId as proxy for operator escalation)
      await this.notificationService.sendInApp(
        record.landlordId,
        `Refund failed for payment ${paymentId}: ${(err as Error).message}. Manual intervention required.`,
        'warning',
      );

      throw new Error(`Refund failed for payment ${paymentId}: ${(err as Error).message}`);
    }
  }

  // ── 10.11: getPaymentStatus ─────────────────────────────────────

  /**
   * Return a PaymentRecord with fiat-friendly status labels.
   *
   * Requirements: 5.4
   */
  async getPaymentStatus(paymentId: string): Promise<PaymentRecord & { statusLabel: string }> {
    const record = await this.loadPaymentRecord(paymentId);
    return {
      ...record,
      statusLabel: getFriendlyStatusLabel(record.status),
    };
  }

  // ── 10.11: getPaymentHistory ────────────────────────────────────

  /**
   * Paginated payment history filtered by userId and role.
   *
   * Tenant view: date, amount, status
   * Landlord view: date, amount, status + tenant reference
   *
   * Requirements: 5.4, 5.5
   */
  async getPaymentHistory(
    userId: string,
    role: UserRole,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, pageSize } = pagination;
    const offset = (page - 1) * pageSize;

    const filterColumn = role === 'tenant' ? 'tenant_id' : 'landlord_id';

    // Count total
    const countResult = await this.pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM payment_records WHERE ${filterColumn} = $1`,
      [userId],
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Fetch page
    const dataResult = await this.pool.query(
      `SELECT * FROM payment_records
       WHERE ${filterColumn} = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, pageSize, offset],
    );

    const data = dataResult.rows.map((row) => {
      const base: Record<string, unknown> = {
        paymentId: row.id,
        date: row.created_at,
        amount: row.amount,
        currency: 'USD',
        status: row.status,
        statusLabel: getFriendlyStatusLabel(row.status),
      };

      // Landlord view additionally shows tenant reference (Req 5.5)
      if (role === 'landlord') {
        base.tenantId = row.tenant_id;
      }

      return base;
    });

    return {
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  // ── Private helpers ─────────────────────────────────────────────

  /**
   * Load a PaymentRecord from the database by ID.
   */
  private async loadPaymentRecord(paymentId: string): Promise<PaymentRecord> {
    const result = await this.pool.query(
      `SELECT * FROM payment_records WHERE id = $1`,
      [paymentId],
    );

    if (result.rows.length === 0) {
      throw new Error(`Payment record ${paymentId} not found`);
    }

    const row = result.rows[0];
    return this.rowToPaymentRecord(row);
  }

  /**
   * Load landlord details from the database.
   */
  private async loadLandlord(landlordId: string): Promise<{
    bankAccountId: string | null;
  }> {
    const result = await this.pool.query<{ bank_account_id: string | null }>(
      `SELECT bank_account_id FROM landlords WHERE id = $1`,
      [landlordId],
    );

    if (result.rows.length === 0) {
      throw new Error(`Landlord ${landlordId} not found`);
    }

    return { bankAccountId: result.rows[0].bank_account_id };
  }

  /**
   * Transition a payment to a new status using the state machine,
   * persist the change, and optionally record a failure reason.
   */
  private async transitionStatus(
    record: PaymentRecord,
    to: PaymentStatus,
    failureReason?: string,
  ): Promise<PaymentRecord> {
    // Validate via state machine — throws on invalid transition
    transitionPaymentStatus(record.status, to);

    const updates: string[] = [`status = '${to}'`, `updated_at = NOW()`];
    if (failureReason) {
      updates.push(`failure_reason = '${failureReason.replace(/'/g, "''")}'`);
    }

    await this.pool.query(
      `UPDATE payment_records SET ${updates.join(', ')} WHERE id = $1`,
      [record.id],
    );

    return this.loadPaymentRecord(record.id);
  }

  /**
   * Mark a payment as failed with a reason, notify tenant.
   */
  private async failPayment(record: PaymentRecord, reason: string): Promise<PaymentRecord> {
    const updated = await this.transitionStatus(record, 'failed', reason);
    await this.notificationService.broadcastStatusUpdate(record.id, 'failed', record.tenantId);
    await this.notificationService.sendInApp(
      record.tenantId,
      'There was an issue processing your payment. A refund will be initiated if applicable.',
      'warning',
    );
    return updated;
  }

  /**
   * Map a database row to a PaymentRecord interface.
   */
  private rowToPaymentRecord(row: Record<string, unknown>): PaymentRecord {
    return {
      id: row.id as string,
      tenantId: row.tenant_id as string,
      landlordId: row.landlord_id as string,
      propertyId: row.property_id as string,
      amount: row.amount as number,
      serviceFee: row.service_fee as number,
      totalCharged: row.total_charged as number,
      netToLandlord: row.net_to_landlord as number,
      status: row.status as PaymentStatus,
      stripePaymentIntentId: (row.stripe_payment_intent_id as string) ?? null,
      circleMintId: (row.circle_mint_id as string) ?? null,
      stellarTxHash: (row.stellar_tx_hash as string) ?? null,
      circleRedemptionId: (row.circle_redemption_id as string) ?? null,
      circlePayoutId: (row.circle_payout_id as string) ?? null,
      fiatToUsdcRate: (row.fiat_to_usdc_rate as number) ?? null,
      usdcToFiatRate: (row.usdc_to_fiat_rate as number) ?? null,
      refundId: (row.refund_id as string) ?? null,
      failureReason: (row.failure_reason as string) ?? null,
      createdAt: row.created_at as Date,
      updatedAt: row.updated_at as Date,
      settledAt: (row.settled_at as Date) ?? null,
      paidOutAt: (row.paid_out_at as Date) ?? null,
    };
  }

  /**
   * Build a PaymentRecord from partial data (used during initiation
   * before the full row is persisted).
   */
  private buildPaymentRecord(partial: {
    id: string;
    tenantId: string;
    landlordId: string;
    propertyId: string;
    amount: number;
    serviceFee: number;
    totalCharged: number;
    netToLandlord: number;
    status: PaymentStatus;
    stripePaymentIntentId: string;
    createdAt: Date;
    updatedAt: Date;
  }): PaymentRecord {
    return {
      ...partial,
      circleMintId: null,
      stellarTxHash: null,
      circleRedemptionId: null,
      circlePayoutId: null,
      fiatToUsdcRate: null,
      usdcToFiatRate: null,
      refundId: null,
      failureReason: null,
      settledAt: null,
      paidOutAt: null,
    };
  }
}
