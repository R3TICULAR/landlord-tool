import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RecurringService } from './recurring-service';

// ── Mocks ─────────────────────────────────────────────────────────

function mockPool() {
  return {
    query: vi.fn(),
  } as any;
}

function mockStripeGateway() {
  return {
    createSubscription: vi.fn().mockResolvedValue({
      subscriptionId: 'sub_123',
      status: 'active',
    }),
    cancelSubscription: vi.fn().mockResolvedValue({ status: 'canceled' }),
    retryInvoice: vi.fn().mockResolvedValue({ status: 'paid' }),
  } as any;
}

function mockPaymentService() {
  return {
    initiatePayment: vi.fn().mockResolvedValue({ id: 'pay_1', status: 'initiated' }),
  } as any;
}

function mockNotificationService() {
  return {
    sendEmail: vi.fn().mockResolvedValue(undefined),
    sendInApp: vi.fn().mockResolvedValue(undefined),
    broadcastStatusUpdate: vi.fn().mockResolvedValue(undefined),
  } as any;
}

const SCHEDULE_ROW = {
  id: 'sched_1',
  lease_id: 'lease_1',
  tenant_id: 'tenant_1',
  stripe_subscription_id: 'sub_123',
  stripe_price_id: 'price_abc',
  amount: 150000,
  day_of_month: 15,
  status: 'active',
  next_charge_date: new Date('2025-08-15'),
  created_at: new Date('2025-01-01'),
};

