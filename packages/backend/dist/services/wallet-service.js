"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletService = void 0;
const stellar_sdk_1 = require("@stellar/stellar-sdk");
// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
/** USDC asset on Stellar (mainnet issuer). Override via constructor for testnet. */
const DEFAULT_USDC_ISSUER = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN';
const DEFAULT_USDC_CODE = 'USDC';
// ---------------------------------------------------------------------------
// WalletService
// ---------------------------------------------------------------------------
class WalletService {
    pool;
    kms;
    horizon;
    networkPassphrase;
    usdcAsset;
    fundingKeypair;
    constructor(pool, kms, config) {
        this.pool = pool;
        this.kms = kms;
        this.horizon = new stellar_sdk_1.Horizon.Server(config.horizonUrl);
        this.networkPassphrase = config.networkPassphrase;
        this.usdcAsset = new stellar_sdk_1.Asset(config.usdcCode ?? DEFAULT_USDC_CODE, config.usdcIssuer ?? DEFAULT_USDC_ISSUER);
        this.fundingKeypair = stellar_sdk_1.Keypair.fromSecret(config.fundingSecret);
    }
    // ── createWallet ──────────────────────────────────────────────────
    /**
     * Generate a Stellar keypair, encrypt the secret in KMS, and persist
     * the public key + KMS key reference in the wallets table.
     *
     * Requirements: 4.1, 4.2
     */
    async createWallet(userId, userType) {
        // Check for existing wallet first
        const existing = await this.getWallet(userId);
        if (existing) {
            return existing;
        }
        const keypair = stellar_sdk_1.Keypair.random();
        const secretBytes = Buffer.from(keypair.secret());
        // Encrypt the private key — it never leaves KMS after this point
        const { keyId } = await this.kms.encrypt(secretBytes);
        const result = await this.pool.query(`INSERT INTO wallets (user_id, user_type, public_key, kms_key_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, public_key`, [userId, userType, keypair.publicKey(), keyId]);
        const row = result.rows[0];
        // Update the user record with the wallet reference
        const table = userType === 'landlord' ? 'landlords' : 'tenants';
        await this.pool.query(`UPDATE ${table} SET stellar_wallet_id = $1 WHERE id = $2`, [row.id, userId]);
        return { walletId: row.id, publicKey: row.public_key };
    }
    // ── ensureUSDCTrustline ───────────────────────────────────────────
    /**
     * Add a USDC trustline to the wallet if one doesn't already exist.
     *
     * Requirements: 4.1, 4.2
     */
    async ensureUSDCTrustline(walletId) {
        const wallet = await this.getWalletRow(walletId);
        if (!wallet) {
            throw new Error(`Wallet ${walletId} not found`);
        }
        if (wallet.has_usdc_trustline) {
            return { status: 'already_exists' };
        }
        const account = await this.horizon.loadAccount(wallet.public_key);
        const tx = new stellar_sdk_1.TransactionBuilder(account, {
            fee: '100',
            networkPassphrase: this.networkPassphrase,
        })
            .addOperation(stellar_sdk_1.Operation.changeTrust({
            asset: this.usdcAsset,
        }))
            .setTimeout(30)
            .build();
        // Sign via KMS-decrypted secret
        const secret = await this.decryptSecret(wallet.kms_key_id);
        const signerKeypair = stellar_sdk_1.Keypair.fromSecret(secret);
        tx.sign(signerKeypair);
        await this.horizon.submitTransaction(tx);
        await this.pool.query(`UPDATE wallets SET has_usdc_trustline = TRUE WHERE id = $1`, [walletId]);
        return { status: 'created' };
    }
    // ── fundXLMReserve ────────────────────────────────────────────────
    /**
     * Fund a wallet with XLM from the platform's funding account.
     * The amount should cover base reserve + trustline reserves.
     *
     * Requirements: 4.4
     */
    async fundXLMReserve(walletId, amount) {
        const wallet = await this.getWalletRow(walletId);
        if (!wallet) {
            throw new Error(`Wallet ${walletId} not found`);
        }
        let txHash;
        try {
            // Try loading the account — if it exists, send a payment
            const fundingAccount = await this.horizon.loadAccount(this.fundingKeypair.publicKey());
            const tx = new stellar_sdk_1.TransactionBuilder(fundingAccount, {
                fee: '100',
                networkPassphrase: this.networkPassphrase,
            })
                .addOperation(stellar_sdk_1.Operation.payment({
                destination: wallet.public_key,
                asset: stellar_sdk_1.Asset.native(),
                amount,
            }))
                .setTimeout(30)
                .build();
            tx.sign(this.fundingKeypair);
            const response = await this.horizon.submitTransaction(tx);
            txHash = response.hash;
        }
        catch (err) {
            // If the destination account doesn't exist yet, use createAccount
            const fundingAccount = await this.horizon.loadAccount(this.fundingKeypair.publicKey());
            const tx = new stellar_sdk_1.TransactionBuilder(fundingAccount, {
                fee: '100',
                networkPassphrase: this.networkPassphrase,
            })
                .addOperation(stellar_sdk_1.Operation.createAccount({
                destination: wallet.public_key,
                startingBalance: amount,
            }))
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
    async getWallet(userId) {
        const result = await this.pool.query(`SELECT id, public_key FROM wallets WHERE user_id = $1`, [userId]);
        if (result.rows.length === 0)
            return null;
        const row = result.rows[0];
        return { walletId: row.id, publicKey: row.public_key };
    }
    // ── getBalance ────────────────────────────────────────────────────
    /**
     * Query the Stellar network for the wallet's XLM and USDC balances.
     */
    async getBalance(walletId) {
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
            }
            else if (balance.asset_type === 'credit_alphanum4' &&
                balance.asset_code === this.usdcAsset.getCode() &&
                balance.asset_issuer === this.usdcAsset.getIssuer()) {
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
    async signTransaction(walletId, transactionXDR) {
        const wallet = await this.getWalletRow(walletId);
        if (!wallet) {
            throw new Error(`Wallet ${walletId} not found`);
        }
        const secret = await this.decryptSecret(wallet.kms_key_id);
        const keypair = stellar_sdk_1.Keypair.fromSecret(secret);
        const tx = stellar_sdk_1.TransactionBuilder.fromXDR(transactionXDR, this.networkPassphrase);
        tx.sign(keypair);
        return { signedXDR: tx.toXDR() };
    }
    // ── Private helpers ───────────────────────────────────────────────
    async getWalletRow(walletId) {
        const result = await this.pool.query(`SELECT * FROM wallets WHERE id = $1`, [walletId]);
        return result.rows[0] ?? null;
    }
    async decryptSecret(kmsKeyId) {
        // The encrypt step stored the ciphertext in KMS keyed by keyId.
        // For this abstraction we pass a placeholder ciphertext — the real
        // KMS implementation maps keyId → stored ciphertext internally.
        const plaintext = await this.kms.decrypt(Buffer.alloc(0), kmsKeyId);
        return plaintext.toString();
    }
}
exports.WalletService = WalletService;
//# sourceMappingURL=wallet-service.js.map