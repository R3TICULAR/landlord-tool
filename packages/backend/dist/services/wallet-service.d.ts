import type { Pool } from 'pg';
import type { UserType } from '@crypto-landlord/shared';
/**
 * Abstraction over a key management system (AWS KMS, HashiCorp Vault, etc.).
 * Private keys never leave the KMS boundary — signing is delegated.
 */
export interface KMSProvider {
    /** Encrypt raw bytes and return an opaque ciphertext + key identifier. */
    encrypt(plaintext: Buffer): Promise<{
        ciphertext: Buffer;
        keyId: string;
    }>;
    /** Decrypt ciphertext previously produced by encrypt(). */
    decrypt(ciphertext: Buffer, keyId: string): Promise<Buffer>;
    /** Sign arbitrary data using the key identified by keyId. Returns raw signature bytes. */
    sign(data: Buffer, keyId: string): Promise<Buffer>;
}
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
export declare class WalletService {
    private pool;
    private kms;
    private horizon;
    private networkPassphrase;
    private usdcAsset;
    private fundingKeypair;
    constructor(pool: Pool, kms: KMSProvider, config: WalletServiceConfig);
    /**
     * Generate a Stellar keypair, encrypt the secret in KMS, and persist
     * the public key + KMS key reference in the wallets table.
     *
     * Requirements: 4.1, 4.2
     */
    createWallet(userId: string, userType: UserType): Promise<{
        walletId: string;
        publicKey: string;
    }>;
    /**
     * Add a USDC trustline to the wallet if one doesn't already exist.
     *
     * Requirements: 4.1, 4.2
     */
    ensureUSDCTrustline(walletId: string): Promise<{
        status: string;
    }>;
    /**
     * Fund a wallet with XLM from the platform's funding account.
     * The amount should cover base reserve + trustline reserves.
     *
     * Requirements: 4.4
     */
    fundXLMReserve(walletId: string, amount: string): Promise<{
        txHash: string;
    }>;
    /**
     * Look up a wallet by user ID.
     */
    getWallet(userId: string): Promise<{
        walletId: string;
        publicKey: string;
    } | null>;
    /**
     * Query the Stellar network for the wallet's XLM and USDC balances.
     */
    getBalance(walletId: string): Promise<{
        xlm: string;
        usdc: string;
    }>;
    /**
     * Sign a Stellar transaction XDR using the wallet's KMS-managed key.
     * The private key is decrypted in-memory only for the signing operation.
     *
     * Requirements: 4.3
     */
    signTransaction(walletId: string, transactionXDR: string): Promise<{
        signedXDR: string;
    }>;
    private getWalletRow;
    private decryptSecret;
}
