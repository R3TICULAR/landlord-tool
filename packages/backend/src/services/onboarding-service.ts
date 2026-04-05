import crypto from 'node:crypto';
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
export class OnboardingService {
  constructor(
    private pool: Pool,
    private stripeGateway: StripeGateway,
    private walletService: WalletService,
    private complianceService: ComplianceService,
  ) {}

  // ── Landlord Registration ───────────────────────────────────────

  /**
   * Register a new landlord: validate fields, create DB record,
   * Stripe Connect account, custodial wallet, and run sanctions screening.
   *
   * Requirements: 10.1, 10.2, 10.5, 12.2, 12.3
   */
  async registerLandlord(params: {
    email: string;
    name: string;
    country: string;
    personalInfo: PersonalInfo;
    bankAccount: BankAccountDetails;
  }): Promise<{ landlordId: string; stripeConnectUrl: string }> {
    // Validate required identity fields
    if (!params.personalInfo.fullName) {
      throw new Error('Missing required field: fullName');
    }
    if (!params.personalInfo.dateOfBirth) {
      throw new Error('Missing required field: dateOfBirth');
    }
    if (!params.personalInfo.address) {
      throw new Error('Missing required field: address');
    }
    if (!params.personalInfo.country) {
      throw new Error('Missing required field: country');
    }

    // Validate required bank account fields
    if (!params.bankAccount.accountHolderName) {
      throw new Error('Missing required field: accountHolderName');
    }
    if (!params.bankAccount.routingNumber) {
      throw new Error('Missing required field: routingNumber');
    }
    if (!params.bankAccount.accountNumber) {
      throw new Error('Missing required field: accountNumber');
    }
    if (!params.bankAccount.accountType) {
      throw new Error('Missing required field: accountType');
    }

    // Insert landlord record
    const insertResult = await this.pool.query<{ id: string }>(
      `INSERT INTO landlords (email, name)
       VALUES ($1, $2)
       RETURNING id`,
      [params.email, params.name],
    );
    const landlordId = insertResult.rows[0].id;

    // Create Stripe Connect account (Req 10.2)
    const { accountId, onboardingUrl } =
      await this.stripeGateway.createConnectAccount(landlordId, {
        email: params.email,
        country: params.country,
      });

    await this.pool.query(
      `UPDATE landlords SET stripe_connect_account_id = $1 WHERE id = $2`,
      [accountId, landlordId],
    );

    // Create custodial Stellar wallet (Req 4.1)
    const { walletId } = await this.walletService.createWallet(
      landlordId,
      'landlord',
    );
    await this.walletService.ensureUSDCTrustline(walletId);

    // Run sanctions screening (Req 12.3)
    const screenResult = await this.complianceService.screenSanctions(
      landlordId,
      params.personalInfo,
    );

    if (!screenResult.clear) {
      throw new Error('Registration blocked: sanctions screening match');
    }

    return { landlordId, stripeConnectUrl: onboardingUrl };
  }

  // ── Tenant Registration ─────────────────────────────────────────

