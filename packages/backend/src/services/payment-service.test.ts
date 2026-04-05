import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PaymentService } from './payment-service';
import type { PaymentStatus } from '@crypto-landlord/shared';

// ── Mock factories ──────────────────────────────────────────────

function mockPool(rows: Record<string, unknown>[] = []) {
  return {
    query: vi.fn().mockResolvedValue({ rows, rowCount: rows.length }),
  } as any;
}

function mockFeeService() {
  return {
    calculateServiceFee: vi.fn().mockReturnValue({
      serviceFee: 500,
      totalAmount: 100_500,
      netToLandlord: 99_000,
    }),
  } as any;
}

function mockStripeGateway() {
  return {
    createPaymentIntent: vi.fn().mockResolvedValue({
      intentId: 'pi_test_123',
      clientSecret: 'secret',
      status: 'requires_confirmation',
    }),
    confirmPaymentIntent: vi.fn().mockResolvedValue({ status: 'succeeded' }),
    refundPayment: vi.fn().mockResolvedValue({ refundId: 're_test_123', status: 'succeeded' }),
  } as any;
}

function mockCircleBridge() {
  return {
    mintUSDC: vi.fn().mockResolvedValue({ mintId: 'mint_1', usdcAmount: '1000.00', status: 'complete' }),
    transferUSDC: vi.fn().mockResolvedValue({ transferId: 'tx_1', stellarTxHash: 'hash_abc', status: 'complete' }),
    redeemUSDC: vi.fn().mockResolvedValue({ redemptionId: 'red_1', status: 'complete' }),
    payoutFiat: vi.fn().mockResolvedValue({ payoutId: 'po_1', status: 'complete', estimatedArrival: new Date() }),
  } as any;
}

function mockWalletService() {
  return {
    getWallet: vi.fn().mockResolvedValue({ walletId: 'w_1', publicKey: 'GPUB1' }),
    createWallet: vi.fn().mockResolvedValue({ walletId: 'w_new', publicKey: 'GPUB_NEW' }),
    ensureUSDCTrustline: vi.fn().mockResolvedValue({ status: 'created' }),
  } as any;
}

function mockComplianceService(restricted = false) {
  return {
    getComplianceStatus: vi.fn().mockResolvedValue({
      kycVerified: !restricted,
      sanctionsCleared: !restricted,
      restricted,
    }),
  } as any;
}

function mockNotificationService() {
  return {
    broadcastStatusUpdate: vi.fn().mockResolvedValue(undefined),
    sendInApp: vi.fn().mockResolvedValue(undefined),
    sendEmail: vi.fn().mockResolvedValue(undefined),
  } as any;
}

const NOW = new Date('2024-06-01T12:00:00Z');

function makePaymentRow(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    id: 'pay_1',
    tenant_id: 'tenant_1',
    landlord_id: 'landlord_1',
    property_id: 'prop_1',
    amount: 100_000,
    service_fee: 500,
    total_charged: 100_500,
    net_to_landlord: 99_000,
    status: 'initiated' as PaymentStatus,
    stripe_payment_intent_id: 'pi_test_123',
    circle_mint_id: null,
    stellar_tx_hash: null,
    circle_redemption_id: null,
    circle_payout_id: null,
    fiat_to_usdc_rate: null,
    usdc_to_fiat_rate: null,
    refund_id: null,
    failure_reason: null,
    created_at: NOW,
    updated_at: NOW,
    settled_at: null,
    paid_out_at: null,
    ...overrides,
  };
}

// ── initiatePayment tests ───────────────────────────────────────

