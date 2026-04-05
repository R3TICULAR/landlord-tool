import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OnboardingService } from './onboarding-service';

// ── Mocks for dependencies ──────────────────────────────────────

function createMockPool() {
  return {
    query: vi.fn(),
  } as any;
}

function createMockStripeGateway() {
  return {
    createConnectAccount: vi.fn().mockResolvedValue({
      accountId: 'acct_stripe_123',
      onboardingUrl: 'https://connect.stripe.com/onboard/123',
    }),
  } as any;
}

function createMockWalletService() {
  return {
    createWallet: vi.fn().mockResolvedValue({
      walletId: 'wallet_123',
      publicKey: 'GABCDEF',
    }),
    ensureUSDCTrustline: vi.fn().mockResolvedValue({ status: 'created' }),
  } as any;
}

function createMockComplianceService() {
  return {
    screenSanctions: vi.fn().mockResolvedValue({ clear: true }),
  } as any;
}

const validLandlordParams = {
  email: 'landlord@example.com',
  name: 'Jane Doe',
  country: 'US',
  personalInfo: {
    fullName: 'Jane Doe',
    dateOfBirth: '1985-03-15',
    address: '123 Main St',
    country: 'US',
  },
  bankAccount: {
    accountHolderName: 'Jane Doe',
    routingNumber: '110000000',
    accountNumber: '000123456789',
    accountType: 'checking' as const,
  },
};

const validTenantParams = {
  email: 'tenant@example.com',
  name: 'John Smith',
  dateOfBirth: '1990-06-20',
  address: '456 Oak Ave',
  inviteCode: 'abc123',
};

