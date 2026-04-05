import type { Pool } from 'pg';
import type { BankAccountDetails, PersonalInfo } from '@crypto-landlord/shared';
import type { StripeGateway } from './stripe-gateway';
import type { WalletService } from './wallet-service';
import type { ComplianceService } from './compliance-service';
/**
 * OnboardingService orchestrates landlord/tenant registration,
 * invite code management, and rent amount configuration.
 *
 * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 12.2
 */
export declare class OnboardingService {
    private pool;
    private stripeGateway;
    private walletService;
    private complianceService;
    constructor(pool: Pool, stripeGateway: StripeGateway, walletService: WalletService, complianceService: ComplianceService);
    /**
     * Register a new landlord: validate fields, create DB record,
     * Stripe Connect account, custodial wallet, and run sanctions screening.
     *
     * Requirements: 10.1, 10.2, 10.5, 12.2, 12.3
     */
    registerLandlord(params: {
        email: string;
        name: string;
        country: string;
        personalInfo: PersonalInfo;
        bankAccount: BankAccountDetails;
    }): Promise<{
        landlordId: string;
        stripeConnectUrl: string;
    }>;
    /**
     * Register a new tenant: validate fields, validate invite code,
     * associate with property/landlord, and run sanctions screening.
     *
     * Requirements: 10.4, 12.2, 12.3
     */
    registerTenant(params: {
        email: string;
        name: string;
        dateOfBirth: string;
        address: string;
        inviteCode: string;
    }): Promise<{
        tenantId: string;
        propertyId: string;
        landlordId: string;
    }>;
    /**
     * Generate a unique invite code for a property.
     *
     * Requirements: 10.3
     */
    generateInviteCode(landlordId: string, propertyId: string): Promise<{
        inviteCode: string;
    }>;
    /**
     * Set the rent amount for a tenant on a property.
     *
     * Requirements: 10.6
     */
    setRentAmount(landlordId: string, tenantId: string, propertyId: string, amount: number): Promise<void>;
    /**
     * Update the rent amount for a tenant, effective next billing cycle.
     *
     * Requirements: 10.7
     */
    updateRentAmount(landlordId: string, tenantId: string, propertyId: string, newAmount: number): Promise<{
        effectiveDate: Date;
    }>;
}
