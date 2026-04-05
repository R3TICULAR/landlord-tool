# Implementation Plan: Crypto Landlord Payments

## Overview

Incremental implementation of a TypeScript monorepo that enables tenants to pay rent via Stripe while the backend settles through USDC on Stellar via Circle. Each task builds on the previous, starting with shared types and data layer, then core services, integration adapters, pipeline orchestration, and finally frontend portals. All code examples use TypeScript with PostgreSQL, BullMQ, and fast-check for property tests.

## Tasks

- [x] 1. Set up monorepo structure, shared types, and database schema
  - [x] 1.1 Initialize TypeScript monorepo with `packages/shared`, `packages/backend`, and `packages/frontend` directories
    - Configure `tsconfig.json` with strict mode and path aliases
    - Add dependencies: `pg`, `bullmq`, `stripe`, `express`, `fast-check`, `vitest`
    - _Requirements: 1.1, 1.3_

  - [x] 1.2 Define shared TypeScript interfaces and enums
    - Create `PaymentRecord`, `PaymentStatus`, `Landlord`, `Tenant`, `Property`, `Lease`, `RecurringSchedule`, `LateFeeRecord`, `KYCRecord`, `AMLAlert`, `TransactionChain` interfaces as specified in the design
    - Create `PaginationParams`, `PaginatedResult`, `PropertyConfig`, `BankAccountDetails`, `KYCDocuments`, `PersonalInfo`, `SanctionMatch`, `AuditFilters`, `AuditReport`, `ReconciliationResult` supporting types
    - _Requirements: 1.4, 5.1, 8.1_

  - [x] 1.3 Create PostgreSQL migration scripts for all data models
    - Create tables: `landlords`, `tenants`, `properties`, `leases`, `payment_records`, `recurring_schedules`, `late_fee_records`, `kyc_records`, `aml_alerts`
    - All monetary values as integer cents; add indexes on `tenantId`, `landlordId`, `propertyId`, `status`, `createdAt`
    - Add soft-delete columns on user tables; add 7-year retention policy comments on `kyc_records` and `aml_alerts`
    - _Requirements: 8.4, 12.7_

- [x] 2. Implement Fee Service
  - [x] 2.1 Implement `FeeService.calculateServiceFee` and `FeeService.calculateLateFee`
    - `calculateServiceFee`: accept amount and payment method, return `{ serviceFee, totalAmount, netToLandlord }` with all values in USD cents
    - `calculateLateFee`: accept property config, rent amount, days late; apply fixed or percentage (basis points) fee only when days late exceeds grace period
    - _Requirements: 7.1, 7.2, 7.4, 11.1, 11.2, 11.3_

  - [ ]* 2.2 Write property test for fee calculation invariant
    - **Property 15: Fee calculation invariant** — for any amount A, verify `totalCharged = A + serviceFee`, `netToLandlord = A - platformFee`, and response contains a single "service fee" line item
    - **Validates: Requirements 7.1, 7.2, 7.4**

  - [ ]* 2.3 Write property test for late fee calculation
    - **Property 25: Late fee calculation** — for any property config with grace period G, late fee type T, value V, and payment D days late where D > G, verify correct fee amount
    - **Validates: Requirements 11.3**

  - [x] 2.4 Implement `FeeService.applyLateFee` and `FeeService.waiveLateFee`
    - `applyLateFee`: create `LateFeeRecord` with status "applied" and add to tenant's outstanding balance
    - `waiveLateFee`: update `LateFeeRecord` to status "waived", set `waivedBy` and `waivedAt`, subtract from outstanding balance
    - _Requirements: 11.3, 11.4, 11.6_

  - [ ]* 2.5 Write property test for late fee waiver round trip
    - **Property 26: Late fee waiver round trip** — for any applied late fee F on balance B, waiving results in balance B - F and a LateFeeRecord with status "waived" and non-null waivedBy
    - **Validates: Requirements 11.6**