describe('PaymentService.initiatePayment', () => {
  it('creates a payment record and Stripe intent for a valid request', async () => {
    const pool = mockPool();
    // INSERT returning id
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 'pay_1', created_at: NOW, updated_at: NOW }],
      rowCount: 1,
    });
    // UPDATE stripe intent
    pool.query.mockResolvedValueOnce({ rows: [], rowCount: 1 });

    const feeService = mockFeeService();
    const stripe = mockStripeGateway();
    const wallet = mockWalletService();
    const compliance = mockComplianceService(false);
    const notifications = mockNotificationService();

    const svc = new PaymentService(
      pool, feeService, stripe, mockCircleBridge(),
      wallet, compliance, notifications,
    );

    const result = await svc.initiatePayment({
      tenantId: 'tenant_1',
      landlordId: 'landlord_1',
      propertyId: 'prop_1',
      amount: 100_000,
      paymentMethodId: 'pm_card',
    });

    expect(result.id).toBe('pay_1');
    expect(result.status).toBe('initiated');
    expect(result.stripePaymentIntentId).toBe('pi_test_123');
    expect(result.serviceFee).toBe(500);
    expect(result.totalCharged).toBe(100_500);
    expect(feeService.calculateServiceFee).toHaveBeenCalledWith(100_000, 'card');
    expect(stripe.createPaymentIntent).toHaveBeenCalled();
    expect(notifications.broadcastStatusUpdate).toHaveBeenCalledWith('pay_1', 'initiated', 'tenant_1');
  });

  it('rejects payment when tenant compliance is restricted', async () => {
    const svc = new PaymentService(
      mockPool(), mockFeeService(), mockStripeGateway(), mockCircleBridge(),
      mockWalletService(), mockComplianceService(true), mockNotificationService(),
    );

    await expect(
      svc.initiatePayment({
        tenantId: 'tenant_1',
        landlordId: 'landlord_1',
        propertyId: 'prop_1',
        amount: 100_000,
        paymentMethodId: 'pm_card',
      }),
    ).rejects.toThrow('account is restricted');
  });

  it('creates a wallet for tenant on first payment', async () => {
    const wallet = mockWalletService();
    wallet.getWallet.mockResolvedValueOnce(null); // no existing wallet for tenant
    wallet.getWallet.mockResolvedValueOnce({ walletId: 'w_1', publicKey: 'GPUB1' }); // landlord check later

    const pool = mockPool();
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 'pay_1', created_at: NOW, updated_at: NOW }],
      rowCount: 1,
    });
    pool.query.mockResolvedValueOnce({ rows: [], rowCount: 1 });

    const compliance = mockComplianceService(false);
    // Need two calls: tenant + landlord
    compliance.getComplianceStatus
      .mockResolvedValueOnce({ kycVerified: true, sanctionsCleared: true, restricted: false })
      .mockResolvedValueOnce({ kycVerified: true, sanctionsCleared: true, restricted: false });

    const svc = new PaymentService(
      pool, mockFeeService(), mockStripeGateway(), mockCircleBridge(),
      wallet, compliance, mockNotificationService(),
    );

    await svc.initiatePayment({
      tenantId: 'tenant_1',
      landlordId: 'landlord_1',
      propertyId: 'prop_1',
      amount: 50_000,
      paymentMethodId: 'pm_card',
    });

    expect(wallet.createWallet).toHaveBeenCalledWith('tenant_1', 'tenant');
    expect(wallet.ensureUSDCTrustline).toHaveBeenCalled();
  });
});

// ── processSettlement tests ─────────────────────────────────────