  /**
   * Register a new tenant: validate fields, validate invite code,
   * associate with property/landlord, and run sanctions screening.
   *
   * Requirements: 10.4, 12.2, 12.3
   */
  async registerTenant(params: {
    email: string;
    name: string;
    dateOfBirth: string;
    address: string;
    inviteCode: string;
  }): Promise<{ tenantId: string; propertyId: string; landlordId: string }> {
    // Validate required fields (Req 12.2)
    if (!params.name) {
      throw new Error('Missing required field: name');
    }
    if (!params.dateOfBirth) {
      throw new Error('Missing required field: dateOfBirth');
    }
    if (!params.address) {
      throw new Error('Missing required field: address');
    }

    // Validate invite code and look up property (Req 10.4)
    const propertyResult = await this.pool.query<{
      id: string;
      landlord_id: string;
    }>(
      `SELECT id, landlord_id FROM properties WHERE invite_code = $1`,
      [params.inviteCode],
    );

    if (propertyResult.rows.length === 0) {
      throw new Error('Invalid invite code');
    }

    const property = propertyResult.rows[0];

    // Insert tenant record
    const insertResult = await this.pool.query<{ id: string }>(
      `INSERT INTO tenants (email, name, date_of_birth, address)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [params.email, params.name, params.dateOfBirth, params.address],
    );
    const tenantId = insertResult.rows[0].id;

    // Create lease to associate tenant with property/landlord
    await this.pool.query(
      `INSERT INTO leases (property_id, tenant_id, landlord_id, rent_amount, due_day)
       VALUES ($1, $2, $3, 0, 1)`,
      [property.id, tenantId, property.landlord_id],
    );

    // Run sanctions screening (Req 12.3)
    const screenResult = await this.complianceService.screenSanctions(
      tenantId,
      {
        fullName: params.name,
        dateOfBirth: params.dateOfBirth,
        address: params.address,
        country: 'US',
      },
    );

    if (!screenResult.clear) {
      throw new Error('Registration blocked: sanctions screening match');
    }

    return {
      tenantId,
      propertyId: property.id,
      landlordId: property.landlord_id,
    };
  }

  // ── Invite Code Generation ──────────────────────────────────────

  /**
   * Generate a unique invite code for a property.
   *
   * Requirements: 10.3
   */
  async generateInviteCode(
    landlordId: string,
    propertyId: string,
  ): Promise<{ inviteCode: string }> {
    // Verify the property belongs to this landlord
    const propResult = await this.pool.query(
      `SELECT id FROM properties WHERE id = $1 AND landlord_id = $2`,
      [propertyId, landlordId],
    );

    if (propResult.rows.length === 0) {
      throw new Error('Property not found or not owned by landlord');
    }

    const inviteCode = crypto.randomBytes(16).toString('hex');

    await this.pool.query(
      `UPDATE properties SET invite_code = $1 WHERE id = $2`,
      [inviteCode, propertyId],
    );

    return { inviteCode };
  }

  // ── Rent Amount Management ──────────────────────────────────────

  /**
   * Set the rent amount for a tenant on a property.
   *
   * Requirements: 10.6
   */
  async setRentAmount(
    landlordId: string,
    tenantId: string,
    propertyId: string,
    amount: number,
  ): Promise<void> {
    const result = await this.pool.query(
      `UPDATE leases
       SET rent_amount = $1, updated_at = NOW()
       WHERE landlord_id = $2 AND tenant_id = $3 AND property_id = $4 AND status = 'active'`,
      [amount, landlordId, tenantId, propertyId],
    );

    if (result.rowCount === 0) {
      throw new Error('Active lease not found for the given landlord, tenant, and property');
    }
  }

  /**
   * Update the rent amount for a tenant, effective next billing cycle.
   *
   * Requirements: 10.7
   */
  async updateRentAmount(
    landlordId: string,
    tenantId: string,
    propertyId: string,
    newAmount: number,
  ): Promise<{ effectiveDate: Date }> {
    // Look up the lease to determine the next cycle date
    const leaseResult = await this.pool.query<{
      id: string;
      due_day: number;
    }>(
      `SELECT id, due_day FROM leases
       WHERE landlord_id = $1 AND tenant_id = $2 AND property_id = $3 AND status = 'active'`,
      [landlordId, tenantId, propertyId],
    );

    if (leaseResult.rows.length === 0) {
      throw new Error('Active lease not found for the given landlord, tenant, and property');
    }

    const lease = leaseResult.rows[0];

    // Calculate next billing cycle date
    const now = new Date();
    let effectiveDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      lease.due_day,
    );

    // If we're past this month's due day, move to next month
    if (now >= effectiveDate) {
      effectiveDate = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        lease.due_day,
      );
    }

    await this.pool.query(
      `UPDATE leases
       SET rent_amount = $1, updated_at = NOW()
       WHERE id = $2`,
      [newAmount, lease.id],
    );

    return { effectiveDate };
  }
}
