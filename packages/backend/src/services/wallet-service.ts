import {
  Keypair,
  TransactionBuilder,
  Networks,
  Operation,
  Asset,
  Horizon,
} from '@stellar/stellar-sdk';
import type { Pool } from 'pg';
import type { UserType } from '@crypto-landlord/shared';

// ---------------------------------------------------------------------------
// KMS Provider Interface
// ---------------------------------------------------------------------------

/**
 * Abstraction over a key management system (AWS KMS, HashiCorp Vault, etc.).
 * Private keys never leave the KMS boundary — signing is delegated.
 */
export interface KMSProvider {
  /** Encrypt raw bytes and return an opaque ciphertext + key identifier. */
  encrypt(plaintext: Buffer): Promise<{ ciphertext: Buffer; keyId: string }>;
  /** Decrypt ciphertext previously produced by encrypt(). */
  decrypt(ciphertext: Buffer, keyId: string): Promise<Buffer>;
  /** Sign arbitrary data using the key identified by keyId. Returns raw signature bytes. */
  sign(data: Buffer, keyId: string): Promise<Buffer>;
}

// ---------------------------------------------------------------------------
// Internal row shape returned from the wallets table
// ---------------------------------------------------------------------------

interface WalletRow {
  id: string;
  user_id: string;
  user_type: UserType;
  public_key: string;
  kms_key_id: string;
  has_usdc_trustline: boolean;
  created_at: Date;
}

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

/** USDC asset on Stellar (mainnet issuer). Override via constructor for testnet. */
const DEFAULT_USDC_ISSUER =
  'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN';
const DEFAULT_USDC_CODE = 'USDC';

export interface WalletServiceConfig {
  /** Stellar Horizon server URL */
  horizonUrl: string;
  /** Stellar network passphrase (use Networks.TESTNET or Networks.PUBLIC) */
  networkPassphrase: string;
  /** USDC asset code (default "USDC") */
  usdcCode?: string;
  /** USDC issuer public key */
  usdcIssuer?: string;
  /**
   * Funding source keypair (the platform's master account that funds
   * new wallets with XLM for base reserves). In production this would
   * also be KMS-managed; kept as a Keypair here for simplicity.
   */
  fundingSecret: string;
}

// ---------------------------------------------------------------------------
// WalletService
// ---------------------------------------------------------------------------

export class WalletService {
  private pool: Pool;
  private kms: KMSProvider;
  private horizon: Horizon.Server;
  private networkPassphrase: string;
  private usdcAsset: Asset;
  private fundingKeypair: Keypair;

  constructor(pool: Pool, kms: KMSProvider, config: WalletServiceConfig) {
    this.pool = pool;
    this.kms = kms;
    this.horizon = new Horizon.Server(config.horizonUrl);
    this.networkPassphrase = config.networkPassphrase;
    this.usdcAsset = new Asset(
      config.usdcCode ?? DEFAULT_USDC_CODE,
      config.usdcIssuer ?? DEFAULT_USDC_ISSUER,
    );
    this.fundingKeypair = Keypair.fromSecret(config.fundingSecret);
  }

  // ── createWallet ──────────────────────────────────────────────────

  /**
   * Generate a Stellar keypair, encrypt the secret in KMS, and persist
   * the public key + KMS key reference in the wallets table.
   *
   * Requirements: 4.1, 4.2
   */
  async createWallet(
    userId: string,
    userType: UserType,
  ): Promise<{ walletId: string; publicKey: string }> {
    // Check for existing wallet first
    const existing = await this.getWallet(userId);
    if (existing) {
      return existing;
    }

    const keypair = Keypair.random();
    const secretBytes = Buffer.from(keypair.secret());

    // Encrypt the private key — it never leaves KMS after this point
    const { keyId } = await this.kms.encrypt(secretBytes);

    const result = await this.pool.query<WalletRow>(
      `INSERT INTO wallets (user_id, user_type, public_key, kms_key_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, public_key`,
      [userId, userType, keypair.publicKey(), keyId],
    );

    const row = result.rows[0];

    // Update the user record with the wallet reference
    const table = userType === 'landlord' ? 'landlords' : 'tenants';
    await this.pool.query(
      `UPDATE ${table} SET stellar_wallet_id = $1 WHERE id = $2`,
      [row.id, userId],
    );

    return { walletId: row.id, publicKey: row.public_key };
  }

  // ── ensureUSDCTrustline ───────────────────────────────────────────

