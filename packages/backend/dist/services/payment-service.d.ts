import type { Pool } from 'pg';
import type { PaymentRecord, PaginationParams, PaginatedResult, UserRole } from '@crypto-landlord/shared';
import type { FeeService } from './fee-service';
import type { StripeGateway } from './stripe-gateway';
import type { CircleBridge } from './circle-bridge';
import type { WalletService } from './wallet-service';
import type { ComplianceService } from './compliance-service';
import type { NotificationService } from './notification-service';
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
/**
 * PaymentService orchestrates the full payment lifecycle:
 * initiation, settlement pipeline, refunds, and status queries.
 *
 * Requirements: 1.1, 1.2, 1.4, 2.1–2.4, 3.1–3.4, 4.2, 5.1, 5.3–5.5,
 *               7.1, 9.1–9.5
 */
export declare class PaymentService {
    private pool;
    private feeService;
    private stripeGateway;
    private circleBridge;
    private walletService;
    private complianceService;
    private notificationService;
    private settlementQueue?;
    constructor(pool: Pool, feeService: FeeService, stripeGateway: StripeGateway, circleBridge: CircleBridge, walletService: WalletService, complianceService: ComplianceService, notificationService: NotificationService, settlementQueue?: PaymentQueue | undefined);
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
    initiatePayment(params: {
        tenantId: string;
        landlordId: string;
        propertyId: string;
        amount: number;
        paymentMethodId: string;
    }): Promise<PaymentRecord>;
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
    processSettlement(paymentId: string): Promise<PaymentRecord>;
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
    initiateRefund(paymentId: string, reason: string): Promise<RefundRecord>;
    /**
     * Return a PaymentRecord with fiat-friendly status labels.
     *
     * Requirements: 5.4
     */
    getPaymentStatus(paymentId: string): Promise<PaymentRecord & {
        statusLabel: string;
    }>;
    /**
     * Paginated payment history filtered by userId and role.
     *
     * Tenant view: date, amount, status
     * Landlord view: date, amount, status + tenant reference
     *
     * Requirements: 5.4, 5.5
     */
    getPaymentHistory(userId: string, role: UserRole, pagination: PaginationParams): Promise<PaginatedResult<Record<string, unknown>>>;
    /**
     * Load a PaymentRecord from the database by ID.
     */
    private loadPaymentRecord;
    /**
     * Load landlord details from the database.
     */
    private loadLandlord;
    /**
     * Transition a payment to a new status using the state machine,
     * persist the change, and optionally record a failure reason.
     */
    private transitionStatus;
    /**
     * Mark a payment as failed with a reason, notify tenant.
     */
    private failPayment;
    /**
     * Map a database row to a PaymentRecord interface.
     */
    private rowToPaymentRecord;
    /**
     * Build a PaymentRecord from partial data (used during initiation
     * before the full row is persisted).
     */
    private buildPaymentRecord;
}