describe('RecurringService', () => {
  let pool: ReturnType<typeof mockPool>;
  let stripe: ReturnType<typeof mockStripeGateway>;
  let payments: ReturnType<typeof mockPaymentService>;
  let notifications: ReturnType<typeof mockNotificationService>;
  let service: RecurringService;

  beforeEach(() => {
    pool = mockPool();
    stripe = mockStripeGateway();
    payments = mockPaymentService();
    notifications = mockNotificationService();
    service = new RecurringService(pool, stripe, payments, notifications);
  });

  // ── createSchedule ──────────────────────────────────────────────

  describe('createSchedule', () => {
    it('creates a Stripe subscription and stores the schedule', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ id: 'sched_1', created_at: new Date() }] }) // INSERT
        .mockResolvedValueOnce({ rows: [] }); // UPDATE leases

      const result = await service.createSchedule({
        leaseId: 'lease_1',
        tenantId: 'tenant_1',
        customerId: 'cus_1',
        priceId: 'price_abc',
        amount: 150000,
        paymentMethodId: 'pm_1',
        dayOfMonth: 15,
      });

      expect(stripe.createSubscription).toHaveBeenCalledWith({
        customerId: 'cus_1',
        priceId: 'price_abc',
        paymentMethodId: 'pm_1',
        billingAnchorDay: 15,
      });
      expect(result.stripeSubscriptionId).toBe('sub_123');
      expect(result.dayOfMonth).toBe(15);
      expect(result.status).toBe('active');
      expect(result.amount).toBe(150000);
    });

    it('rejects dayOfMonth outside 1-28', async () => {
      await expect(
        service.createSchedule({
          leaseId: 'l', tenantId: 't', customerId: 'c',
          priceId: 'p', amount: 100, paymentMethodId: 'pm',
          dayOfMonth: 29,
        }),
      ).rejects.toThrow('dayOfMonth must be between 1 and 28');

      await expect(
        service.createSchedule({
          leaseId: 'l', tenantId: 't', customerId: 'c',
          priceId: 'p', amount: 100, paymentMethodId: 'pm',
          dayOfMonth: 0,
        }),
      ).rejects.toThrow('dayOfMonth must be between 1 and 28');
    });
  });

  // ── cancelSchedule ──────────────────────────────────────────────

  describe('cancelSchedule', () => {
    it('cancels the Stripe subscription and updates status', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [SCHEDULE_ROW] }) // getSchedule SELECT
        .mockResolvedValueOnce({ rows: [] }); // UPDATE

      const result = await service.cancelSchedule('sched_1');

      expect(stripe.cancelSubscription).toHaveBeenCalledWith('sub_123');
      expect(result.status).toBe('cancelled');
      // Verify the DB update was called with 'cancelled'
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("SET status = 'cancelled'"),
        ['sched_1'],
      );
    });
  });

  // ── getSchedule ─────────────────────────────────────────────────

  describe('getSchedule', () => {
    it('returns the schedule when found', async () => {
      pool.query.mockResolvedValueOnce({ rows: [SCHEDULE_ROW] });

      const schedule = await service.getSchedule('sched_1');
      expect(schedule.id).toBe('sched_1');
      expect(schedule.dayOfMonth).toBe(15);
    });

    it('throws when schedule not found', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.getSchedule('missing')).rejects.toThrow('not found');
    });
  });

  // ── getUpcomingPayments ─────────────────────────────────────────

  describe('getUpcomingPayments', () => {
    it('returns active schedules for a tenant', async () => {
      pool.query.mockResolvedValueOnce({
        rows: [
          { id: 's1', amount: 100000, next_charge_date: new Date('2025-08-01'), status: 'active' },
          { id: 's2', amount: 200000, next_charge_date: new Date('2025-09-01'), status: 'active' },
        ],
      });

      const upcoming = await service.getUpcomingPayments('tenant_1');
      expect(upcoming).toHaveLength(2);
      expect(upcoming[0].scheduleId).toBe('s1');
      expect(upcoming[1].amount).toBe(200000);
    });
  });

  // ── sendAdvanceNotice ───────────────────────────────────────────

  describe('sendAdvanceNotice', () => {
    it('sends notification when charge is within 3 days', async () => {
      const inTwoDays = new Date();
      inTwoDays.setDate(inTwoDays.getDate() + 2);

      pool.query.mockResolvedValueOnce({
        rows: [{ ...SCHEDULE_ROW, next_charge_date: inTwoDays }],
      });

      await service.sendAdvanceNotice('sched_1');

      expect(notifications.sendEmail).toHaveBeenCalledWith(
        'tenant_1',
        'recurring-advance-notice',
        expect.objectContaining({ subject: 'Upcoming Rent Payment' }),
      );
      expect(notifications.sendInApp).toHaveBeenCalled();
    });

    it('does not send notification when charge is more than 3 days away', async () => {
      const inFiveDays = new Date();
      inFiveDays.setDate(inFiveDays.getDate() + 5);

      pool.query.mockResolvedValueOnce({
        rows: [{ ...SCHEDULE_ROW, next_charge_date: inFiveDays }],
      });

      await service.sendAdvanceNotice('sched_1');

      expect(notifications.sendEmail).not.toHaveBeenCalled();
      expect(notifications.sendInApp).not.toHaveBeenCalled();
    });

    it('does not send notification for cancelled schedules', async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ ...SCHEDULE_ROW, status: 'cancelled' }],
      });

      await service.sendAdvanceNotice('sched_1');

      expect(notifications.sendEmail).not.toHaveBeenCalled();
    });
  });

  // ── handleRecurringCharge ───────────────────────────────────────

  describe('handleRecurringCharge', () => {
    it('processes charge through the payment pipeline', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [SCHEDULE_ROW] }) // getSchedule
        .mockResolvedValueOnce({ rows: [{ landlord_id: 'land_1', property_id: 'prop_1' }] }) // lease lookup
        .mockResolvedValueOnce({ rows: [] }); // UPDATE next_charge_date

      await service.handleRecurringCharge({
        scheduleId: 'sched_1',
        paymentMethodId: 'pm_1',
      });

      expect(payments.initiatePayment).toHaveBeenCalledWith({
        tenantId: 'tenant_1',
        landlordId: 'land_1',
        propertyId: 'prop_1',
        amount: 150000,
        paymentMethodId: 'pm_1',
      });
    });

    it('skips processing for non-active schedules', async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ ...SCHEDULE_ROW, status: 'cancelled' }],
      });

      await service.handleRecurringCharge({
        scheduleId: 'sched_1',
        paymentMethodId: 'pm_1',
      });

      expect(payments.initiatePayment).not.toHaveBeenCalled();
    });
  });

  // ── handleChargeFailure ─────────────────────────────────────────

  describe('handleChargeFailure', () => {
    it('retries the invoice on first failure', async () => {
      pool.query.mockResolvedValueOnce({ rows: [SCHEDULE_ROW] });

      const result = await service.handleChargeFailure({
        scheduleId: 'sched_1',
        invoiceId: 'inv_1',
        attemptNumber: 1,
      });

      expect(notifications.sendEmail).toHaveBeenCalled();
      expect(notifications.sendInApp).toHaveBeenCalled();
      expect(stripe.retryInvoice).toHaveBeenCalledWith('inv_1');
      expect(result.retried).toBe(true);
      expect(result.finalFailure).toBe(false);
    });

    it('retries on second failure', async () => {
      pool.query.mockResolvedValueOnce({ rows: [SCHEDULE_ROW] });

      const result = await service.handleChargeFailure({
        scheduleId: 'sched_1',
        invoiceId: 'inv_1',
        attemptNumber: 2,
      });

      expect(stripe.retryInvoice).toHaveBeenCalledWith('inv_1');
      expect(result.retried).toBe(true);
      expect(result.finalFailure).toBe(false);
    });

    it('pauses schedule after exhausting retries (attempt 3)', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [SCHEDULE_ROW] }) // getSchedule
        .mockResolvedValueOnce({ rows: [] }); // UPDATE status

      const result = await service.handleChargeFailure({
        scheduleId: 'sched_1',
        invoiceId: 'inv_1',
        attemptNumber: 3,
      });

      expect(stripe.retryInvoice).not.toHaveBeenCalled();
      expect(result.retried).toBe(false);
      expect(result.finalFailure).toBe(true);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining("SET status = 'paused'"),
        ['sched_1'],
      );
    });

    it('notifies tenant on every failed attempt', async () => {
      pool.query.mockResolvedValueOnce({ rows: [SCHEDULE_ROW] });

      await service.handleChargeFailure({
        scheduleId: 'sched_1',
        invoiceId: 'inv_1',
        attemptNumber: 1,
      });

      expect(notifications.sendEmail).toHaveBeenCalledWith(
        'tenant_1',
        'recurring-charge-failed',
        expect.objectContaining({
          subject: 'Rent Payment Failed',
          attempt: 1,
          maxAttempts: 3,
        }),
      );
      expect(notifications.sendInApp).toHaveBeenCalledWith(
        'tenant_1',
        expect.stringContaining('failed'),
        'warning',
      );
    });
  });
});