describe('PaymentService.processSettlement', () => {
  it('runs all 5 stages to paid_out for a happy-path payment', async () => {
    const pool = mockPool();
    const stripe = mockStripeGateway();
    const circle = mockCircleBridge();
    const wallet = mockWalletService();
    const notifications = mockNotificationService();

    // Stage tracking: loadPaymentRecord is called multiple times
    const initiatedRow = makePaymentRow({ status: 'initiated' });
    const processingRow = makePaymentRow({ status: 'processing', circle_mint_id: null });
    const processingWithMintRow = makePaymentRow({ status: 'processing', circle_mint_id: 'mint_1' });
    const settledRow = makePaymentRow({
      status: 'settled',
      circle_mint_id: 'mint_1',
      stellar_tx_hash: 'hash_abc',
      settled_at: NOW,
    });
    const settledWithRedemptionRow = makePaymentRow({
      status: 'settled',
      circle_mint_id: 'mint_1',
      stellar_tx_hash: 'hash_abc',
      circle_redemption_id: 'red_1',
      settled_at: NOW,
    });
    const paidOutRow = makePaymentRow({
      status: 'paid_out',
      circle_mint_id: 'mint_1',
      stellar_tx_hash: 'hash_abc',
      circle_redemption_id: 'red_1',
      circle_payout_id: 'po_1',
      settled_at: NOW,
      paid_out_at: NOW,
    });

    // Mock pool.query calls in sequence
    pool.query
      // 1. loadPaymentRecord (initial)
      .mockResolvedValueOnce({ rows: [initiatedRow], rowCount: 1 })
      // 2. Stage 1: transitionStatus UPDATE
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      // 3. transitionStatus reload
      .mockResolvedValueOnce({ rows: [processingRow], rowCount: 1 })
      // 4. Stage 2: UPDATE circle_mint_id
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      // 5. reload after mint
      .mockResolvedValueOnce({ rows: [processingWithMintRow], rowCount: 1 })
      // 6. Stage 3: UPDATE stellar_tx_hash + settled
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      // 7. reload after transfer
      .mockResolvedValueOnce({ rows: [settledRow], rowCount: 1 })
      // 8. Stage 4: UPDATE circle_redemption_id
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      // 9. reload after redemption
      .mockResolvedValueOnce({ rows: [settledWithRedemptionRow], rowCount: 1 })
      // 10. loadLandlord
      .mockResolvedValueOnce({ rows: [{ bank_account_id: 'ba_1' }], rowCount: 1 })
      // 11. Stage 5: UPDATE circle_payout_id + paid_out
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      // 12. reload after payout
      .mockResolvedValueOnce({ rows: [paidOutRow], rowCount: 1 });

    const svc = new PaymentService(
      pool, mockFeeService(), stripe, circle,
      wallet, mockComplianceService(), notifications,
    );

    const result = await svc.processSettlement('pay_1');

    expect(result.status).toBe('paid_out');
    expect(stripe.confirmPaymentIntent).toHaveBeenCalledWith('pi_test_123');
    expect(circle.mintUSDC).toHaveBeenCalled();
    expect(circle.transferUSDC).toHaveBeenCalled();
    expect(circle.redeemUSDC).toHaveBeenCalled();
    expect(circle.payoutFiat).toHaveBeenCalled();
    expect(notifications.broadcastStatusUpdate).toHaveBeenCalledWith('pay_1', 'processing', 'tenant_1');
    expect(notifications.broadcastStatusUpdate).toHaveBeenCalledWith('pay_1', 'settled', 'tenant_1');
    expect(notifications.broadcastStatusUpdate).toHaveBeenCalledWith('pay_1', 'paid_out', 'landlord_1');
  });

  it('fails payment when Stripe confirmation fails', async () => {
    const pool = mockPool();
    const stripe = mockStripeGateway();
    stripe.confirmPaymentIntent.mockResolvedValue({ status: 'requires_payment_method' });

    const initiatedRow = makePaymentRow({ status: 'initiated' });
    const failedRow = makePaymentRow({ status: 'failed', failure_reason: 'Stripe confirmation failed: requires_payment_method' });

    pool.query
      .mockResolvedValueOnce({ rows: [initiatedRow], rowCount: 1 }) // load
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // transition to failed
      .mockResolvedValueOnce({ rows: [failedRow], rowCount: 1 }); // reload

    const svc = new PaymentService(
      pool, mockFeeService(), stripe, mockCircleBridge(),
      mockWalletService(), mockComplianceService(), mockNotificationService(),
    );

    const result = await svc.processSettlement('pay_1');
    expect(result.status).toBe('failed');
  });

  it('uses idempotency keys with paymentId:stageName format', async () => {
    const pool = mockPool();
    const circle = mockCircleBridge();
    const wallet = mockWalletService();

    const processingRow = makePaymentRow({ status: 'processing', circle_mint_id: null });
    const processingWithMintRow = makePaymentRow({ status: 'processing', circle_mint_id: 'mint_1' });
    const settledRow = makePaymentRow({
      status: 'settled', circle_mint_id: 'mint_1', stellar_tx_hash: 'hash_abc', settled_at: NOW,
    });
    const settledWithRedemptionRow = makePaymentRow({
      status: 'settled', circle_mint_id: 'mint_1', stellar_tx_hash: 'hash_abc',
      circle_redemption_id: 'red_1', settled_at: NOW,
    });
    const paidOutRow = makePaymentRow({
      status: 'paid_out', circle_mint_id: 'mint_1', stellar_tx_hash: 'hash_abc',
      circle_redemption_id: 'red_1', circle_payout_id: 'po_1', settled_at: NOW, paid_out_at: NOW,
    });

    pool.query
      .mockResolvedValueOnce({ rows: [processingRow], rowCount: 1 }) // load
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // UPDATE mint
      .mockResolvedValueOnce({ rows: [processingWithMintRow], rowCount: 1 }) // reload
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // UPDATE transfer + settled
      .mockResolvedValueOnce({ rows: [settledRow], rowCount: 1 }) // reload
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // UPDATE redemption
      .mockResolvedValueOnce({ rows: [settledWithRedemptionRow], rowCount: 1 }) // reload
      .mockResolvedValueOnce({ rows: [{ bank_account_id: 'ba_1' }], rowCount: 1 }) // landlord
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // UPDATE payout
      .mockResolvedValueOnce({ rows: [paidOutRow], rowCount: 1 }); // reload

    const svc = new PaymentService(
      pool, mockFeeService(), mockStripeGateway(), circle,
      wallet, mockComplianceService(), mockNotificationService(),
    );

    await svc.processSettlement('pay_1');

    expect(circle.mintUSDC).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: 'pay_1:usdc_mint' }),
    );
    expect(circle.transferUSDC).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: 'pay_1:stellar_transfer' }),
    );
    expect(circle.redeemUSDC).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: 'pay_1:usdc_redeem' }),
    );
    expect(circle.payoutFiat).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: 'pay_1:fiat_payout' }),
    );
  });
});

