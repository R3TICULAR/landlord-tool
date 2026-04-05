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

/** Max retry attempts for a failed recurring charge (Req 6.5). */
const MAX_CHARGE_RETRIES = 2;

/**
 * RecurringService manages recurring rent payment schedules via Stripe
 * subscriptions. Charges flow through the same settlement pipeline as
 * one-time payments.
 *
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.5
 */
export class RecurringService {
  constructor(
    private pool: Pool,
    private stripeGateway: StripeGateway,
    private paymentService: PaymentService,
    private notificationService: NotificationService,
  ) {}

  // ── 12.1: createSchedule ────────────────────────────────────────

  /**
   * Create a recurring rent schedule backed by a Stripe subscription.
   *
   * - Day of month must be 1–28.
   * - Creates Stripe subscription anchored to the billing day.
   * - Stores a RecurringSchedule row linked to the lease.
   *
   * Requirements: 6.1
   */
  async createSchedule(params: {
    leaseId: string;
    tenantId: string;
    customerId: string;
    priceId: string;
    amount: number;
    paymentMethodId: string;
    dayOfMonth: number;
  }): Promise<RecurringSchedule> {
    const { leaseId, tenantId, customerId, priceId, amount, paymentMethodId, dayOfMonth } = params;

    if (dayOfMonth < 1 || dayOfMonth > 28) {
      throw new Error('dayOfMonth must be between 1 and 28');
    }

    // Create Stripe subscription anchored to the billing day
    const sub = await this.stripeGateway.createSubscription({
      customerId,
      priceId,
      paymentMethodId,
      billingAnchorDay: dayOfMonth,
    });

    // Compute next charge date
    const nextChargeDate = this.computeNextChargeDate(dayOfMonth);

    const result = await this.pool.query<{
      id: string;
      created_at: Date;
    }>(
      `INSERT INTO recurring_schedules
         (lease_id, tenant_id, stripe_subscription_id, stripe_price_id, amount, day_of_month, status, next_charge_date)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', $7)
       RETURNING id, created_at`,
      [leaseId, tenantId, sub.subscriptionId, priceId, amount, dayOfMonth, nextChargeDate],
    );

    const row = result.rows[0];

    // Link schedule to lease
    await this.pool.query(
      `UPDATE leases SET recurring_schedule_id = $1, updated_at = NOW() WHERE id = $2`,
      [row.id, leaseId],
    );

    return {
      id: row.id,
      leaseId,
      tenantId,
      stripeSubscriptionId: sub.subscriptionId,
      stripePriceId: priceId,
      amount,
      dayOfMonth,
      status: 'active',
      nextChargeDate,
      createdAt: row.created_at,
    };
  }

  // ── 12.1: cancelSchedule ───────────────────────────────────────

  /**
   * Cancel a recurring schedule and its Stripe subscription.
   *
   * Requirements: 6.4
   */
  async cancelSchedule(scheduleId: string): Promise<{ status: string }> {
    const schedule = await this.getSchedule(scheduleId);

    await this.stripeGateway.cancelSubscription(schedule.stripeSubscriptionId);

    await this.pool.query(
      `UPDATE recurring_schedules SET status = 'cancelled' WHERE id = $1`,
      [scheduleId],
    );

    return { status: 'cancelled' };
  }

  // ── 12.1: getSchedule ──────────────────────────────────────────

  async getSchedule(scheduleId: string): Promise<RecurringSchedule> {
    const result = await this.pool.query(
      `SELECT * FROM recurring_schedules WHERE id = $1`,
      [scheduleId],
    );

    if (result.rows.length === 0) {
      throw new Error(`Recurring schedule ${scheduleId} not found`);
    }

    return this.rowToSchedule(result.rows[0]);
  }

  // ── 12.1: getUpcomingPayments ───────────────────────────────────

  async getUpcomingPayments(tenantId: string): Promise<UpcomingPayment[]> {
    const result = await this.pool.query(
      `SELECT id, amount, next_charge_date, status
       FROM recurring_schedules
       WHERE tenant_id = $1 AND status = 'active'
       ORDER BY next_charge_date ASC`,
      [tenantId],
    );

    return result.rows.map((row) => ({
      scheduleId: row.id as string,
      amount: row.amount as number,
      nextChargeDate: row.next_charge_date as Date,
      status: row.status as RecurringScheduleStatus,
    }));
  }

  // ── 12.1: sendAdvanceNotice ─────────────────────────────────────

