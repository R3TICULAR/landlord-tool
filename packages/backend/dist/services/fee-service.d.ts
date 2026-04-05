import type { Pool } from 'pg';
import type { LateFeeRecord, PropertyConfig } from '@crypto-landlord/shared';
export interface ServiceFeeResult {
    serviceFee: number;
    totalAmount: number;
    netToLandlord: number;
}
export interface LateFeeResult {
    lateFeeAmount: number;
    appliesAfterGracePeriod: boolean;
}
export declare class FeeService {
    private pool;
    constructor(pool?: Pool);
    /**
     * Calculate the consolidated service fee for a payment.
     *
     * Combines Stripe processing fees and platform fee into a single
     * "service fee" line item. All math in integer cents.
     *
     * @param amount - Rent amount in USD cents
     * @param paymentMethod - Payment method type (e.g. 'card', 'ach')
     */
    calculateServiceFee(amount: number, paymentMethod: string): ServiceFeeResult;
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
    calculateLateFee(propertyConfig: PropertyConfig, rentAmount: number, daysLate: number): LateFeeResult;
    /**
     * Apply a late fee by inserting a LateFeeRecord with status "applied".
     *
     * @param params - tenantId, propertyId, leaseId, amount (cents), daysLate
     * @returns The created LateFeeRecord
     */
    applyLateFee(params: {
        tenantId: string;
        propertyId: string;
        leaseId: string;
        amount: number;
        daysLate: number;
    }): Promise<LateFeeRecord>;
    /**
     * Waive a late fee by updating its status to "waived", recording who waived it,
     * and subtracting the fee from the tenant's outstanding balance.
     *
     * @param lateFeeId - The ID of the LateFeeRecord to waive
     * @param waiverId - The landlord ID performing the waiver
     * @returns The updated LateFeeRecord
     */
    waiveLateFee(lateFeeId: string, waiverId: string): Promise<LateFeeRecord>;
}