describe('OnboardingService', () => {
  let pool: ReturnType<typeof createMockPool>;
  let stripeGateway: ReturnType<typeof createMockStripeGateway>;
  let walletService: ReturnType<typeof createMockWalletService>;
  let complianceService: ReturnType<typeof createMockComplianceService>;
  let service: OnboardingService;

  beforeEach(() => {
    pool = createMockPool();
    stripeGateway = createMockStripeGateway();
    walletService = createMockWalletService();
    complianceService = createMockComplianceService();
    service = new OnboardingService(pool, stripeGateway, walletService, complianceService);
  });

  // ── registerLandlord ──────────────────────────────────────────

  describe('registerLandlord', () => {
    it('should register a landlord with all required steps', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ id: 'landlord-1' }] }) // INSERT landlord
        .mockResolvedValueOnce({ rowCount: 1 })                   // UPDATE stripe_connect
        .mockResolvedValueOnce({ rowCount: 1 });                   // (wallet service updates via its own pool)

      const result = await service.registerLandlord(validLandlordParams);

      expect(result.landlordId).toBe('landlord-1');
      expect(result.stripeConnectUrl).toBe('https://connect.stripe.com/onboard/123');
      expect(stripeGateway.createConnectAccount).toHaveBeenCalledWith('landlord-1', {
        email: 'landlord@example.com',
        country: 'US',
      });
      expect(walletService.createWallet).toHaveBeenCalledWith('landlord-1', 'landlord');
      expect(walletService.ensureUSDCTrustline).toHaveBeenCalledWith('wallet_123');
      expect(complianceService.screenSanctions).toHaveBeenCalledWith(
        'landlord-1',
        validLandlordParams.personalInfo,
      );
    });

    it('should reject if personalInfo.fullName is missing', async () => {
      const params = {
        ...validLandlordParams,
        personalInfo: { ...validLandlordParams.personalInfo, fullName: '' },
      };
      await expect(service.registerLandlord(params)).rejects.toThrow('Missing required field: fullName');
    });

    it('should reject if bankAccount.routingNumber is missing', async () => {
      const params = {
        ...validLandlordParams,
        bankAccount: { ...validLandlordParams.bankAccount, routingNumber: '' },
      };
      await expect(service.registerLandlord(params)).rejects.toThrow('Missing required field: routingNumber');
    });

    it('should throw if sanctions screening finds a match', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ id: 'landlord-2' }] })
        .mockResolvedValueOnce({ rowCount: 1 });

      complianceService.screenSanctions.mockResolvedValueOnce({
        clear: false,
        matches: [{ listName: 'OFAC', matchedName: 'Jane Doe', matchScore: 0.95 }],
      });

      await expect(service.registerLandlord(validLandlordParams)).rejects.toThrow(
        'sanctions screening match',
      );
    });
  });

  // ── registerTenant ────────────────────────────────────────────

  describe('registerTenant', () => {
    it('should register a tenant with a valid invite code', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ id: 'prop-1', landlord_id: 'landlord-1' }] }) // property lookup
        .mockResolvedValueOnce({ rows: [{ id: 'tenant-1' }] })                           // INSERT tenant
        .mockResolvedValueOnce({ rowCount: 1 });                                          // INSERT lease

      const result = await service.registerTenant(validTenantParams);

      expect(result.tenantId).toBe('tenant-1');
      expect(result.propertyId).toBe('prop-1');
      expect(result.landlordId).toBe('landlord-1');
      expect(complianceService.screenSanctions).toHaveBeenCalled();
    });

    it('should reject if name is missing', async () => {
      const params = { ...validTenantParams, name: '' };
      await expect(service.registerTenant(params)).rejects.toThrow('Missing required field: name');
    });

    it('should reject if dateOfBirth is missing', async () => {
      const params = { ...validTenantParams, dateOfBirth: '' };
      await expect(service.registerTenant(params)).rejects.toThrow('Missing required field: dateOfBirth');
    });

    it('should reject if address is missing', async () => {
      const params = { ...validTenantParams, address: '' };
      await expect(service.registerTenant(params)).rejects.toThrow('Missing required field: address');
    });

    it('should reject an invalid invite code', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.registerTenant(validTenantParams)).rejects.toThrow('Invalid invite code');
    });

    it('should throw if sanctions screening finds a match', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ id: 'prop-1', landlord_id: 'landlord-1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'tenant-2' }] })
        .mockResolvedValueOnce({ rowCount: 1 });

      complianceService.screenSanctions.mockResolvedValueOnce({ clear: false, matches: [] });

      await expect(service.registerTenant(validTenantParams)).rejects.toThrow(
        'sanctions screening match',
      );
    });
  });

  // ── generateInviteCode ────────────────────────────────────────

  describe('generateInviteCode', () => {
    it('should generate a hex invite code and update the property', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ id: 'prop-1' }] }) // ownership check
        .mockResolvedValueOnce({ rowCount: 1 });               // UPDATE

      const result = await service.generateInviteCode('landlord-1', 'prop-1');

      expect(result.inviteCode).toMatch(/^[0-9a-f]{32}$/);
      expect(pool.query).toHaveBeenCalledTimes(2);
    });

    it('should reject if property is not owned by landlord', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      await expect(service.generateInviteCode('landlord-1', 'prop-999')).rejects.toThrow(
        'Property not found',
      );
    });
  });

  // ── setRentAmount ─────────────────────────────────────────────

  describe('setRentAmount', () => {
    it('should update the rent amount on the active lease', async () => {
      pool.query.mockResolvedValueOnce({ rowCount: 1 });

      await service.setRentAmount('landlord-1', 'tenant-1', 'prop-1', 150000);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE leases'),
        [150000, 'landlord-1', 'tenant-1', 'prop-1'],
      );
    });

    it('should throw if no active lease is found', async () => {
      pool.query.mockResolvedValueOnce({ rowCount: 0 });
      await expect(
        service.setRentAmount('landlord-1', 'tenant-1', 'prop-1', 150000),
      ).rejects.toThrow('Active lease not found');
    });
  });

  // ── updateRentAmount ──────────────────────────────────────────

  describe('updateRentAmount', () => {
    it('should return an effective date in the future', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ id: 'lease-1', due_day: 1 }] }) // SELECT lease
        .mockResolvedValueOnce({ rowCount: 1 });                            // UPDATE

      const result = await service.updateRentAmount('landlord-1', 'tenant-1', 'prop-1', 200000);

      expect(result.effectiveDate).toBeInstanceOf(Date);
      expect(result.effectiveDate.getTime()).toBeGreaterThanOrEqual(Date.now());
    });

    it('should throw if no active lease is found', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      await expect(
        service.updateRentAmount('landlord-1', 'tenant-1', 'prop-1', 200000),
      ).rejects.toThrow('Active lease not found');
    });
  });
});