  /**
   * Send advance notice at least 3 days before the next charge date.
   *
   * Requirements: 6.3
   */
  async sendAdvanceNotice(scheduleId: string): Promise<void> {
    const schedule = await this.getSchedule(scheduleId);

    if (schedule.status !== 'active') return;

    const now = new Date();
    const daysUntilCharge = Math.floor(
      (schedule.nextChargeDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (daysUntilCharge > 3) return; // too early — nothing to send yet
    if (daysUntilCharge < 0) return;  // already past

    const amountDisplay = (schedule.amount / 100).toFixed(2);

    await this.notificationService.sendEmail(schedule.tenantId, 'recurring-advance-notice', {
      subject: 'Upcoming Rent Payment',
      amount: `$${amountDisplay}`,
      chargeDate: schedule.nextChargeDate.toLocaleDateString(),
    });

    await this.notificationService.sendInApp(
      schedule.tenantId,
      `Your recurring rent payment of $${amountDisplay} will be charged on ${schedule.nextChargeDate.toLocaleDateString()}.`,
      'info',
    );
  }

  // ── 12.2: handleRecurringCharge ─────────────────────────────────

  /**
   * Process a recurring charge triggered by Stripe (e.g. via webhook).
   * Routes through the same settlement pipeline as one-time payments.
   *
   * Requirements: 6.2
   */
  async handleRecurringCharge(params: {
    scheduleId: string;
    paymentMethodId: string;
  }): Promise<void> {
    const schedule = await this.getSchedule(params.scheduleId);

    if (schedule.status !== 'active') return;

    // Look up the lease to get landlordId and propertyId
    const leaseResult = await this.pool.query<{
      landlord_id: string;
      property_id: string;
    }>(
      `SELECT landlord_id, property_id FROM leases WHERE id = $1`,
      [schedule.leaseId],
    );

    if (leaseResult.rows.length === 0) {
      throw new Error(`Lease ${schedule.leaseId} not found for recurring schedule`);
    }

    const lease = leaseResult.rows[0];

    // Process through the same pipeline as one-time payments (Req 6.2)
    await this.paymentService.initiatePayment({
      tenantId: schedule.tenantId,
      landlordId: lease.landlord_id,
      propertyId: lease.property_id,
      amount: schedule.amount,
      paymentMethodId: params.paymentMethodId,
    });

    // Advance next charge date
    const nextChargeDate = this.computeNextChargeDate(schedule.dayOfMonth);
    await this.pool.query(
      `UPDATE recurring_schedules SET next_charge_date = $1 WHERE id = $2`,
      [nextChargeDate, schedule.id],
    );
  }

  // ── 12.2: handleChargeFailure ───────────────────────────────────

  /**
   * Handle a failed recurring charge with retry logic.
   *
   * Retries up to 2 times (MAX_CHARGE_RETRIES). Notifies the tenant
   * on each failed attempt (initial failure + retries = up to 3 notifications).
   *
   * Requirements: 6.5
   */
  async handleChargeFailure(params: {
    scheduleId: string;
    invoiceId: string;
    attemptNumber: number;
  }): Promise<{ retried: boolean; finalFailure: boolean }> {
    const schedule = await this.getSchedule(params.scheduleId);
    const amountDisplay = (schedule.amount / 100).toFixed(2);

    // Notify tenant of the failed attempt
    await this.notificationService.sendEmail(schedule.tenantId, 'recurring-charge-failed', {
      subject: 'Rent Payment Failed',
      amount: `$${amountDisplay}`,
      attempt: params.attemptNumber,
      maxAttempts: MAX_CHARGE_RETRIES + 1,
    });

    await this.notificationService.sendInApp(
      schedule.tenantId,
      `Your rent payment of $${amountDisplay} failed (attempt ${params.attemptNumber} of ${MAX_CHARGE_RETRIES + 1}). Please update your payment method.`,
      'warning',
    );

    // If we haven't exhausted retries, retry the invoice
    if (params.attemptNumber <= MAX_CHARGE_RETRIES) {
      try {
        await this.stripeGateway.retryInvoice(params.invoiceId);
        return { retried: true, finalFailure: false };
      } catch {
        // Retry itself failed — will be called again by Stripe webhook
        return { retried: false, finalFailure: false };
      }
    }

    // All retries exhausted — pause the schedule
    await this.pool.query(
      `UPDATE recurring_schedules SET status = 'paused' WHERE id = $1`,
      [params.scheduleId],
    );

    return { retried: false, finalFailure: true };
  }

  // ── Private helpers ─────────────────────────────────────────────

  private computeNextChargeDate(dayOfMonth: number): Date {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    // If we're past the billing day this month, schedule for next month
    let next = new Date(year, month, dayOfMonth);
    if (next <= now) {
      next = new Date(year, month + 1, dayOfMonth);
    }

    return next;
  }

  private rowToSchedule(row: Record<string, unknown>): RecurringSchedule {
    return {
      id: row.id as string,
      leaseId: row.lease_id as string,
      tenantId: row.tenant_id as string,
      stripeSubscriptionId: row.stripe_subscription_id as string,
      stripePriceId: row.stripe_price_id as string,
      amount: row.amount as number,
      dayOfMonth: row.day_of_month as number,
      status: row.status as RecurringScheduleStatus,
      nextChargeDate: row.next_charge_date as Date,
      createdAt: row.created_at as Date,
    };
  }
}
