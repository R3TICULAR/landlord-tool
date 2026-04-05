# Requirements Document

## Introduction

A payment system that enables tenants to pay rent to landlords through a familiar fiat payment experience, while the backend leverages the Stellar network and Circle USDC for actual payment processing and settlement. Stripe handles the tenant-facing fiat payment collection and recurring billing, Circle's APIs handle USDC minting/redemption on Stellar, and the crypto layer is fully abstracted — tenants interact with what appears to be a standard Stripe-powered payment platform, while landlords receive fiat-denominated payments settled via USDC on Stellar.

## Glossary

- **Payment_System**: The overall application that orchestrates tenant payments, Stellar transactions, and landlord payouts
- **Tenant**: An end user who pays rent through the system using traditional fiat payment methods
- **Landlord**: A property owner who receives rent payments through the system in fiat currency
- **Stripe_Gateway**: The Stripe-powered service that handles fiat currency collection from tenants (cards, bank transfers, ACH) and manages recurring billing subscriptions
- **Circle_Bridge**: The backend service that uses Circle's APIs to mint USDC from fiat, transfer USDC on the Stellar network, and redeem USDC back to fiat for landlord payouts
- **USDC**: USD Coin, a fiat-backed stablecoin issued by Circle, used on the Stellar network to avoid cryptocurrency price volatility
- **Wallet_Service**: The backend service that manages custodial Stellar wallets on behalf of tenants and landlords, holding USDC during settlement
- **Payment_Record**: A ledger entry tracking the full lifecycle of a payment from tenant initiation to landlord settlement
- **Recurring_Schedule**: A Stripe subscription or scheduled payment configuration that automatically charges a tenant on a defined interval (e.g., monthly)
- **Tenant_Portal**: The tenant-facing web interface for making payments, managing recurring schedules, and viewing payment history
- **Landlord_Dashboard**: The landlord-facing web interface for viewing received payments, managing payout settings, and tracking tenant payment schedules

## Requirements

### Requirement 1: Tenant Payment Initiation

**User Story:** As a tenant, I want to pay my rent using familiar fiat payment methods (bank transfer, debit card), so that I can pay rent without needing any cryptocurrency knowledge.

#### Acceptance Criteria

1. WHEN a tenant initiates a payment, THE Payment_System SHALL present payment options exclusively in USD
2. WHEN a tenant selects a payment method, THE Stripe_Gateway SHALL accept payment via card, ACH bank transfer, or other Stripe-supported methods
3. THE Payment_System SHALL display all amounts, fees, and confirmations in USD
4. WHEN a tenant submits a payment, THE Payment_System SHALL generate a Payment_Record with a unique identifier, Stripe payment intent ID, and timestamp
5. THE Payment_System SHALL hide all references to cryptocurrency, blockchain, Stellar, USDC, or Circle from the tenant-facing interface

### Requirement 2: Fiat-to-Stellar Conversion via Circle USDC

**User Story:** As the system operator, I want tenant fiat payments to be automatically converted to USDC and routed through the Stellar network, so that settlement is fast, cost-effective, and avoids crypto price volatility.

#### Acceptance Criteria

1. WHEN the Stripe_Gateway confirms receipt of a tenant's fiat payment, THE Circle_Bridge SHALL mint USDC equivalent to the fiat amount using Circle's API
2. WHEN USDC minting is complete, THE Circle_Bridge SHALL transfer the USDC on the Stellar network to the landlord's custodial wallet
3. THE Circle_Bridge SHALL complete the fiat-to-USDC conversion and Stellar network transfer within 60 seconds of Stripe payment confirmation
4. IF the Stellar network transaction fails, THEN THE Circle_Bridge SHALL retry the transaction up to 3 times with exponential backoff
5. IF all retry attempts fail, THEN THE Circle_Bridge SHALL flag the Payment_Record as failed and notify the system operator

### Requirement 3: Landlord Payout in Fiat

**User Story:** As a landlord, I want to receive my rental income in fiat currency deposited to my bank account, so that I don't need to manage cryptocurrency.

#### Acceptance Criteria

1. WHEN the USDC transfer settles in the landlord's custodial wallet on Stellar, THE Circle_Bridge SHALL redeem the USDC back to fiat currency using Circle's API
2. WHEN fiat redemption is complete, THE Circle_Bridge SHALL initiate a bank transfer to the landlord's registered bank account via Circle's payout rails or Stripe Connect
3. THE Payment_System SHALL display all received payments to the landlord in fiat currency with no cryptocurrency references
4. THE Circle_Bridge SHALL complete the landlord payout within 2 business days of Stellar settlement
5. IF the bank transfer to the landlord fails, THEN THE Circle_Bridge SHALL retry the transfer and notify the landlord of the delay