- [x] 3. Implement Stripe Gateway
  - [x] 3.1 Implement `StripeGateway` with payment intent, subscription, and Connect account methods
    - `createPaymentIntent`, `confirmPaymentIntent`, `refundPayment` for one-time payments
    - `createSubscription`, `cancelSubscription`, `retryInvoice` for recurring billing
    - `createConnectAccount`, `getAccountStatus` for landlord onboarding
    - `verifyWebhookSignature` for webhook security
    - _Requirements: 1.2, 6.1, 10.2, 10.5_

  - [ ]* 3.2 Write unit tests for Stripe Gateway
    - Test webhook signature verification with valid/invalid signatures
    - Test payment intent creation with correct metadata mapping
    - Test subscription creation with billing anchor day
    - _Requirements: 1.2, 6.1_

- [x] 4. Implement Circle Bridge
  - [x] 4.1 Implement `CircleBridge` with USDC minting, Stellar transfer, redemption, and fiat payout methods
    - All methods must accept and use idempotency keys derived from PaymentRecord ID + stage name
    - `mintUSDC`: accept amount in USD cents, return mint ID and USDC amount
    - `transferUSDC`: accept wallet IDs and amount, return Stellar tx hash
    - `redeemUSDC`: convert USDC back to fiat
    - `payoutFiat`: initiate bank transfer to landlord
    - _Requirements: 2.1, 2.2, 3.1, 3.2_

  - [ ]* 4.2 Write property test for USDC mint amount equals fiat amount
    - **Property 4: USDC mint amount equals fiat amount** — for any confirmed Stripe payment of amount N cents, the Circle mint call requests exactly N cents worth of USDC
    - **Validates: Requirements 2.1**

  - [ ]* 4.3 Write unit tests for Circle Bridge
    - Test idempotency key generation
    - Test error handling for mint timeout, transfer rejection, redemption failure
    - Test response parsing for success and error cases
    - _Requirements: 2.1, 2.4, 2.5_

- [x] 5. Implement Wallet Service
  - [x] 5.1 Implement `WalletService` with wallet creation, trustline management, and KMS-based signing
    - `createWallet`: generate Stellar keypair, store private key in KMS, save public key to DB
    - `ensureUSDCTrustline`: add USDC trustline to wallet if not present
    - `fundXLMReserve`: fund wallet with minimum XLM for base reserve + trustlines
    - `getBalance`, `getWallet`, `signTransaction`: read operations and KMS-delegated signing
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [ ]* 5.2 Write property test for wallet creation lifecycle
    - **Property 19: Wallet creation on user lifecycle events** — landlord registration creates wallet with trustline; tenant's first payment creates wallet; subsequent payments don't create additional wallets
    - **Validates: Requirements 4.1, 4.2**

  - [ ]* 5.3 Write property test for XLM reserve sufficiency
    - **Property 20: XLM reserve sufficiency** — for any custodial wallet, XLM balance ≥ base_reserve + trustline_count × trustline_reserve
    - **Validates: Requirements 4.4**

- [x] 6. Checkpoint - Core services and integration adapters
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement Compliance Service
  - [x] 7.1 Implement `ComplianceService` with KYC verification, sanctions screening, and AML monitoring
    - `verifyIdentity`: validate documents, return verified/failed with failure reasons
    - `screenSanctions`: check against sanctions lists and PEP databases, restrict account on match
    - `monitorTransaction`: check amount thresholds and frequency limits, flag suspicious transactions
    - `getComplianceStatus`: return composite KYC/sanctions/restriction status
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

  - [ ]* 7.2 Write property test for KYC gates payouts
    - **Property 23: KYC gates payouts** — for any landlord, payoutsEnabled is false when kycVerified is false; no payout initiated when payoutsEnabled is false
    - **Validates: Requirements 10.5, 12.1**

  - [ ]* 7.3 Write property test for KYC failure restricts account
    - **Property 27: KYC failure restricts account** — for any user with KYC status "failed", payment initiation or receipt is rejected with restriction error
    - **Validates: Requirements 12.4**

  - [ ]* 7.4 Write property test for AML detection and transaction hold
    - **Property 28: AML detection and transaction hold** — for any transaction exceeding AML threshold or frequency limit, payment status set to "held", AMLAlert created with "pending_review", pipeline blocked
    - **Validates: Requirements 12.5, 12.6**

  - [ ]* 7.5 Write property test for sanctions screening on registration
    - **Property 29: Sanctions screening on registration** — for any user registration, sanctions/PEP screening runs before completion; matches restrict the account
    - **Validates: Requirements 12.3**