// ── initiateRefund tests ────────────────────────────────────────

describe('PaymentService.initiateRefund', () => {
  it('handles pre-settlement refund (processing status) with Stripe refund only', async () => {
    const pool = mockPool();
    const stripe = mockStripeGateway();
    const circle = mockCircleBridge();
    const notifications = mockNotificationService();

    const processingRow = makePaymentRow({ status: 'processing', stripe_payment_intent_id: 'pi_test_123' });
    const failedRow = makePaymentRow({ status: 'failed' });
    const refundingRow = makePaymentRow({ status: 'refunding' });
    const refundedRow = makePaymentRow({ status: 'refunded', refund_id: 're_test_123' });

    pool.query
      .mockResolvedValueOnce({ rows: [processingRow], rowCount: 1 }) // load
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // transition to failed
      .mockResolvedValueOnce({ rows: [failedRow], rowCount: 1 }) // reload
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // transition to refunding
      .mockResolvedValueOnce({ rows: [refundingRow], rowCount: 1 }) // reload
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // UPDATE refund_id + refunded
      .mockResolvedValueOnce({ rows: [refundedRow], rowCount: 1 }); // reload

    const svc = new PaymentService(
      pool, mockFeeService(), stripe, circle,
      mockWalletService(), mockComplianceService(), notifications,
    );

    const result = await svc.initiateRefund('pay_1', 'test refund');

    expect(result.status).toBe('refunded');
    expect(result.refundId).toBe('re_test_123');
    expect(stripe.refundPayment).toHaveBeenCalledWith('pi_test_123', 100_500);
    // No USDC reversal for pre-settlement
    expect(circle.transferUSDC).not.toHaveBeenCalled();
    expect(notifications.broadcastStatusUpdate).toHaveBeenCalledWith('pay_1', 'refunded', 'tenant_1');
  });

  it('handles post-settlement refund (settled status) with USDC reversal', async () => {
    const pool = mockPool();
    const stripe = mockStripeGateway();
    const circle = mockCircleBridge();
    const wallet = mockWalletService();
    const notifications = mockNotificationService();

    const settledRow = makePaymentRow({
      status: 'settled',
      stellar_tx_hash: 'hash_abc',
      stripe_payment_intent_id: 'pi_test_123',
    });
    const failedRow = makePaymentRow({ status: 'failed', stellar_tx_hash: 'hash_abc' });
    const refundingRow = makePaymentRow({ status: 'refunding', stellar_tx_hash: 'hash_abc' });
    const refundedRow = makePaymentRow({ status: 'refunded', refund_id: 're_test_123', stellar_tx_hash: 'hash_abc' });

    pool.query
      .mockResolvedValueOnce({ rows: [settledRow], rowCount: 1 }) // load
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // transition to failed
      .mockResolvedValueOnce({ rows: [failedRow], rowCount: 1 }) // reload
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // transition to refunding
      .mockResolvedValueOnce({ rows: [refundingRow], rowCount: 1 }) // reload
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }) // UPDATE refund_id + refunded
      .mockResolvedValueOnce({ rows: [refundedRow], rowCount: 1 }); // reload

    const svc = new PaymentService(
      pool, mockFeeService(), stripe, circle,
      wallet, mockComplianceService(), notifications,
    );

    const result = await svc.initiateRefund('pay_1', 'settlement issue');

    expect(result.status).toBe('refunded');
    // USDC reversal should have happened
    expect(circle.transferUSDC).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: 'pay_1:reverse_transfer' }),
    );
    expect(circle.redeemUSDC).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: 'pay_1:reverse_redeem' }),
    );
    expect(stripe.refundPayment).toHaveBeenCalled();
  });

  it('escalates to operator when refund fails', async () => {
    const pool = mockPool();
    const stripe = mockStripeGateway();
    stripe.refundPayment.mockRejectedValue(new Error('Stripe refund failed'));
    const notifications = mockNotificationService();

    const processingRow = makePaymentRow({ status: 'processing' });
    const failedRow = makePaymentRow({ status: 'failed' });
    const refundingRow = makePaymentRow({ status: 'refunding' });

    pool.query
      .mockResolvedValueOnce({ rows: [processingRow], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [failedRow], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [refundingRow], rowCount: 1 });

    const svc = new PaymentService(
      pool, mockFeeService(), stripe, mockCircleBridge(),
      mockWalletService(), mockComplianceService(), notifications,
    );

    await expect(svc.initiateRefund('pay_1', 'test')).rejects.toThrow('Refund failed');

    // Tenant notified of delay
    expect(notifications.sendInApp).toHaveBeenCalledWith(
      'tenant_1',
      expect.stringContaining('being reviewed'),
      'warning',
    );
    // Operator escalation
    expect(notifications.sendInApp).toHaveBeenCalledWith(
      'landlord_1',
      expect.stringContaining('Manual intervention'),
      'warning',
    );
  });
});

