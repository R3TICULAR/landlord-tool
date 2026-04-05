import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  ComplianceService,
  KYCProvider,
  SanctionsProvider,
  AMLConfig,
} from './compliance-service';
import type { KYCDocuments, PersonalInfo, PaymentRecord } from '@crypto-landlord/shared';

// --- Helpers ---

function makePool(overrides: Record<string, unknown> = {}) {
  const defaultQuery = vi.fn().mockResolvedValue({ rows: [] });
  return { query: overrides.query ?? defaultQuery } as any;
}

function makePaymentRecord(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: 'pay-1',
    tenantId: 'tenant-1',
    landlordId: 'landlord-1',
    propertyId: 'prop-1',
    amount: 100_000,
    serviceFee: 4000,
    totalCharged: 104_000,
    netToLandlord: 99_000,
    status: 'initiated',
    stripePaymentIntentId: null,
    circleMintId: null,
    stellarTxHash: null,
    circleRedemptionId: null,
    circlePayoutId: null,
    fiatToUsdcRate: null,
    usdcToFiatRate: null,
    refundId: null,
    failureReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    settledAt: null,
    paidOutAt: null,
    ...overrides,
  };
}

const validDocs: KYCDocuments = {
  governmentIdType: 'passport',
  governmentIdNumber: 'AB123456',
  proofOfAddress: 'utility-bill-url',
};

const validPersonalInfo: PersonalInfo = {
  fullName: 'Jane Doe',
  dateOfBirth: '1990-01-15',
  address: '123 Main St',
  country: 'US',
};

// --- Tests ---

