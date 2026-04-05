import type { Pool } from 'pg';
import type {
  KYCDocuments,
  PersonalInfo,
  SanctionMatch,
  PaymentRecord,
  KYCRecord,
  AMLAlert,
} from '@crypto-landlord/shared';

// --- Provider interfaces (swappable for real providers) ---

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

// --- AML configuration ---

export interface AMLConfig {
  /** Maximum single transaction amount in USD cents */
  maxTransactionAmount: number;
  /** Maximum number of transactions allowed within the frequency window */
  maxTransactionFrequency: number;
  /** Frequency window in hours */
  frequencyWindowHours: number;
}

const DEFAULT_AML_CONFIG: AMLConfig = {
  maxTransactionAmount: 1_000_000, // $10,000
  maxTransactionFrequency: 10,
  frequencyWindowHours: 24,
};

// --- Default stub providers ---

const defaultKYCProvider: KYCProvider = {
  async verifyDocuments(documents: KYCDocuments) {
    const failureReasons: string[] = [];
    if (!documents.governmentIdType) failureReasons.push('Missing government ID type');
    if (!documents.governmentIdNumber) failureReasons.push('Missing government ID number');
    if (!documents.proofOfAddress) failureReasons.push('Missing proof of address');
    return { verified: failureReasons.length === 0, failureReasons };
  },
};

const defaultSanctionsProvider: SanctionsProvider = {
  async screen(_personalInfo: PersonalInfo) {
    return { clear: true, matches: [] };
  },
};

export class ComplianceService {
  private pool: Pool;
  private kycProvider: KYCProvider;
  private sanctionsProvider: SanctionsProvider;
  private amlConfig: AMLConfig;

  constructor(
    pool: Pool,
    options?: {
      kycProvider?: KYCProvider;
      sanctionsProvider?: SanctionsProvider;
      amlConfig?: Partial<AMLConfig>;
    },
  ) {
    this.pool = pool;
    this.kycProvider = options?.kycProvider ?? defaultKYCProvider;
    this.sanctionsProvider = options?.sanctionsProvider ?? defaultSanctionsProvider;
    this.amlConfig = { ...DEFAULT_AML_CONFIG, ...options?.amlConfig };
  }

  /**
   * Verify a user's identity using KYC documents.
   * Creates/updates a KYCRecord in the database.
   *
   * Requirements: 12.1, 12.2
   */
  async verifyIdentity(
    userId: string,
    userType: 'tenant' | 'landlord',
    documents: KYCDocuments,
  ): Promise<{ verified: boolean; failureReasons?: string[] }> {
    const result = await this.kycProvider.verifyDocuments(documents);

    const status = result.verified ? 'verified' : 'failed';
    const verifiedAt = result.verified ? new Date() : null;

    await this.pool.query(
      `INSERT INTO kyc_records (user_id, user_type, document_type, verification_status, failure_reasons, verified_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id) DO UPDATE
       SET verification_status = $4, failure_reasons = $5, verified_at = $6, document_type = $3`,
      [
        userId,
        userType,
        documents.governmentIdType,
        status,
        JSON.stringify(result.failureReasons),
        verifiedAt,
      ],
    );

    if (!result.verified) {
      return { verified: false, failureReasons: result.failureReasons };
    }
    return { verified: true };
  }

  /**
   * Screen a user against sanctions lists and PEP databases.
   * Restricts the account if matches are found.
   *
   * Requirements: 12.3
   */
  async screenSanctions(
    userId: string,
    personalInfo: PersonalInfo,
  ): Promise<{ clear: boolean; matches?: SanctionMatch[] }> {
    const result = await this.sanctionsProvider.screen(personalInfo);

    if (!result.clear) {
      // Restrict account by marking sanctions as not cleared
      await this.pool.query(
        `UPDATE landlords SET sanctions_cleared = false WHERE id = $1`,
        [userId],
      );
      await this.pool.query(
        `UPDATE tenants SET sanctions_cleared = false WHERE id = $1`,
        [userId],
      );
      return { clear: false, matches: result.matches };
    }

    // Mark sanctions as cleared
    await this.pool.query(
      `UPDATE landlords SET sanctions_cleared = true WHERE id = $1`,
      [userId],
    );
    await this.pool.query(
      `UPDATE tenants SET sanctions_cleared = true WHERE id = $1`,
      [userId],
    );

    return { clear: true };
  }

  /**
   * Monitor a transaction for AML red flags.
   * Checks amount thresholds and frequency limits.
   * Flags suspicious transactions by creating an AMLAlert.
   *
   * Requirements: 12.5, 12.6
   */
  async monitorTransaction(
    paymentRecord: PaymentRecord,
  ): Promise<{ flagged: boolean; alertId?: string; reason?: string }> {
    // Check 1: Amount threshold
    if (paymentRecord.amount > this.amlConfig.maxTransactionAmount) {
      return this.createAlert(
        paymentRecord,
        'high_amount',
        `Transaction amount ${paymentRecord.amount} exceeds threshold ${this.amlConfig.maxTransactionAmount}`,
      );
    }

    // Check 2: Frequency limit within window
    const windowStart = new Date();
    windowStart.setHours(windowStart.getHours() - this.amlConfig.frequencyWindowHours);

    const frequencyResult = await this.pool.query(
      `SELECT COUNT(*)::int AS tx_count FROM payment_records
       WHERE tenant_id = $1 AND created_at >= $2`,
      [paymentRecord.tenantId, windowStart],
    );

    const txCount = frequencyResult.rows[0]?.tx_count ?? 0;
    if (txCount >= this.amlConfig.maxTransactionFrequency) {
      return this.createAlert(
        paymentRecord,
        'high_frequency',
        `User ${paymentRecord.tenantId} has ${txCount} transactions in the last ${this.amlConfig.frequencyWindowHours}h (limit: ${this.amlConfig.maxTransactionFrequency})`,
      );
    }

    return { flagged: false };
  }

  /**
   * Get composite compliance status for a user.
   *
   * Requirements: 12.4
   */
  async getComplianceStatus(
    userId: string,
  ): Promise<{ kycVerified: boolean; sanctionsCleared: boolean; restricted: boolean }> {
    // Check KYC status
    const kycResult = await this.pool.query(
      `SELECT verification_status FROM kyc_records WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [userId],
    );
    const kycVerified = kycResult.rows[0]?.verification_status === 'verified';

    // Check sanctions status from both user tables
    const landlordResult = await this.pool.query(
      `SELECT sanctions_cleared FROM landlords WHERE id = $1`,
      [userId],
    );
    const tenantResult = await this.pool.query(
      `SELECT sanctions_cleared FROM tenants WHERE id = $1`,
      [userId],
    );

    const sanctionsCleared =
      landlordResult.rows[0]?.sanctions_cleared ??
      tenantResult.rows[0]?.sanctions_cleared ??
      false;

    // Account is restricted if KYC failed or sanctions not cleared
    const restricted = !kycVerified || !sanctionsCleared;

    return { kycVerified, sanctionsCleared, restricted };
  }

  // --- Private helpers ---

  private async createAlert(
    paymentRecord: PaymentRecord,
    alertType: string,
    reason: string,
  ): Promise<{ flagged: boolean; alertId: string; reason: string }> {
    const result = await this.pool.query(
      `INSERT INTO aml_alerts (payment_id, user_id, alert_type, reason, status)
       VALUES ($1, $2, $3, $4, 'pending_review')
       RETURNING id`,
      [paymentRecord.id, paymentRecord.tenantId, alertType, reason],
    );

    return { flagged: true, alertId: result.rows[0].id, reason };
  }
}
