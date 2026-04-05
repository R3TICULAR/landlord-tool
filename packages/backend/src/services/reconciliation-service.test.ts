import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ReconciliationService } from './reconciliation-service';
import type { Pool } from 'pg';

function createMockPool(queryFn: (...args: unknown[]) => unknown): Pool {
  return { query: vi.fn(queryFn) } as unknown as Pool;
}

const baseRow = {
  id: 'pay-1',
  tenant_id: 'tenant-1',
  landlord_id: 'landlord-1',
  property_id: 'prop-1',
  amount: 100000,
  service_fee: 300,
  total_charged: 100300,
  net_to_landlord: 99000,
  status: 'paid_out',
  stripe_payment_intent_id: 'pi_abc',
  circle_mint_id: 'mint_123',
  stellar_tx_hash: 'tx_xyz',
  circle_redemption_id: 'red_456',
  circle_payout_id: 'po_789',
  fiat_to_usdc_rate: 1.0,
  usdc_to_fiat_rate: 1.0,
  refund_id: null,
  failure_reason: null,
  created_at: new Date('2024-01-01'),
  updated_at: new Date('2024-01-01'),
  settled_at: new Date('2024-01-01'),
  paid_out_at: new Date('2024-01-02'),
  tenant_wallet: 'GABCD',
  landlord_wallet: 'GEFGH',
  bank_account_id: 'ba_001',
};

describe('ReconciliationService', () => {
  describe('getFullTransactionChain', () => {
    it('should assemble a complete transaction chain from a paid_out payment', async () => {
      const pool = createMockPool(() => ({ rows: [baseRow] }));
      const service = new ReconciliationService(pool);

      const chain = await service.getFullTransactionChain('pay-1');

      expect(chain.paymentId).toBe('pay-1');
      expect(chain.fiatIngress.stripePaymentIntentId).toBe('pi_abc');
      expect(chain.fiatIngress.amount).toBe(100300);
      expect(chain.usdcMint.circleMintId).toBe('mint_123');
      expect(chain.usdcMint.rate).toBe(1.0);
      expect(chain.stellarTransfer.txHash).toBe('tx_xyz');
      expect(chain.stellarTransfer.fromWallet).toBe('GABCD');
      expect(chain.stellarTransfer.toWallet).toBe('GEFGH');
      expect(chain.usdcRedemption.circleRedemptionId).toBe('red_456');
      expect(chain.usdcRedemption.fiatAmount).toBe(99000);
      expect(chain.fiatEgress.circlePayoutId).toBe('po_789');
      expect(chain.fiatEgress.bankAccountId).toBe('ba_001');
    });

    it('should throw when payment record is not found', async () => {
      const pool = createMockPool(() => ({ rows: [] }));
      const service = new ReconciliationService(pool);

      await expect(service.getFullTransactionChain('missing')).rejects.toThrow(
        'Payment record missing not found',
      );
    });
  });

  describe('reconcilePayment', () => {
    it('should return matched=true when all stages are complete and consistent', async () => {
      const pool = createMockPool(() => ({ rows: [baseRow] }));
      const service = new ReconciliationService(pool);

      const result = await service.reconcilePayment('pay-1');

      expect(result.matched).toBe(true);
      expect(result.discrepancies).toHaveLength(0);
      expect(result.paymentId).toBe('pay-1');
      expect(result.verifiedAt).toBeInstanceOf(Date);
    });

    it('should detect missing external IDs', async () => {
      const incompleteRow = {
        ...baseRow,
        stripe_payment_intent_id: null,
        circle_mint_id: null,
        stellar_tx_hash: null,
        circle_redemption_id: null,
        circle_payout_id: null,
      };
      const pool = createMockPool(() => ({ rows: [incompleteRow] }));
      const service = new ReconciliationService(pool);

      const result = await service.reconcilePayment('pay-1');

      expect(result.matched).toBe(false);
      expect(result.discrepancies).toContain('Missing stripePaymentIntentId in fiatIngress');
      expect(result.discrepancies).toContain('Missing circleMintId in usdcMint');
      expect(result.discrepancies).toContain('Missing txHash in stellarTransfer');
      expect(result.discrepancies).toContain('Missing circleRedemptionId in usdcRedemption');
      expect(result.discrepancies).toContain('Missing circlePayoutId in fiatEgress');
    });
  });

  describe('generateAuditReport', () => {
    it('should return aggregated report with no filters', async () => {
      const pool = createMockPool((_query: unknown, _params: unknown) => {
        const sql = _query as string;
        if (sql.includes('COUNT')) {
          return { rows: [{ total: 2, total_amount: 200000 }] };
        }
        return {
          rows: [
            { id: 'p1', tenant_id: 't1', landlord_id: 'l1', amount: 100000, status: 'paid_out', created_at: new Date() },
            { id: 'p2', tenant_id: 't2', landlord_id: 'l1', amount: 100000, status: 'settled', created_at: new Date() },
          ],
        };
      });
      const service = new ReconciliationService(pool);

      const report = await service.generateAuditReport({});

      expect(report.totalPayments).toBe(2);
      expect(report.totalAmount).toBe(200000);
      expect(report.records).toHaveLength(2);
      expect(report.generatedAt).toBeInstanceOf(Date);
    });

    it('should apply filters to the query', async () => {
      const querySpy = vi.fn((_query: unknown) => {
        const sql = _query as string;
        if (sql.includes('COUNT')) {
          return { rows: [{ total: 1, total_amount: 50000 }] };
        }
        return {
          rows: [
            { id: 'p1', tenant_id: 't1', landlord_id: 'l1', amount: 50000, status: 'paid_out', created_at: new Date() },
          ],
        };
      });
      const pool = { query: querySpy } as unknown as Pool;
      const service = new ReconciliationService(pool);

      const report = await service.generateAuditReport({
        landlordId: 'l1',
        status: 'paid_out',
      });

      expect(report.totalPayments).toBe(1);
      // Verify the query was called with filter params
      expect(querySpy).toHaveBeenCalledTimes(2);
      const firstCallArgs = querySpy.mock.calls[0];
      expect(firstCallArgs[0]).toContain('landlord_id');
      expect(firstCallArgs[0]).toContain('status');
      expect(firstCallArgs[1]).toEqual(['l1', 'paid_out']);
    });
  });
});
