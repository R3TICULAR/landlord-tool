import type { Pool } from 'pg';
import type { RecurringSchedule, RecurringScheduleStatus } from '@crypto-landlord/shared';
import type { StripeGateway } from './stripe-gateway';
import type { PaymentService } from './payment-service';
import type { NotificationService } from './notification-service';
/**
 * Upcoming payment projection for a recurring schedule.
 */
export interface UpcomingPayment {
    scheduleId: string;
    amount: number;
    nextChargeDate: Date;
    status: RecurringScheduleStatus;
}
/**
 * RecurringService manages recurring rent payment schedules via Stripe
 * subscriptions. Charges flow through the same settlement pipeline as
 * one-time payments.
 *
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5
 */
export declare class RecurringService {
    private pool;
    private stripeGateway;
    private paymentService;
    private notificationService;
    constructor(pool: Pool, stripeGateway: StripeGateway, paymentService: PaymentService, notificationService: NotificationService);
    /**
     * Create a recurring rent schedule backed by a Stripe subscription.
     *
     * - Day of month must be 1–28.
     * - Creates Stripe subscription anchored to the billing day.
     * - Stores a RecurringSchedule row linked to the lease.
     *
     * Requirements: 6.1
     */
    createSchedule(params: {
        leaseId: string;
        tenantId: string;
        customerId: string;
        priceId: string;
        amount: number;
        paymentMethodId: string;
        dayOfMonth: number;
    }): Promise<RecurringSchedule>;
    /**
     * Cancel a recurring schedule and its Stripe subscription.
     *
     * Requirements: 6.4
     */
    cancelSchedule(scheduleId: string): Promise<{
        status: string;
    }>;
    getSchedule(scheduleId: string): Promise<RecurringSchedule>;
    getUpcomingPayments(tenantId: string): Promise<UpcomingPayment[]>;
    /**
     * Send advance notice at least 3 days before the next charge date.
     *
     * Requirements: 6.3
     */
    sendAdvanceNotice(scheduleId: string): Promise<void>;
    /**
     * Process a recurring charge triggered by Stripe (e.g. via webhook).
     * Routes through the same settlement pipeline as one-time payments.
     *
     * Requirements: 6.2
     */
    handleRecurringCharge(params: {
        scheduleId: string;
        paymentMethodId: string;
    }): Promise<void>;
    /**
     * Handle a failed recurring charge with retry logic.
     *
     * Retries up to 2 times (MAX_CHARGE_RETRIES). Notifies the tenant
     * on each failed attempt (initial failure + retries = up to 3 notifications).
     *
     * Requirements: 6.5
     */
    handleChargeFailure(params: {
        scheduleId: string;
        invoiceId: string;
        attemptNumber: number;
    }): Promise<{
        retried: boolean;
        finalFailure: boolean;
    }>;
    private computeNextChargeDate;
    private rowToSchedule;
}