### Requirement 4: Custodial Wallet Management

**User Story:** As the system operator, I want the system to manage Stellar wallets on behalf of users, so that neither tenants nor landlords need to interact with cryptocurrency wallets.

#### Acceptance Criteria

1. WHEN a landlord registers on the platform, THE Wallet_Service SHALL create a custodial Stellar wallet with a USDC trustline associated with the landlord's account
2. WHEN a tenant makes their first payment, THE Wallet_Service SHALL create a custodial Stellar wallet with a USDC trustline associated with the tenant's account
3. THE Wallet_Service SHALL manage all wallet private keys in a secure key management system
4. THE Wallet_Service SHALL maintain sufficient XLM reserves in each custodial wallet to meet Stellar network minimum balance and trustline requirements
5. THE Payment_System SHALL not expose wallet addresses, private keys, USDC balances, or any Stellar account details to tenants or landlords

### Requirement 5: Payment Tracking and Transparency

**User Story:** As a tenant or landlord, I want to see the status of my payments in real time, so that I have confidence my payment is being processed.

#### Acceptance Criteria

1. WHEN a tenant submits a payment, THE Payment_System SHALL update the Payment_Record status through each stage: initiated, processing, settled, paid out
2. THE Payment_System SHALL present payment status to tenants and landlords using fiat-friendly language (e.g., "Payment Received", "Funds Transferred") with no blockchain terminology
3. WHEN a payment status changes, THE Payment_System SHALL notify the relevant tenant or landlord via email or in-app notification
4. THE Payment_System SHALL provide tenants with a payment history showing date, amount in fiat, and status for each payment
5. THE Payment_System SHALL provide landlords with a payout history showing date, amount in fiat, tenant reference, and status for each received payment

### Requirement 6: Recurring Rent Payments

**User Story:** As a tenant, I want to set up automatic recurring rent payments, so that I don't have to manually pay each month.

#### Acceptance Criteria

1. WHEN a tenant opts into recurring payments, THE Stripe_Gateway SHALL create a Recurring_Schedule that charges the tenant's saved payment method on the configured day each month
2. WHEN a Recurring_Schedule triggers, THE Payment_System SHALL process the payment through the same fiat-to-USDC-to-fiat pipeline as a one-time payment
3. THE Payment_System SHALL notify the tenant at least 3 days before a scheduled recurring payment is charged
4. WHEN a tenant requests cancellation of a Recurring_Schedule, THE Stripe_Gateway SHALL cancel the subscription and stop future charges within 24 hours
5. IF a recurring payment charge fails, THEN THE Stripe_Gateway SHALL retry the charge up to 2 times over 5 days and notify the tenant of each failed attempt

### Requirement 7: Fee Handling

**User Story:** As a tenant, I want to see any fees upfront before confirming my payment, so that I know the total cost.

#### Acceptance Criteria

1. WHEN a tenant initiates a payment, THE Payment_System SHALL calculate and display the total amount including all fees before the tenant confirms
2. THE Payment_System SHALL present fees as a single service fee in fiat currency, combining Stripe processing fees, Circle conversion costs, Stellar network fees, and platform fees
3. THE Payment_System SHALL not reference Stellar network fees, USDC minting fees, gas fees, or any crypto-related fee terminology to the tenant
4. WHEN a landlord views a received payment, THE Payment_System SHALL show the net amount received after any applicable fees

### Requirement 8: Reconciliation and Audit Trail

**User Story:** As the system operator, I want a complete audit trail linking fiat transactions to Stellar transactions, so that I can reconcile payments and resolve disputes.

#### Acceptance Criteria

1. THE Payment_System SHALL maintain a Payment_Record that links the tenant's fiat payment, the Stellar network transaction hash, and the landlord's fiat payout for each payment
2. THE Payment_System SHALL record exchange rates used for each fiat-to-USDC and USDC-to-fiat conversion within the Payment_Record
3. WHEN a dispute is raised, THE Payment_System SHALL provide the full transaction chain from fiat ingress to Stellar settlement to fiat egress
4. THE Payment_System SHALL store all Payment_Records for a minimum of 7 years to comply with financial record-keeping requirements

### Requirement 9: Error Handling and Refunds

**User Story:** As a tenant, I want to receive a refund if my payment cannot be completed, so that I don't lose money due to system failures.

#### Acceptance Criteria

