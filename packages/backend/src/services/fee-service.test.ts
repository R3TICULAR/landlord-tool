import { describe, it, expect, vi } from 'vitest';
import { FeeService } from './fee-service';
import type { PropertyConfig } from '@crypto-landlord/shared';
import type { Pool } from 'pg';

describe('FeeService', () => {
  const feeService = new FeeService();

  describe('calculateServiceFee', () => {
    it('calculates card fee as 2.9% + 30 cents + 1% platform', () => {
      // $1000.00 = 100_000 cents
      const result = feeService.calculateServiceFee(100_000, 'card');

      // Processing: round(100000 * 290 / 10000) + 30 = 2900 + 30 = 2930
      // Platform: round(100000 * 100 / 10000) = 1000
      // Service fee: 2930 + 1000 = 3930
      expect(result.serviceFee).toBe(3930);
      expect(result.totalAmount).toBe(100_000 + 3930);
      expect(result.netToLandlord).toBe(100_000 - 1000);
    });

    it('calculates ACH fee as 0.8% + 1% platform', () => {
      const result = feeService.calculateServiceFee(100_000, 'ach');

      // Processing: round(100000 * 80 / 10000) = 800
      // Platform: 1000
      // Service fee: 800 + 1000 = 1800
      expect(result.serviceFee).toBe(1800);
      expect(result.totalAmount).toBe(100_000 + 1800);
      expect(result.netToLandlord).toBe(100_000 - 1000);
    });

    it('treats unknown payment methods as card', () => {
      const cardResult = feeService.calculateServiceFee(50_000, 'card');
      const unknownResult = feeService.calculateServiceFee(50_000, 'unknown');
      expect(unknownResult).toEqual(cardResult);
    });

    it('handles small amounts correctly (all integer cents)', () => {
      // $1.00 = 100 cents
      const result = feeService.calculateServiceFee(100, 'card');

      // Processing: round(100 * 290 / 10000) + 30 = round(2.9) + 30 = 3 + 30 = 33
      // Platform: round(100 * 100 / 10000) = round(1) = 1
      expect(result.serviceFee).toBe(34);
      expect(result.totalAmount).toBe(134);
      expect(result.netToLandlord).toBe(99);
    });

    it('maintains totalAmount = amount + serviceFee', () => {
      const result = feeService.calculateServiceFee(75_000, 'card');
      expect(result.totalAmount).toBe(75_000 + result.serviceFee);
    });
  });

  describe('calculateLateFee', () => {
    const fixedConfig: PropertyConfig = {
      gracePeriodDays: 5,
      lateFeeType: 'fixed',
      lateFeeValue: 5000, // $50.00
    };

    const percentConfig: PropertyConfig = {
      gracePeriodDays: 3,
      lateFeeType: 'percentage',
      lateFeeValue: 500, // 5% (500 basis points)
    };

    it('returns zero fee when within grace period', () => {
      const result = feeService.calculateLateFee(fixedConfig, 100_000, 3);
      expect(result.lateFeeAmount).toBe(0);
      expect(result.appliesAfterGracePeriod).toBe(false);
    });

    it('returns zero fee when exactly at grace period boundary', () => {
      const result = feeService.calculateLateFee(fixedConfig, 100_000, 5);
      expect(result.lateFeeAmount).toBe(0);
      expect(result.appliesAfterGracePeriod).toBe(false);
    });

    it('applies fixed fee when days late exceeds grace period', () => {
      const result = feeService.calculateLateFee(fixedConfig, 100_000, 6);
      expect(result.lateFeeAmount).toBe(5000);
      expect(result.appliesAfterGracePeriod).toBe(true);
    });

    it('applies percentage fee when days late exceeds grace period', () => {
      // 5% of $1000.00 (100_000 cents) = $50.00 (5000 cents)
      const result = feeService.calculateLateFee(percentConfig, 100_000, 4);
      expect(result.lateFeeAmount).toBe(5000);
      expect(result.appliesAfterGracePeriod).toBe(true);
    });

    it('calculates percentage fee with rounding for odd amounts', () => {
      // 5% of $333.33 (33_333 cents) = 1666.65 → rounds to 1667
      const result = feeService.calculateLateFee(percentConfig, 33_333, 4);
      expect(result.lateFeeAmount).toBe(1667);
    });

    it('handles zero grace period (fee applies on day 1)', () => {
      const zeroGraceConfig: PropertyConfig = {
        gracePeriodDays: 0,
        lateFeeType: 'fixed',
        lateFeeValue: 2500,
      };
      const result = feeService.calculateLateFee(zeroGraceConfig, 100_000, 1);
      expect(result.lateFeeAmount).toBe(2500);
      expect(result.appliesAfterGracePeriod).toBe(true);
    });

    it('returns zero fee when zero days late', () => {
      const zeroGraceConfig: PropertyConfig = {
        gracePeriodDays: 0,
        lateFeeType: 'fixed',
        lateFeeValue: 2500,
      };
      const result = feeService.calculateLateFee(zeroGraceConfig, 100_000, 0);
      expect(result.lateFeeAmount).toBe(0);
      expect(result.appliesAfterGracePeriod).toBe(false);
    });
  });

  describe('applyLateFee', () => {
    it('inserts a late fee record with status "applied" and returns it', async () => {
      const mockRow = {
        id: 'fee-1',
        tenant_id: 'tenant-1',
        property_id: 'prop-1',
        lease_id: 'lease-1',
        amount: 5000,
        days_late: 7,
        status: 'applied',
        waived_by: null,
        waived_at: null,
        applied_at: new Date('2024-01-08'),
        paid_at: null,
      };
      const mockPool = { query: vi.fn().mockResolvedValue({ rows: [mockRow] }) } as unknown as Pool;
      const svc = new FeeService(mockPool);

      const result = await svc.applyLateFee({
        tenantId: 'tenant-1',
        propertyId: 'prop-1',
        leaseId: 'lease-1',
        amount: 5000,
        daysLate: 7,
      });

      expect(result.id).toBe('fee-1');
      expect(result.status).toBe('applied');
      expect(result.tenantId).toBe('tenant-1');
      expect(result.amount).toBe(5000);
      expect(result.daysLate).toBe(7);
      expect(result.waivedBy).toBeNull();
      expect(mockPool.query).toHaveBeenCalledOnce();
    });

    it('throws when no pool is configured', async () => {
      const svc = new FeeService();
      await expect(
        svc.applyLateFee({ tenantId: 't', propertyId: 'p', leaseId: 'l', amount: 100, daysLate: 1 }),
      ).rejects.toThrow('Database pool is required');
    });
  });

  describe('waiveLateFee', () => {
    it('updates a late fee record to "waived" with waiver info', async () => {
      const now = new Date();
      const mockRow = {
        id: 'fee-1',
        tenant_id: 'tenant-1',
        property_id: 'prop-1',
        lease_id: 'lease-1',
        amount: 5000,
        days_late: 7,
        status: 'waived',
        waived_by: 'landlord-1',
        waived_at: now,
        applied_at: new Date('2024-01-08'),
        paid_at: null,
      };
      const mockPool = { query: vi.fn().mockResolvedValue({ rows: [mockRow] }) } as unknown as Pool;
      const svc = new FeeService(mockPool);

      const result = await svc.waiveLateFee('fee-1', 'landlord-1');

      expect(result.status).toBe('waived');
      expect(result.waivedBy).toBe('landlord-1');
      expect(result.waivedAt).toBe(now);
      expect(result.amount).toBe(5000);
      expect(mockPool.query).toHaveBeenCalledOnce();
    });

    it('throws when the late fee record is not found or not applied', async () => {
      const mockPool = { query: vi.fn().mockResolvedValue({ rows: [] }) } as unknown as Pool;
      const svc = new FeeService(mockPool);

      await expect(svc.waiveLateFee('nonexistent', 'landlord-1')).rejects.toThrow(
        'not found or not in "applied" status',
      );
    });

    it('throws when no pool is configured', async () => {
      const svc = new FeeService();
      await expect(svc.waiveLateFee('fee-1', 'landlord-1')).rejects.toThrow(
        'Database pool is required',
      );
    });
  });
});