- [x] 8. Implement Onboarding Service
  - [x] 8.1 Implement `OnboardingService` with landlord/tenant registration and invite code management
    - `registerLandlord`: validate required fields (identity info, bank account), create Stripe Connect account, create custodial wallet, run sanctions screening
    - `registerTenant`: validate required fields (name, DOB, address), validate invite code, associate tenant with property/landlord, run sanctions screening
    - `generateInviteCode`: create unique invite code per property
    - `setRentAmount`, `updateRentAmount`: manage per-tenant rent with next-cycle effective date
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 12.2_

  - [ ]* 8.2 Write property test for registration required fields validation
    - **Property 30: Registration required fields validation** — landlord registration missing identity/bank details is rejected; tenant registration missing name/DOB/address is rejected
    - **Validates: Requirements 10.1, 12.2**

  - [ ]* 8.3 Write property test for invite code uniqueness
    - **Property 21: Invite code uniqueness** — for any two distinct properties, generated invite codes are different
    - **Validates: Requirements 10.3**

  - [ ]* 8.4 Write property test for tenant-property association via invite code
    - **Property 22: Tenant-property association via invite code** — for any tenant registration with valid invite code C mapping to property P owned by landlord L, resulting Lease has propertyId = P and landlordId = L
    - **Validates: Requirements 10.4**

  - [ ]* 8.5 Write property test for rent amount update effective next cycle
    - **Property 24: Rent amount update effective next cycle** — for any rent update from old to new, payments before next cycle use old amount, payments on/after use new amount
    - **Validates: Requirements 10.7**

- [x] 9. Implement Notification Service and WebSocket server
  - [x] 9.1 Implement `NotificationService` with email, in-app, and real-time broadcast methods
    - `sendEmail`: send templated email notifications
    - `sendInApp`: push in-app notification to user
    - `broadcastStatusUpdate`: emit payment status change via WebSocket to connected clients
    - All notifications must use fiat-friendly language with no crypto terminology
    - _Requirements: 5.2, 5.3_

  - [x] 9.2 Implement WebSocket server for real-time status updates
    - Authenticate WebSocket connections with user tokens
    - Route status updates to the correct tenant/landlord connection
    - _Requirements: 5.3_

