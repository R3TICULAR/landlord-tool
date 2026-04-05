import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WalletService } from './wallet-service';
import type { KMSProvider } from './wallet-service';
import type { Pool } from 'pg';

// ---------------------------------------------------------------------------
// Helpers: mock KMS, mock Pool, mock Horizon responses
// ---------------------------------------------------------------------------

function createMockKMS(): KMSProvider {
  return {
    encrypt: vi.fn().mockResolvedValue({
      ciphertext: Buffer.from('encrypted'),
      keyId: 'kms-key-123',
    }),
    decrypt: vi.fn().mockImplementation((_ct: Buffer, _keyId: string) =>
      // Return a valid Stellar secret key for signing tests
      Promise.resolve(Buffer.from('SBRIEUXS2YJL5WKSGMC6EXXZ4AII6YK4YQM2UFG4CP5RENXI4ICAWGUK')),
    ),
    sign: vi.fn().mockResolvedValue(Buffer.from('signature')),
  };
}

function createMockPool(overrides?: Partial<Pool>): Pool {
  return {
    query: vi.fn().mockResolvedValue({ rows: [] }),
    ...overrides,
  } as unknown as Pool;
}

// A valid testnet funding secret (not real funds)
const TEST_FUNDING_SECRET =
  'SBRIEUXS2YJL5WKSGMC6EXXZ4AII6YK4YQM2UFG4CP5RENXI4ICAWGUK';

function defaultConfig() {
  return {
    horizonUrl: 'https://horizon-testnet.stellar.org',
    networkPassphrase: 'Test SDF Network ; September 2015',
    usdcCode: 'USDC',
    usdcIssuer: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN',
    fundingSecret: TEST_FUNDING_SECRET,
  };
}

describe('WalletService', () => {
  let mockPool: Pool;
  let mockKMS: KMSProvider;

  beforeEach(() => {
    mockPool = createMockPool();
    mockKMS = createMockKMS();
  });

  describe('createWallet', () => {
    it('returns existing wallet if one already exists for the user', async () => {
      const existingRow = {
        id: 'wallet-1',
        public_key: 'GABCDEF',
      };
      (mockPool.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        rows: [existingRow],
      });

      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      const result = await svc.createWallet('user-1', 'landlord');

      expect(result.walletId).toBe('wallet-1');
      expect(result.publicKey).toBe('GABCDEF');
      // KMS encrypt should NOT have been called
      expect(mockKMS.encrypt).not.toHaveBeenCalled();
    });

    it('generates a keypair, encrypts secret in KMS, and inserts wallet row', async () => {
      // First call: getWallet returns nothing
      (mockPool.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        rows: [],
      });
      // Second call: INSERT returns new row
      (mockPool.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        rows: [{ id: 'wallet-new', public_key: 'GNEWPUBKEY' }],
      });
      // Third call: UPDATE user table
      (mockPool.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        rows: [],
      });

      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      const result = await svc.createWallet('user-1', 'tenant');

      expect(result.walletId).toBe('wallet-new');
      expect(result.publicKey).toBe('GNEWPUBKEY');
      expect(mockKMS.encrypt).toHaveBeenCalledOnce();

      // Verify INSERT was called with correct params
      const insertCall = (mockPool.query as ReturnType<typeof vi.fn>).mock.calls[1];
      expect(insertCall[0]).toContain('INSERT INTO wallets');
      expect(insertCall[1][0]).toBe('user-1');
      expect(insertCall[1][1]).toBe('tenant');
      expect(insertCall[1][3]).toBe('kms-key-123');

      // Verify user table was updated
      const updateCall = (mockPool.query as ReturnType<typeof vi.fn>).mock.calls[2];
      expect(updateCall[0]).toContain('UPDATE tenants');
    });

    it('updates landlords table when userType is landlord', async () => {
      (mockPool.query as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ id: 'w-1', public_key: 'GPUB' }] })
        .mockResolvedValueOnce({ rows: [] });

      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      await svc.createWallet('landlord-1', 'landlord');

      const updateCall = (mockPool.query as ReturnType<typeof vi.fn>).mock.calls[2];
      expect(updateCall[0]).toContain('UPDATE landlords');
    });
  });

  describe('getWallet', () => {
    it('returns null when no wallet exists', async () => {
      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      const result = await svc.getWallet('nonexistent');
      expect(result).toBeNull();
    });

    it('returns walletId and publicKey when wallet exists', async () => {
      (mockPool.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        rows: [{ id: 'w-1', public_key: 'GPUBKEY123' }],
      });

      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      const result = await svc.getWallet('user-1');

      expect(result).toEqual({ walletId: 'w-1', publicKey: 'GPUBKEY123' });
    });
  });

  describe('ensureUSDCTrustline', () => {
    it('returns already_exists when trustline is already set', async () => {
      (mockPool.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
        rows: [{
          id: 'w-1',
          user_id: 'u-1',
          user_type: 'tenant',
          public_key: 'GPUB',
          kms_key_id: 'kms-1',
          has_usdc_trustline: true,
          created_at: new Date(),
        }],
      });

      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      const result = await svc.ensureUSDCTrustline('w-1');

      expect(result.status).toBe('already_exists');
    });

    it('throws when wallet is not found', async () => {
      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      await expect(svc.ensureUSDCTrustline('nonexistent')).rejects.toThrow(
        'Wallet nonexistent not found',
      );
    });
  });

  describe('signTransaction', () => {
    it('throws when wallet is not found', async () => {
      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      await expect(svc.signTransaction('nonexistent', 'xdr')).rejects.toThrow(
        'Wallet nonexistent not found',
      );
    });
  });

  describe('getBalance', () => {
    it('throws when wallet is not found', async () => {
      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      await expect(svc.getBalance('nonexistent')).rejects.toThrow(
        'Wallet nonexistent not found',
      );
    });
  });

  describe('fundXLMReserve', () => {
    it('throws when wallet is not found', async () => {
      const svc = new WalletService(mockPool, mockKMS, defaultConfig());
      await expect(svc.fundXLMReserve('nonexistent', '2')).rejects.toThrow(
        'Wallet nonexistent not found',
      );
    });
  });
});