// ── getPaymentStatus tests ──────────────────────────────────────

describe('PaymentService.getPaymentStatus', () => {
  it('returns payment record with fiat-friendly status label', async () => {
    const pool = mockPool();
    const row = makePaymentRow({ status: 'processing' });
    pool.query.mockResolvedValueOnce({ rows: [row], rowCount: 1 });

    const svc = new PaymentService(
      pool, mockFeeService(), mockStripeGateway(), mockCircleBridge(),
      mockWalletService(), mockComplianceService(), mockNotificationService(),
    );

    const result = await svc.getPaymentStatus('pay_1');

    expect(result.status).toBe('processing');
    expect(result.statusLabel).toBe('Processing Payment');
  });

  it('maps all statuses to fiat-friendly labels', async () => {
    const pool = mockPool();
    const statuses: Array<[PaymentStatus, string]> = [
      ['initiated', 'Payment Received'],
      ['processing', 'Processing Payment'],
      ['settled', 'Payment Settled'],
      ['paid_out', 'Funds Transferred'],
      ['failed', 'Payment Failed'],
      ['refunding', 'Refund In Progress'],
      ['refunded', 'Refund Complete'],
    ];

    const svc = new PaymentService(
      pool, mockFeeService(), mockStripeGateway(), mockCircleBridge(),
      mockWalletService(), mockComplianceService(), mockNotificationService(),
    );

    for (const [status, expectedLabel] of statuses) {
      const row = makePaymentRow({ status });
      pool.query.mockResolvedValueOnce({ rows: [row], rowCount: 1 });
      const result = await svc.getPaymentStatus('pay_1');
      expect(result.statusLabel).toBe(expectedLabel);
    }
  });
});