- [x] 10. Implement Payment Service and settlement pipeline
  - [x] 10.1 Implement payment status state machine
    - Define valid transitions: initiated → processing → settled → paid_out; failure branches to failed → refunding → refunded
    - Reject any invalid status transition with an error
    - _Requirements: 5.1_

  - [ ]* 10.2 Write property test for valid payment status transitions
    - **Property 7: Valid payment status transitions** — for any PaymentRecord, only valid state machine transitions are permitted
    - **Validates: Requirements 5.1**

  - [x] 10.3 Implement `PaymentService.initiatePayment`
    - Create PaymentRecord, call FeeService for fee calculation, call StripeGateway to create payment intent
    - Check compliance status before proceeding; reject if KYC failed or account restricted
    - Create tenant custodial wallet on first payment via WalletService
    - _Requirements: 1.1, 1.2, 1.4, 4.2, 7.1_

  - [x] 10.4 Implement `PaymentService.processSettlement` as BullMQ job pipeline
    - Stage 1: Confirm Stripe payment (webhook-driven)
    - Stage 2: Mint USDC via CircleBridge (idempotent)
    - Stage 3: Transfer USDC on Stellar to landlord wallet
    - Stage 4: Redeem USDC to fiat via CircleBridge
    - Stage 5: Payout fiat to landlord bank account
    - Each stage updates PaymentRecord status and emits notification
    - Implement retry with exponential backoff (2s, 4s, 8s) for Stellar failures, max 3 retries
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.4_

  - [ ]* 10.5 Write property test for pipeline stage sequencing
    - **Property 5: Pipeline stage sequencing** — stages execute in strict order: Stripe → mint → transfer → redeem → payout; no stage executes before predecessor completes
    - **Validates: Requirements 2.2, 3.1, 3.2**

  - [ ]* 10.6 Write property test for retry with exponential backoff
    - **Property 6: Retry with exponential backoff** — for any failed Stellar transaction, max 3 retries with strictly increasing delays
    - **Validates: Requirements 2.4**

  - [ ]* 10.7 Write property test for notification on every status change
    - **Property 8: Notification on every status change** — for any status transition, exactly one notification emitted to relevant user in fiat-friendly language
    - **Validates: Requirements 5.3**

  - [x] 10.8 Implement `PaymentService.initiateRefund` with pipeline-stage-aware refund logic
    - Pre-settlement failure (status = processing): initiate Stripe refund for full totalCharged
    - Post-settlement failure (status = settled): reverse USDC transfer on Stellar, redeem reversed USDC, then Stripe refund
    - Update PaymentRecord through failed → refunding → refunded transitions
    - Notify tenant with refund amount and timeline; escalate to operator on refund failure
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_

  - [ ]* 10.9 Write property test for pre-settlement failure triggers refund
    - **Property 17: Pre-settlement failure triggers refund** — for any payment failing after fiat collection but before settlement, status transitions to "refunding" and Stripe refund initiated for full totalCharged
    - **Validates: Requirements 9.1**

  - [ ]* 10.10 Write property test for post-settlement failure triggers USDC reversal and refund
    - **Property 18: Post-settlement failure triggers USDC reversal and refund** — for any payment failing after settlement but before payout, USDC transfer reversed, USDC redeemed, and tenant refunded
    - **Validates: Requirements 9.2**

  - [x] 10.11 Implement `PaymentService.getPaymentStatus` and `PaymentService.getPaymentHistory`
    - `getPaymentStatus`: return PaymentRecord with fiat-friendly status labels
    - `getPaymentHistory`: paginated query filtered by userId and role; tenant view shows date/amount/status; landlord view additionally shows tenant reference
    - _Requirements: 5.4, 5.5_

  - [ ]* 10.12 Write property test for payment history contains required fields by role
    - **Property 9: Payment history contains required fields by role** — tenant entries contain date, amount, status; landlord entries additionally contain tenant reference
    - **Validates: Requirements 5.4, 5.5**

  - [ ]* 10.13 Write property test for payment record completeness
    - **Property 3: Payment record completeness** — for any payment reaching "paid_out", all external IDs, rates, and timestamps are non-null
    - **Validates: Requirements 1.4, 8.1, 8.2**

- [x] 11. Checkpoint - Payment pipeline complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Implement Recurring Service
  - [x] 12.1 Implement `RecurringService` with schedule creation, cancellation, and advance notice
    - `createSchedule`: create Stripe subscription via StripeGateway, store RecurringSchedule with day of month (1-28) and linked payment method
    - `cancelSchedule`: cancel Stripe subscription, update RecurringSchedule status to "cancelled"
    - `getSchedule`, `getUpcomingPayments`: read operations
    - `sendAdvanceNotice`: send notification at least 3 days before next charge date
    - _Requirements: 6.1, 6.3, 6.4_

  - [x] 12.2 Implement recurring payment trigger and retry logic
    - When Stripe subscription triggers a charge, process through the same settlement pipeline as one-time payments
    - On charge failure, retry up to 2 times over 5 days; notify tenant on each failed attempt
    - _Requirements: 6.2, 6.5_

  - [ ]* 12.3 Write property test for recurring schedule stores correct configuration
    - **Property 10: Recurring schedule stores correct configuration** — for any valid request with day D and method M, resulting RecurringSchedule has dayOfMonth = D and linked to M
    - **Validates: Requirements 6.1**

  - [ ]* 12.4 Write property test for recurring payments use same pipeline
    - **Property 11: Recurring payments use same pipeline** — recurring-triggered PaymentRecords have same structure and lifecycle as one-time payments
    - **Validates: Requirements 6.2**

  - [ ]* 12.5 Write property test for advance notice timing
    - **Property 12: Advance notice timing** — for any schedule with nextChargeDate T, notification sent at T' where T' ≤ T - 3 days
    - **Validates: Requirements 6.3**

  - [ ]* 12.6 Write property test for cancellation stops future charges
    - **Property 13: Cancellation stops future charges** — after cancellation, no new PaymentRecords created with that schedule's ID
    - **Validates: Requirements 6.4**

  - [ ]* 12.7 Write property test for recurring payment retry logic
    - **Property 14: Recurring payment retry logic** — failed recurring charge retries at most 2 times; tenant receives notification for each attempt (up to 3 total)
    - **Validates: Requirements 6.5**

