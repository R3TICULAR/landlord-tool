import type { Pool } from 'pg';
import type { LateFeeRecord, PropertyConfig } from '@crypto-landlord/shared';

/**
 * Fee rate constants (all in basis points or fixed cents).
 * Stripe processing fees vary by payment method; platform fee is constant.
 */
const FEE_RATES = {
  /** Stripe card processing: 2.9% (290 basis points) */
  STRIPE_CARD_RATE_BPS: 290,
  /** Stripe card fixed fee: 30 cents */
  STRIPE_CARD_FIXED_CENTS: 30,
  /** Stripe ACH processing: 0.8% (80 basis points) */
  STRIPE_ACH_RATE_BPS: 80,
  /** Platform fee: 1% (100 basis points) */
  PLATFORM_FEE_RATE_BPS: 100,
} as const;

export interface ServiceFeeResult {
  serviceFee: number;
  totalAmount: number;
  netToLandlord: number;
}

export interface LateFeeResult {
  lateFeeAmount: number;
  appliesAfterGracePeriod: boolean;
}

export class FeeService {
  private pool: Pool | null;

  constructor(pool?: Pool) {
    this.pool = pool ?? null;
  }

  /**
   * Calculate the consolidated service fee for a payment.
   *
   * Combines Stripe processing fees and platform fee into a single
   * "service fee" line item. All math in integer cents.
   *
   * @param amount - Rent amount in USD cents
   * @param paymentMethod - Payment method type (e.g. 'card', 'ach')
   */
  calculateServiceFee(amount: number, paymentMethod: string): ServiceFeeResult {
    let processingFee: number;

    if (paymentMethod === 'ach') {
      // ACH: 0.8% of amount, no fixed fee
      processingFee = Math.round((amount * FEE_RATES.STRIPE_ACH_RATE_BPS) / 10_000);
    } else {
      // Card (default): 2.9% + 30 cents
      processingFee =
        Math.round((amount * FEE_RATES.STRIPE_CARD_RATE_BPS) / 10_000) +
        FEE_RATES.STRIPE_CARD_FIXED_CENTS;
    }

    const platformFee = Math.round(
      (amount * FEE_RATES.PLATFORM_FEE_RATE_BPS) / 10_000,
    );

    const serviceFee = processingFee + platformFee;
    const totalAmount = amount + serviceFee;
    const netToLandlord = amount - platformFee;

    return { serviceFee, totalAmount, netToLandlord };
  }

  /**
   * Calculate the late fee for a payment that is past due.
   *
   * The fee only applies when the number of days late exceeds the
   * property's configured grace period.
   *
   * @param propertyConfig - Property-level late fee configuration
   * @param rentAmount - Rent amount in USD cents
   * @param daysLate - Number of days past the due date
   */
  calculateLateFee(
    propertyConfig: PropertyConfig,
    rentAmount: number,
    daysLate: number,
  ): LateFeeResult {
    const exceedsGracePeriod = daysLate > propertyConfig.gracePeriodDays;

    if (!exceedsGracePeriod) {
      return { lateFeeAmount: 0, appliesAfterGracePeriod: false };
    }

    let lateFeeAmount: number;

    if (propertyConfig.lateFeeType === 'fixed') {
      // Fixed fee: value is already in USD cents
      lateFeeAmount = propertyConfig.lateFeeValue;
    } else {
      // Percentage: value is in basis points (e.g. 500 = 5%)
      lateFeeAmount = Math.round(
        (rentAmount * propertyConfig.lateFeeValue) / 10_000,
      );
    }

    return { lateFeeAmount, appliesAfterGracePeriod: true };
  }

  /**
   * Apply a late fee by inserting a LateFeeRecord with status "applied".
   *
   * @param params - tenantId, propertyId, leaseId, amount (cents), daysLate
   * @returns The created LateFeeRecord
   */
  async applyLateFee(params: {
    tenantId: string;
    propertyId: string;
    leaseId: string;
    amount: number;
    daysLate: number;
  }): Promise<LateFeeRecord> {
    if (!this.pool) {
      throw new Error('Database pool is required for applyLateFee');
    }

    const { tenantId, propertyId, leaseId, amount, daysLate } = params;

    const result = await this.pool.query(
      `INSERT INTO late_fee_records (tenant_id, property_id, lease_id, amount, days_late, status)
       VALUES ($1, $2, $3, $4, $5, 'applied')
       RETURNING id, tenant_id, property_id, lease_id, amount, days_late, status, waived_by, waived_at, applied_at, paid_at`,
      [tenantId, propertyId, leaseId, amount, daysLate],
    );

    const row = result.rows[0];
    return {
      id: row.id,
      tenantId: row.tenant_id,
      propertyId: row.property_id,
      leaseId: row.lease_id,
      amount: row.amount,
      daysLate: row.days_late,
      status: row.status,
      waivedBy: row.waived_by,
      waivedAt: row.waived_at,
      appliedAt: row.applied_at,
      paidAt: row.paid_at,
    };
  }

  /**
   * Waive a late fee by updating its status to "waived", recording who waived it,
   * and subtracting the fee from the tenant's outstanding balance.
   *
   * @param lateFeeId - The ID of the LateFeeRecord to waive
   * @param waiverId - The landlord ID performing the waiver
   * @returns The updated LateFeeRecord
   */
  async waiveLateFee(lateFeeId: string, waiverId: string): Promise<LateFeeRecord> {
    if (!this.pool) {
      throw new Error('Database pool is required for waiveLateFee');
    }

    const result = await this.pool.query(
      `UPDATE late_fee_records
       SET status = 'waived', waived_by = $1, waived_at = NOW()
       WHERE id = $2 AND status = 'applied'
       RETURNING id, tenant_id, property_id, lease_id, amount, days_late, status, waived_by, waived_at, applied_at, paid_at`,
      [waiverId, lateFeeId],
    );

    if (result.rows.length === 0) {
      throw new Error(`Late fee record ${lateFeeId} not found or not in "applied" status`);
    }

    const row = result.rows[0];
    return {
      id: row.id,
      tenantId: row.tenant_id,
      propertyId: row.property_id,
      leaseId: row.lease_id,
      amount: row.amount,
      daysLate: row.days_late,
      status: row.status,
      waivedBy: row.waived_by,
      waivedAt: row.waived_at,
      appliedAt: row.applied_at,
      paidAt: row.paid_at,
    };
  }
}