// ── getPaymentHistory tests ─────────────────────────────────────

describe('PaymentService.getPaymentHistory', () => {
  it('returns tenant view with date, amount, status (no tenant reference)', async () => {
    const pool = mockPool();
    const row = makePaymentRow({ status: 'paid_out' });

    pool.query
      .mockResolvedValueOnce({ rows: [{ count: '1' }], rowCount: 1 }) // count
      .mockResolvedValueOnce({ rows: [row], rowCount: 1 }); // data

    const svc = new PaymentService(
      pool, mockFeeService(), mockStripeGateway(), mockCircleBridge(),
      mockWalletService(), mockComplianceService(), mockNotificationService(),
    );

    const result = await svc.getPaymentHistory('tenant_1', 'tenant', { page: 1, pageSize: 10 });

    expect(result.total).toBe(1);
    expect(result.data[0]).toHaveProperty('date');
    expect(result.data[0]).toHaveProperty('amount');
    expect(result.data[0]).toHaveProperty('status');
    expect(result.data[0]).toHaveProperty('statusLabel');
    expect(result.data[0]).toHaveProperty('currency', 'USD');
    expect(result.data[0]).not.toHaveProperty('tenantId');
  });

  it('returns landlord view with tenant reference included', async () => {
    const pool = mockPool();
    const row = makePaymentRow({ status: 'paid_out' });

    pool.query
      .mockResolvedValueOnce({ rows: [{ count: '1' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [row], rowCount: 1 });

    const svc = new PaymentService(
      pool, mockFeeService(), mockStripeGateway(), mockCircleBridge(),
      mockWalletService(), mockComplianceService(), mockNotificationService(),
    );

    const result = await svc.getPaymentHistory('landlord_1', 'landlord', { page: 1, pageSize: 10 });

    expect(result.data[0]).toHaveProperty('tenantId', 'tenant_1');
    expect(result.data[0]).toHaveProperty('date');
    expect(result.data[0]).toHaveProperty('amount');
    expect(result.data[0]).toHaveProperty('status');
  });

  it('paginates correctly', async () => {
    const pool = mockPool();

    pool.query
      .mockResolvedValueOnce({ rows: [{ count: '25' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 0 });

    const svc = new PaymentService(
      pool, mockFeeService(), mockStripeGateway(), mockCircleBridge(),
      mockWalletService(), mockComplianceService(), mockNotificationService(),
    );

    const result = await svc.getPaymentHistory('tenant_1', 'tenant', { page: 3, pageSize: 10 });

    expect(result.total).toBe(25);
    expect(result.page).toBe(3);
    expect(result.pageSize).toBe(10);
    expect(result.totalPages).toBe(3);
  });
});