describe('ComplianceService', () => {
  describe('verifyIdentity', () => {
    it('returns verified when documents are valid', async () => {
      const pool = makePool({
        query: vi.fn().mockResolvedValue({ rows: [] }),
      });
      const service = new ComplianceService(pool);

      const result = await service.verifyIdentity('user-1', 'tenant', validDocs);

      expect(result.verified).toBe(true);
      expect(result.failureReasons).toBeUndefined();
    });

    it('returns failure reasons when documents are incomplete', async () => {
      const pool = makePool({
        query: vi.fn().mockResolvedValue({ rows: [] }),
      });
      const service = new ComplianceService(pool);

      const incompleteDocs: KYCDocuments = {
        governmentIdType: '',
        governmentIdNumber: '',
        proofOfAddress: '',
      };

      const result = await service.verifyIdentity('user-1', 'landlord', incompleteDocs);

      expect(result.verified).toBe(false);
      expect(result.failureReasons).toBeDefined();
      expect(result.failureReasons!.length).toBeGreaterThan(0);
    });

    it('uses custom KYC provider when supplied', async () => {
      const pool = makePool({
        query: vi.fn().mockResolvedValue({ rows: [] }),
      });
      const customProvider: KYCProvider = {
        verifyDocuments: vi.fn().mockResolvedValue({
          verified: false,
          failureReasons: ['Custom rejection'],
        }),
      };
      const service = new ComplianceService(pool, { kycProvider: customProvider });

      const result = await service.verifyIdentity('user-1', 'tenant', validDocs);

      expect(result.verified).toBe(false);
      expect(result.failureReasons).toEqual(['Custom rejection']);
      expect(customProvider.verifyDocuments).toHaveBeenCalledWith(validDocs);
    });

    it('persists KYC record to database', async () => {
      const query = vi.fn().mockResolvedValue({ rows: [] });
      const pool = makePool({ query });
      const service = new ComplianceService(pool);

      await service.verifyIdentity('user-1', 'tenant', validDocs);

      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO kyc_records'),
        expect.arrayContaining(['user-1', 'tenant', 'passport']),
      );
    });
  });

  describe('screenSanctions', () => {
    it('returns clear when no sanctions matches', async () => {
      const query = vi.fn().mockResolvedValue({ rows: [] });
      const pool = makePool({ query });
      const service = new ComplianceService(pool);

      const result = await service.screenSanctions('user-1', validPersonalInfo);

      expect(result.clear).toBe(true);
      expect(result.matches).toBeUndefined();
    });

    it('restricts account when sanctions match found', async () => {
      const query = vi.fn().mockResolvedValue({ rows: [] });
      const pool = makePool({ query });
      const sanctionsProvider: SanctionsProvider = {
        screen: vi.fn().mockResolvedValue({
          clear: false,
          matches: [{ listName: 'OFAC', matchedName: 'Jane Doe', matchScore: 0.95 }],
        }),
      };
      const service = new ComplianceService(pool, { sanctionsProvider });

      const result = await service.screenSanctions('user-1', validPersonalInfo);

      expect(result.clear).toBe(false);
      expect(result.matches).toHaveLength(1);
      expect(result.matches![0].listName).toBe('OFAC');
      // Should update sanctions_cleared to false
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('sanctions_cleared = false'),
        ['user-1'],
      );
    });

    it('marks sanctions as cleared on clean result', async () => {
      const query = vi.fn().mockResolvedValue({ rows: [] });
      const pool = makePool({ query });
      const service = new ComplianceService(pool);

      await service.screenSanctions('user-1', validPersonalInfo);

      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('sanctions_cleared = true'),
        ['user-1'],
      );
    });
  });

  describe('monitorTransaction', () => {
    it('flags transaction exceeding amount threshold', async () => {
      const query = vi.fn().mockResolvedValue({ rows: [{ id: 'alert-1' }] });
      const pool = makePool({ query });
      const amlConfig: AMLConfig = {
        maxTransactionAmount: 500_000,
        maxTransactionFrequency: 10,
        frequencyWindowHours: 24,
      };
      const service = new ComplianceService(pool, { amlConfig });

      const payment = makePaymentRecord({ amount: 600_000 });
      const result = await service.monitorTransaction(payment);

      expect(result.flagged).toBe(true);
      expect(result.alertId).toBe('alert-1');
      expect(result.reason).toContain('exceeds threshold');
    });

    it('flags transaction when frequency limit exceeded', async () => {
      const query = vi.fn()
        .mockResolvedValueOnce({ rows: [{ tx_count: 15 }] }) // frequency check
        .mockResolvedValueOnce({ rows: [{ id: 'alert-2' }] }); // alert insert
      const pool = makePool({ query });
      const amlConfig: AMLConfig = {
        maxTransactionAmount: 1_000_000,
        maxTransactionFrequency: 10,
        frequencyWindowHours: 24,
      };
      const service = new ComplianceService(pool, { amlConfig });

      const payment = makePaymentRecord({ amount: 50_000 });
      const result = await service.monitorTransaction(payment);

      expect(result.flagged).toBe(true);
      expect(result.alertId).toBe('alert-2');
      expect(result.reason).toContain('transactions');
    });

    it('does not flag normal transaction', async () => {
      const query = vi.fn().mockResolvedValue({ rows: [{ tx_count: 2 }] });
      const pool = makePool({ query });
      const service = new ComplianceService(pool);

      const payment = makePaymentRecord({ amount: 100_000 });
      const result = await service.monitorTransaction(payment);

      expect(result.flagged).toBe(false);
      expect(result.alertId).toBeUndefined();
    });

    it('creates AMLAlert record when flagged', async () => {
      const query = vi.fn().mockResolvedValue({ rows: [{ id: 'alert-3' }] });
      const pool = makePool({ query });
      const amlConfig: AMLConfig = {
        maxTransactionAmount: 50_000,
        maxTransactionFrequency: 10,
        frequencyWindowHours: 24,
      };
      const service = new ComplianceService(pool, { amlConfig });

      const payment = makePaymentRecord({ id: 'pay-99', amount: 60_000 });
      await service.monitorTransaction(payment);

      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO aml_alerts'),
        expect.arrayContaining(['pay-99', 'tenant-1', 'high_amount']),
      );
    });
  });

  describe('getComplianceStatus', () => {
    it('returns restricted when KYC not verified', async () => {
      const query = vi.fn()
        .mockResolvedValueOnce({ rows: [{ verification_status: 'failed' }] }) // kyc
        .mockResolvedValueOnce({ rows: [{ sanctions_cleared: true }] }) // landlord
        .mockResolvedValueOnce({ rows: [] }); // tenant
      const pool = makePool({ query });
      const service = new ComplianceService(pool);

      const status = await service.getComplianceStatus('user-1');

      expect(status.kycVerified).toBe(false);
      expect(status.sanctionsCleared).toBe(true);
      expect(status.restricted).toBe(true);
    });

    it('returns restricted when sanctions not cleared', async () => {
      const query = vi.fn()
        .mockResolvedValueOnce({ rows: [{ verification_status: 'verified' }] })
        .mockResolvedValueOnce({ rows: [] }) // not a landlord
        .mockResolvedValueOnce({ rows: [{ sanctions_cleared: false }] }); // tenant
      const pool = makePool({ query });
      const service = new ComplianceService(pool);

      const status = await service.getComplianceStatus('user-1');

      expect(status.kycVerified).toBe(true);
      expect(status.sanctionsCleared).toBe(false);
      expect(status.restricted).toBe(true);
    });

    it('returns not restricted when fully compliant', async () => {
      const query = vi.fn()
        .mockResolvedValueOnce({ rows: [{ verification_status: 'verified' }] })
        .mockResolvedValueOnce({ rows: [{ sanctions_cleared: true }] })
        .mockResolvedValueOnce({ rows: [] });
      const pool = makePool({ query });
      const service = new ComplianceService(pool);

      const status = await service.getComplianceStatus('user-1');

      expect(status.kycVerified).toBe(true);
      expect(status.sanctionsCleared).toBe(true);
      expect(status.restricted).toBe(false);
    });

    it('returns restricted when no records exist', async () => {
      const query = vi.fn().mockResolvedValue({ rows: [] });
      const pool = makePool({ query });
      const service = new ComplianceService(pool);

      const status = await service.getComplianceStatus('unknown-user');

      expect(status.kycVerified).toBe(false);
      expect(status.sanctionsCleared).toBe(false);
      expect(status.restricted).toBe(true);
    });
  });
});