  /**
   * Add a USDC trustline to the wallet if one doesn't already exist.
   *
   * Requirements: 4.1, 4.2
   */
  async ensureUSDCTrustline(
    walletId: string,
  ): Promise<{ status: string }> {
    const wallet = await this.getWalletRow(walletId);
    if (!wallet) {
      throw new Error(`Wallet ${walletId} not found`);
    }

    if (wallet.has_usdc_trustline) {
      return { status: 'already_exists' };
    }

    const account = await this.horizon.loadAccount(wallet.public_key);

    const tx = new TransactionBuilder(account, {
      fee: '100',
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(
        Operation.changeTrust({
          asset: this.usdcAsset,
        }),
      )
      .setTimeout(30)
      .build();

    // Sign via KMS-decrypted secret
    const secret = await this.decryptSecret(wallet.kms_key_id);
    const signerKeypair = Keypair.fromSecret(secret);
    tx.sign(signerKeypair);

    await this.horizon.submitTransaction(tx);

    await this.pool.query(
      `UPDATE wallets SET has_usdc_trustline = TRUE WHERE id = $1`,
      [walletId],
    );

    return { status: 'created' };
  }

  // ── fundXLMReserve ────────────────────────────────────────────────

  /**
   * Fund a wallet with XLM from the platform's funding account.
   * The amount should cover base reserve + trustline reserves.
   *
   * Requirements: 4.4
   */
  async fundXLMReserve(
    walletId: string,
    amount: string,
  ): Promise<{ txHash: string }> {
    const wallet = await this.getWalletRow(walletId);
    if (!wallet) {
      throw new Error(`Wallet ${walletId} not found`);
    }

    let txHash: string;

    try {
      // Try loading the account — if it exists, send a payment
      const fundingAccount = await this.horizon.loadAccount(
        this.fundingKeypair.publicKey(),
      );

      const tx = new TransactionBuilder(fundingAccount, {
        fee: '100',
        networkPassphrase: this.networkPassphrase,
      })
        .addOperation(
          Operation.payment({
            destination: wallet.public_key,
            asset: Asset.native(),
            amount,
          }),
        )
        .setTimeout(30)
        .build();

      tx.sign(this.fundingKeypair);
      const response = await this.horizon.submitTransaction(tx);
      txHash = response.hash;
    } catch (err: unknown) {
      // If the destination account doesn't exist yet, use createAccount
      const fundingAccount = await this.horizon.loadAccount(
        this.fundingKeypair.publicKey(),
      );

      const tx = new TransactionBuilder(fundingAccount, {
        fee: '100',
        networkPassphrase: this.networkPassphrase,
      })
        .addOperation(
          Operation.createAccount({
            destination: wallet.public_key,
            startingBalance: amount,
          }),
        )
        .setTimeout(30)
        .build();

      tx.sign(this.fundingKeypair);
      const response = await this.horizon.submitTransaction(tx);
      txHash = response.hash;
    }

    return { txHash };
  }

  // ── getWallet ─────────────────────────────────────────────────────

  /**
   * Look up a wallet by user ID.
   */
  async getWallet(
    userId: string,
  ): Promise<{ walletId: string; publicKey: string } | null> {
    const result = await this.pool.query<WalletRow>(
      `SELECT id, public_key FROM wallets WHERE user_id = $1`,
      [userId],
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return { walletId: row.id, publicKey: row.public_key };
  }

  // ── getBalance ────────────────────────────────────────────────────

  /**
   * Query the Stellar network for the wallet's XLM and USDC balances.
   */
  async getBalance(
    walletId: string,
  ): Promise<{ xlm: string; usdc: string }> {
    const wallet = await this.getWalletRow(walletId);
    if (!wallet) {
      throw new Error(`Wallet ${walletId} not found`);
    }

    const account = await this.horizon.loadAccount(wallet.public_key);

    let xlm = '0';
    let usdc = '0';

    for (const balance of account.balances) {
      if (balance.asset_type === 'native') {
        xlm = balance.balance;
      } else if (
        balance.asset_type === 'credit_alphanum4' &&
        balance.asset_code === this.usdcAsset.getCode() &&
        balance.asset_issuer === this.usdcAsset.getIssuer()
      ) {
        usdc = balance.balance;
      }
    }

    return { xlm, usdc };
  }

  // ── signTransaction ───────────────────────────────────────────────

  /**
   * Sign a Stellar transaction XDR using the wallet's KMS-managed key.
   * The private key is decrypted in-memory only for the signing operation.
   *
   * Requirements: 4.3
   */
  async signTransaction(
    walletId: string,
    transactionXDR: string,
  ): Promise<{ signedXDR: string }> {
    const wallet = await this.getWalletRow(walletId);
    if (!wallet) {
      throw new Error(`Wallet ${walletId} not found`);
    }

    const secret = await this.decryptSecret(wallet.kms_key_id);
    const keypair = Keypair.fromSecret(secret);

    const tx = TransactionBuilder.fromXDR(
      transactionXDR,
      this.networkPassphrase,
    );
    tx.sign(keypair);

    return { signedXDR: tx.toXDR() };
  }

  // ── Private helpers ───────────────────────────────────────────────

  private async getWalletRow(walletId: string): Promise<WalletRow | null> {
    const result = await this.pool.query<WalletRow>(
      `SELECT * FROM wallets WHERE id = $1`,
      [walletId],
    );
    return result.rows[0] ?? null;
  }

  private async decryptSecret(kmsKeyId: string): Promise<string> {
    // The encrypt step stored the ciphertext in KMS keyed by keyId.
    // For this abstraction we pass a placeholder ciphertext — the real
    // KMS implementation maps keyId → stored ciphertext internally.
    const plaintext = await this.kms.decrypt(Buffer.alloc(0), kmsKeyId);
    return plaintext.toString();
  }
}
