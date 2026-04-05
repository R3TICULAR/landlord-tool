import type { Pool } from 'pg';
import type { KYCDocuments, PersonalInfo, SanctionMatch, PaymentRecord } from '@crypto-landlord/shared';
export interface KYCProvider {
    verifyDocuments(documents: KYCDocuments): Promise<{
        verified: boolean;
        failureReasons: string[];
    }>;
}
export interface SanctionsProvider {
    screen(personalInfo: PersonalInfo): Promise<{
        clear: boolean;
        matches: SanctionMatch[];
    }>;
}
export interface AMLConfig {
    /** Maximum single transaction amount in USD cents */
    maxTransactionAmount: number;
    /** Maximum number of transactions allowed within the frequency window */
    maxTransactionFrequency: number;
    /** Frequency window in hours */
    frequencyWindowHours: number;
}
export declare class ComplianceService {
    private pool;
    private kycProvider;
    private sanctionsProvider;
    private amlConfig;
    constructor(pool: Pool, options?: {
        kycProvider?: KYCProvider;
        sanctionsProvider?: SanctionsProvider;
        amlConfig?: Partial<AMLConfig>;
    });
    /**
     * Verify a user's identity using KYC documents.
     * Creates/updates a KYCRecord in the database.
     *
     * Requirements: 12.1, 12.2
     */
    verifyIdentity(userId: string, userType: 'tenant' | 'landlord', documents: KYCDocuments): Promise<{
        verified: boolean;
        failureReasons?: string[];
    }>;
    /**
     * Screen a user against sanctions lists and PEP databases.
     * Restricts the account if matches are found.
     *
     * Requirements: 12.3
     */
    screenSanctions(userId: string, personalInfo: PersonalInfo): Promise<{
        clear: boolean;
        matches?: SanctionMatch[];
    }>;
    /**
     * Monitor a transaction for AML red flags.
     * Checks amount thresholds and frequency limits.
     * Flags suspicious transactions by creating an AMLAlert.
     *
     * Requirements: 12.5, 12.6
     */
    monitorTransaction(paymentRecord: PaymentRecord): Promise<{
        flagged: boolean;
        alertId?: string;
        reason?: string;
    }>;
    /**
     * Get composite compliance status for a user.
     *
     * Requirements: 12.4
     */
    getComplianceStatus(userId: string): Promise<{
        kycVerified: boolean;
        sanctionsCleared: boolean;
        restricted: boolean;
    }>;
    private createAlert;
}