- [x] 13. Implement Reconciliation Service
  - [x] 13.1 Implement `ReconciliationService` with transaction chain retrieval and reconciliation
    - `getFullTransactionChain`: assemble complete chain from PaymentRecord linking fiatIngress, usdcMint, stellarTransfer, usdcRedemption, fiatEgress
    - `reconcilePayment`: verify all stages match and amounts are consistent
    - `generateAuditReport`: query and aggregate payment data by filters
    - _Requirements: 8.1, 8.2, 8.3_

  - [ ]* 13.2 Write property test for transaction chain completeness
    - **Property 16: Transaction chain completeness** — for any completed payment (paid_out), TransactionChain has all five stages with non-null identifiers and timestamps
    - **Validates: Requirements 8.3**

- [x] 14. Implement API Gateway and webhook handlers
  - [x] 14.1 Implement Express API routes
    - `POST /payments` — initiate payment (calls PaymentService)
    - `GET /payments/:id` — get payment status
    - `GET /payments` — get payment history (role-aware)
    - `POST /recurring` — create recurring schedule
    - `DELETE /recurring/:id` — cancel recurring schedule
    - `POST /landlords/register` — landlord registration
    - `POST /tenants/register` — tenant registration
    - `POST /properties` — add property
    - `POST /properties/:id/invite` — generate invite code
    - `PUT /properties/:id/rent` — update rent amount
    - `PUT /properties/:id/late-fee-config` — configure late fees and grace period
    - `POST /late-fees/:id/waive` — waive a late fee
    - `POST /refunds` — initiate refund
    - `GET /reconciliation/:paymentId` — get transaction chain
    - All responses must use fiat-friendly language; no crypto terminology in any response body
    - _Requirements: 1.1, 1.5, 3.3, 5.2, 10.1, 10.3, 10.6, 11.1, 11.2, 11.6_

  - [x] 14.2 Implement Stripe webhook handler
    - Verify webhook signatures using `StripeGateway.verifyWebhookSignature`
    - Handle `payment_intent.succeeded`, `payment_intent.payment_failed`, `invoice.payment_succeeded`, `invoice.payment_failed` events
    - Route events to PaymentService or RecurringService as appropriate
    - _Requirements: 1.2, 2.1, 6.2_

  - [ ]* 14.3 Write property test for no crypto terminology leakage
    - **Property 1: No crypto terminology leakage** — for any user-facing API response, serialized JSON does not contain any crypto terms (cryptocurrency, blockchain, Stellar, USDC, Circle, wallet address, private key, XLM, trustline, gas fee, minting, on-chain)
    - **Validates: Requirements 1.5, 3.3, 4.5, 5.2, 7.3**

  - [ ]* 14.4 Write property test for USD-only currency display
    - **Property 2: USD-only currency display** — for any monetary amount in API responses, currency field is "USD" and display string uses "$" prefix
    - **Validates: Requirements 1.3**

- [x] 15. Implement dead letter queue, circuit breaker, and idempotency
  - [x] 15.1 Implement BullMQ dead letter queue and daily reconciliation job
    - Failed jobs that exhaust retries move to dead letter queue
    - Operator alert on each dead letter entry
    - Daily scheduled job to identify stuck payments
    - _Requirements: 2.5, 8.3_

  - [x] 15.2 Implement circuit breaker for Circle Bridge and Wallet Service
    - Open circuit if >50% error rate in 5-minute window
    - Queue new payments instead of attempting when circuit is open
    - _Requirements: 2.4, 2.5_

  - [x] 15.3 Implement idempotency key generation for all external API calls
    - Derive keys from PaymentRecord ID + stage name for Stripe and Circle calls
    - Ensure retries don't create duplicate charges, mints, or payouts
    - _Requirements: 2.4, 9.1, 9.2_