1. IF a payment fails after fiat has been collected but before Stellar settlement, THEN THE Payment_System SHALL initiate a full refund to the tenant's original payment method
2. IF a payment fails after Stellar settlement but before landlord payout, THEN THE Circle_Bridge SHALL reverse the USDC transfer and THE Payment_System SHALL initiate a refund to the tenant
3. THE Payment_System SHALL complete refunds within 5 business days of a confirmed payment failure
4. WHEN a refund is initiated, THE Payment_System SHALL notify the tenant with the refund amount in fiat and the expected timeline
5. IF a refund fails, THEN THE Payment_System SHALL escalate to the system operator and notify the tenant of the delay

### Requirement 10: Landlord and Tenant Onboarding

**User Story:** As a landlord, I want to register and configure my account so that I can start receiving rent payments from my tenants.

#### Acceptance Criteria

1. WHEN a landlord registers, THE Payment_System SHALL collect the landlord's identity verification information and bank account details for payouts
2. WHEN a landlord completes registration, THE Payment_System SHALL create a Stripe Connect account for the landlord
3. WHEN a landlord adds a property, THE Payment_System SHALL generate a unique payment link or invite code that the landlord can share with tenants
4. WHEN a tenant registers using a landlord's invite, THE Payment_System SHALL associate the tenant with the landlord's property and present the Tenant_Portal
5. THE Payment_System SHALL verify landlord identity before enabling payouts, using Stripe Connect's identity verification flow
6. WHEN a landlord adds a tenant to a property, THE Payment_System SHALL allow the landlord to set a custom rent amount in USD for that tenant
7. WHEN a landlord updates a tenant's rent amount, THE Payment_System SHALL apply the new amount starting from the next billing cycle and notify the tenant of the change

### Requirement 11: Late Payment Fees and Grace Periods

**User Story:** As a landlord, I want to configure late payment fees and grace periods, so that tenants are incentivized to pay on time and I am compensated for late payments.

#### Acceptance Criteria

1. WHEN a landlord configures a property, THE Payment_System SHALL allow the landlord to set a grace period (in days) after the rent due date before a late fee applies
2. WHEN a landlord configures a property, THE Payment_System SHALL allow the landlord to set a late fee as a fixed USD amount or a percentage of the rent amount
3. WHEN a tenant's payment is not received within the grace period, THE Payment_System SHALL automatically add the configured late fee to the tenant's outstanding balance
4. WHEN a late fee is applied, THE Payment_System SHALL notify the tenant of the late fee amount and the updated total due
5. THE Payment_System SHALL display the grace period end date and any applicable late fee terms to the tenant before the due date
6. WHEN a landlord waives a late fee for a specific tenant, THE Payment_System SHALL remove the late fee from the tenant's outstanding balance and record the waiver in the Payment_Record

### Requirement 12: KYC and AML Compliance

**User Story:** As the system operator, I want to verify the identity of all users and monitor transactions for suspicious activity, so that the platform complies with Know Your Customer and Anti-Money Laundering regulations.

#### Acceptance Criteria

1. WHEN a landlord registers, THE Payment_System SHALL require identity verification (government-issued ID and proof of address) before enabling payouts
2. WHEN a tenant registers, THE Payment_System SHALL collect and verify the tenant's full legal name, date of birth, and address
3. THE Payment_System SHALL screen all users against sanctions lists and politically exposed persons (PEP) databases during registration
4. IF a user fails identity verification, THEN THE Payment_System SHALL restrict the user's account from processing payments and notify the user of the required remediation steps
5. THE Payment_System SHALL monitor transactions for patterns indicative of money laundering, including unusually large payments, rapid successive transactions, and payments inconsistent with stated rent amounts
6. IF a transaction triggers an AML alert, THEN THE Payment_System SHALL hold the transaction, flag it for manual review by the system operator, and record the alert in the audit trail
7. THE Payment_System SHALL retain all KYC documentation and AML screening results for a minimum of 7 years

### Requirement 13: Frontend Portals

**User Story:** As a developer, I want tenant and landlord interfaces that present a conventional fiat payment experience, so that end users have a seamless, familiar interaction.

#### Acceptance Criteria

1. THE Tenant_Portal SHALL present a conventional payment interface with no visual or textual indicators of cryptocurrency or blockchain technology
2. THE Landlord_Dashboard SHALL present a conventional financial dashboard showing fiat-denominated income, payout history, and tenant payment summaries
3. THE Tenant_Portal and Landlord_Dashboard SHALL use responsive design to support desktop and mobile viewports
4. THE Tenant_Portal SHALL allow tenants to manage saved payment methods, view payment history, and configure Recurring_Schedules
5. THE Landlord_Dashboard SHALL allow landlords to view per-tenant payment status, manage payout bank accounts, and download payment reports
6. THE Landlord_Dashboard SHALL allow landlords to set and update custom rent amounts, grace periods, and late fee configurations per tenant
7. THE Tenant_Portal SHALL display the tenant's current rent amount, due date, grace period, and any outstanding late fees