- [ ] 16. Checkpoint - Backend complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 17. Implement Tenant Portal (React)
  - [ ] 17.1 Implement payment initiation page
    - Payment form with amount display in USD, saved payment method selection, fee breakdown (single "service fee" line)
    - Confirmation screen showing total amount before submission
    - No crypto terminology anywhere in the UI
    - _Requirements: 1.1, 1.3, 1.5, 7.1, 7.2, 7.3_

  - [ ] 17.2 Implement payment history and status tracking views
    - Payment history list showing date, amount in USD, and status with fiat-friendly labels
    - Real-time status updates via WebSocket connection
    - _Requirements: 5.2, 5.4, 13.1, 13.4_

  - [ ] 17.3 Implement recurring payment management
    - Setup form for recurring payments with day-of-month selector (1-28) and payment method
    - View upcoming payments and cancel recurring schedule
    - _Requirements: 6.1, 6.4, 13.4_

  - [ ] 17.4 Implement tenant dashboard with lease terms display
    - Show current rent amount, due date, grace period end date, and outstanding late fees
    - Manage saved payment methods
    - Responsive design for desktop and mobile
    - _Requirements: 11.5, 13.3, 13.4, 13.7_

  - [ ]* 17.5 Write property test for tenant view displays lease terms
    - **Property 31: Tenant view displays lease terms** — for any active lease, tenant view includes rent amount, due date, grace period end date, and outstanding late fees
    - **Validates: Requirements 11.5, 13.7**

- [ ] 18. Implement Landlord Dashboard (React)
  - [ ] 18.1 Implement payout history and tenant payment status views
    - Payout history showing date, amount in USD, tenant reference, and status
    - Per-tenant payment status view
    - No crypto terminology anywhere in the UI
    - _Requirements: 3.3, 5.5, 13.2, 13.5_

  - [ ] 18.2 Implement property management and tenant configuration
    - Add property, generate invite codes, set/update rent amounts per tenant
    - Configure grace periods and late fee settings (fixed or percentage) per property
    - Waive late fees for specific tenants
    - _Requirements: 10.3, 10.6, 10.7, 11.1, 11.2, 11.6, 13.6_

  - [ ] 18.3 Implement payout bank account management and payment reports
    - Manage payout bank account details
    - Download payment reports
    - Responsive design for desktop and mobile
    - _Requirements: 7.4, 13.3, 13.5_

- [ ] 19. Wire frontend to backend and integrate WebSocket updates
  - [ ] 19.1 Connect Tenant Portal and Landlord Dashboard to API endpoints
    - Implement API client with authentication headers
    - Wire all forms and views to corresponding REST endpoints
    - _Requirements: 13.1, 13.2_

  - [ ] 19.2 Integrate WebSocket for real-time payment status updates
    - Connect to WebSocket server on login
    - Update payment status in UI on broadcast events
    - _Requirements: 5.3_

  - [ ]* 19.3 Write integration tests for end-to-end payment flow
    - Test full pipeline: tenant payment → status updates → landlord payout view
    - Test recurring billing: schedule → advance notice → charge → status
    - Test refund flow: failure → refund → tenant notification
    - _Requirements: 1.4, 2.1, 3.1, 6.2, 9.1_

- [ ] 20. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints at tasks 6, 11, 16, and 20 ensure incremental validation
- Property tests use fast-check with generators defined in the design document
- All monetary values are integer cents throughout the codebase
- All user-facing outputs must be free of crypto terminology

## Pre-Production Checklist

- [ ] Lock down CORS in `packages/backend/src/index.ts` — change `origin: true` back to specific allowed origins (e.g. your production domain) before deploying to production
