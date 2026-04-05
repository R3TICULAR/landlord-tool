# Design Document: Crypto Landlord Payments

## Overview

This system enables tenants to pay rent via familiar fiat payment methods while the backend settles payments through USDC on the Stellar network. The architecture is a Node.js/TypeScript backend with three external integration layers — Stripe (fiat collection and recurring billing), Circle (USDC minting/redemption on Stellar), and the Stellar SDK (custodial wallet management). A React frontend provides Tenant Portal and Landlord Dashboard experiences that are entirely fiat-denominated with zero crypto terminology exposed.

The core flow is: Tenant pays via Stripe → backend mints USDC via Circle → USDC transfers on Stellar to landlord's custodial wallet → USDC redeemed to fiat via Circle → fiat deposited to landlord's bank. The system abstracts all crypto complexity behind conventional payment UX.

### Key Design Decisions

1. **TypeScript monorepo** — shared types between backend and frontend reduce drift and enable end-to-end type safety.
2. **PostgreSQL** — relational database for payment records, user accounts, and audit trail. Financial data demands ACID transactions and strong consistency.
3. **Stripe Connect** — used for both tenant payment collection and landlord identity verification/payout routing. Avoids building custom payment onboarding.
4. **Circle APIs (not raw Stellar SDK for USDC)** — Circle handles USDC minting/redemption and provides regulated on/off ramps. We use Stellar SDK only for wallet creation and trustline management.
5. **Bull/BullMQ job queues** — async processing for the fiat→USDC→Stellar→fiat pipeline. Enables retry logic, exponential backoff, and failure isolation.
6. **Custodial wallet model** — private keys stored in a KMS (AWS KMS or HashiCorp Vault). Users never see wallet addresses or balances.
7. **Event-driven status updates** — payment status changes emit events that trigger notifications (email/in-app) and update the frontend in real time via WebSockets.

## Architecture

```mermaid
graph TB
    subgraph Frontend
        TP[Tenant Portal - React]
        LD[Landlord Dashboard - React]
    end

    subgraph API Layer
        GW[API Gateway / Express]
        WS[WebSocket Server]
    end

    subgraph Core Services
        PS[Payment Service]
        RS[Recurring Service]
        FS[Fee Service]
        OS[Onboarding Service]
        NS[Notification Service]
        CS[Compliance Service]
        RC[Reconciliation Service]
    end

    subgraph Integration Layer
        SG[Stripe Gateway]
        CB[Circle Bridge]
        WM[Wallet Service]
    end

    subgraph External
        Stripe[Stripe API]
        Circle[Circle API]
        Stellar[Stellar Network]
        KMS[Key Management Service]
    end

    subgraph Data
        DB[(PostgreSQL)]
        Queue[BullMQ / Redis]
    end

    TP --> GW
    LD --> GW
    GW --> PS
    GW --> RS
    GW --> FS
    GW --> OS
    GW --> CS
    GW --> RC
    PS --> SG
    PS --> CB
    PS --> WM
    PS --> NS
    RS --> SG
    RS --> PS
    FS --> PS
    OS --> SG
    OS --> WM
    OS --> CS
    CS --> SG
    SG --> Stripe
    CB --> Circle
    WM --> Stellar
    WM --> KMS
    PS --> DB
    PS --> Queue
    RS --> Queue
    NS --> WS
    WS --> TP
    WS --> LD
```

### Request Flow: One-Time Payment

```mermaid
sequenceDiagram
    participant T as Tenant Portal
    participant API as API Gateway
    participant PS as Payment Service
    participant SG as Stripe Gateway
    participant CB as Circle Bridge
    participant WM as Wallet Service
    participant NS as Notification Service

    T->>API: POST /payments (amount, paymentMethodId)
    API->>PS: initiatePayment()
    PS->>SG: createPaymentIntent(amount, method)
    SG-->>PS: paymentIntentId, status=processing
    PS->>PS: Create PaymentRecord (status=initiated)
    PS-->>T: { paymentId, status: "initiated" }

    Note over SG: Stripe webhook: payment_intent.succeeded
    SG->>PS: handleStripeWebhook(paymentConfirmed)
    PS->>PS: Update PaymentRecord (status=processing)
    PS->>NS: notify(tenant, "Payment Received")
    PS->>CB: mintUSDC(amount)
    CB-->>PS: mintId, usdcAmount
    PS->>CB: transferUSDC(landlordWallet, amount)
    CB-->>PS: stellarTxHash
    PS->>PS: Update PaymentRecord (status=settled, txHash)
    PS->>CB: redeemUSDC(amount)
    CB-->>PS: redemptionId
    PS->>CB: payoutFiat(landlordBankAccount, amount)
    CB-->>PS: payoutId
    PS->>PS: Update PaymentRecord (status=paid_out)
    PS->>NS: notify(landlord, "Funds Transferred")
    PS->>NS: notify(tenant, "Payment Complete")
```


## Components and Interfaces

### 1. Stripe Gateway (`stripe-gateway.ts`)

Wraps all Stripe API interactions. Handles payment intents, subscriptions, Connect accounts, and webhook verification.

```typescript
interface StripeGateway {
  // Payment collection
  createPaymentIntent(params: { amount: number; currency: 'usd'; paymentMethodId: string; tenantId: string; metadata: Record<string, string> }): Promise<{ intentId: string; clientSecret: string; status: string }>;
  confirmPaymentIntent(intentId: string): Promise<{ status: string }>;
  refundPayment(intentId: string, amount?: number): Promise<{ refundId: string; status: string }>;

  // Recurring billing
  createSubscription(params: { customerId: string; priceId: string; paymentMethodId: string; billingAnchorDay: number }): Promise<{ subscriptionId: string; status: string }>;
  cancelSubscription(subscriptionId: string): Promise<{ status: string }>;
  retryInvoice(invoiceId: string): Promise<{ status: string }>;

  // Connect (landlord onboarding)
  createConnectAccount(landlordId: string, params: { email: string; country: string }): Promise<{ accountId: string; onboardingUrl: string }>;
  getAccountStatus(accountId: string): Promise<{ verified: boolean; payoutsEnabled: boolean }>;

  // Webhooks
  verifyWebhookSignature(payload: Buffer, signature: string): boolean;
}
```

### 2. Circle Bridge (`circle-bridge.ts`)

Wraps Circle's APIs for USDC minting, Stellar transfers, and fiat redemption.

```typescript
interface CircleBridge {
  // Minting (fiat → USDC)
  mintUSDC(params: { amount: number; sourceCurrency: 'usd'; idempotencyKey: string }): Promise<{ mintId: string; usdcAmount: string; status: string }>;
  getMintStatus(mintId: string): Promise<{ status: string; usdcAmount: string }>;

  // Stellar transfer
  transferUSDC(params: { fromWalletId: string; toWalletId: string; amount: string; stellarMemo?: string }): Promise<{ transferId: string; stellarTxHash: string; status: string }>;

  // Redemption (USDC → fiat)
  redeemUSDC(params: { amount: string; destinationCurrency: 'usd'; idempotencyKey: string }): Promise<{ redemptionId: string; status: string }>;

  // Payout
  payoutFiat(params: { amount: number; bankAccountId: string; idempotencyKey: string }): Promise<{ payoutId: string; status: string; estimatedArrival: Date }>;
}
```

### 3. Wallet Service (`wallet-service.ts`)

Manages custodial Stellar wallets, trustlines, and key storage.

```typescript
interface WalletService {
  createWallet(userId: string, userType: 'tenant' | 'landlord'): Promise<{ walletId: string; publicKey: string }>;
  ensureUSDCTrustline(walletId: string): Promise<{ status: string }>;
  getWallet(userId: string): Promise<{ walletId: string; publicKey: string } | null>;
  fundXLMReserve(walletId: string, amount: string): Promise<{ txHash: string }>;
  getBalance(walletId: string): Promise<{ xlm: string; usdc: string }>;
  // Private keys never leave KMS — signing happens inside KMS
  signTransaction(walletId: string, transactionXDR: string): Promise<{ signedXDR: string }>;
}
```

### 4. Payment Service (`payment-service.ts`)

Orchestrates the full payment lifecycle from initiation through settlement.

```typescript
interface PaymentService {
  initiatePayment(params: { tenantId: string; landlordId: string; propertyId: string; amount: number; paymentMethodId: string }): Promise<PaymentRecord>;
  processSettlement(paymentId: string): Promise<PaymentRecord>;
  initiateRefund(paymentId: string, reason: string): Promise<RefundRecord>;
  getPaymentStatus(paymentId: string): Promise<PaymentRecord>;
  getPaymentHistory(userId: string, role: 'tenant' | 'landlord', pagination: PaginationParams): Promise<PaginatedResult<PaymentRecord>>;
}
```

### 5. Recurring Service (`recurring-service.ts`)

Manages recurring rent payment schedules via Stripe subscriptions.

```typescript
interface RecurringService {
  createSchedule(params: { tenantId: string; landlordId: string; propertyId: string; amount: number; paymentMethodId: string; dayOfMonth: number }): Promise<RecurringSchedule>;
  cancelSchedule(scheduleId: string): Promise<{ status: string }>;
  getSchedule(scheduleId: string): Promise<RecurringSchedule>;
  getUpcomingPayments(tenantId: string): Promise<UpcomingPayment[]>;
  sendAdvanceNotice(scheduleId: string): Promise<void>;
}
```

### 6. Fee Service (`fee-service.ts`)

Calculates consolidated fees and late payment fees.

```typescript
interface FeeService {
  calculateServiceFee(amount: number, paymentMethod: string): { serviceFee: number; totalAmount: number; netToLandlord: number };
  calculateLateFee(propertyConfig: PropertyConfig, rentAmount: number, daysLate: number): { lateFeeAmount: number; appliesAfterGracePeriod: boolean };
  applyLateFee(tenantId: string, propertyId: string, amount: number): Promise<void>;
  waiveLateFee(tenantId: string, propertyId: string, waiverId: string): Promise<void>;
}
```

### 7. Onboarding Service (`onboarding-service.ts`)

Handles landlord and tenant registration, Stripe Connect setup, and invite codes.

```typescript
interface OnboardingService {
  registerLandlord(params: { email: string; name: string; bankAccount: BankAccountDetails }): Promise<{ landlordId: string; stripeConnectUrl: string }>;
  registerTenant(params: { email: string; name: string; inviteCode: string }): Promise<{ tenantId: string; propertyId: string; landlordId: string }>;
  generateInviteCode(landlordId: string, propertyId: string, rentAmount: number): Promise<{ inviteCode: string; paymentLink: string }>;
  setRentAmount(landlordId: string, tenantId: string, propertyId: string, amount: number): Promise<void>;
  updateRentAmount(landlordId: string, tenantId: string, propertyId: string, newAmount: number): Promise<{ effectiveDate: Date }>;
}
```

### 8. Compliance Service (`compliance-service.ts`)

KYC verification, sanctions screening, and AML transaction monitoring.

```typescript
interface ComplianceService {
  verifyIdentity(userId: string, documents: KYCDocuments): Promise<{ verified: boolean; failureReasons?: string[] }>;
  screenSanctions(userId: string, personalInfo: PersonalInfo): Promise<{ clear: boolean; matches?: SanctionMatch[] }>;
  monitorTransaction(paymentRecord: PaymentRecord): Promise<{ flagged: boolean; alertId?: string; reason?: string }>;
  getComplianceStatus(userId: string): Promise<{ kycVerified: boolean; sanctionsCleared: boolean; restricted: boolean }>;
}
```

### 9. Notification Service (`notification-service.ts`)

Sends email and in-app notifications. Pushes real-time updates via WebSocket.

```typescript
interface NotificationService {
  sendEmail(userId: string, template: string, data: Record<string, unknown>): Promise<void>;
  sendInApp(userId: string, message: string, type: 'info' | 'warning' | 'success'): Promise<void>;
  broadcastStatusUpdate(paymentId: string, status: PaymentStatus): Promise<void>;
}
```

### 10. Reconciliation Service (`reconciliation-service.ts`)

Links fiat and Stellar transactions for audit and dispute resolution.

```typescript
interface ReconciliationService {
  getFullTransactionChain(paymentId: string): Promise<TransactionChain>;
  reconcilePayment(paymentId: string): Promise<ReconciliationResult>;
  generateAuditReport(filters: AuditFilters): Promise<AuditReport>;
}
```

## Data Models

### PaymentRecord

The central ledger entity linking fiat and Stellar transactions.

```typescript
interface PaymentRecord {
  id: string;                          // UUID
  tenantId: string;
  landlordId: string;
  propertyId: string;
  amount: number;                      // Rent amount in USD cents
  serviceFee: number;                  // Consolidated fee in USD cents
  totalCharged: number;                // amount + serviceFee
  netToLandlord: number;              // Amount landlord receives in USD cents
  status: PaymentStatus;
  stripePaymentIntentId: string | null;
  circleMintId: string | null;
  stellarTxHash: string | null;
  circleRedemptionId: string | null;
  circlePayoutId: string | null;
  fiatToUsdcRate: number | null;       // Exchange rate at mint time
  usdcToFiatRate: number | null;       // Exchange rate at redemption time
  refundId: string | null;
  failureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  settledAt: Date | null;
  paidOutAt: Date | null;
}

type PaymentStatus = 'initiated' | 'processing' | 'settled' | 'paid_out' | 'failed' | 'refunding' | 'refunded';
```

### User Models

```typescript
interface Landlord {
  id: string;
  email: string;
  name: string;
  stripeConnectAccountId: string | null;
  stellarWalletId: string | null;
  bankAccountId: string | null;
  kycVerified: boolean;
  sanctionsCleared: boolean;
  payoutsEnabled: boolean;
  createdAt: Date;
}

interface Tenant {
  id: string;
  email: string;
  name: string;
  dateOfBirth: Date;
  address: string;
  stellarWalletId: string | null;
  kycVerified: boolean;
  sanctionsCleared: boolean;
  createdAt: Date;
}
```

### Property and Lease

```typescript
interface Property {
  id: string;
  landlordId: string;
  address: string;
  inviteCode: string;
  gracePeriodDays: number;             // Default: 5
  lateFeeType: 'fixed' | 'percentage';
  lateFeeValue: number;               // USD cents (fixed) or basis points (percentage)
  createdAt: Date;
}

interface Lease {
  id: string;
  propertyId: string;
  tenantId: string;
  landlordId: string;
  rentAmount: number;                  // USD cents
  dueDay: number;                      // Day of month (1-28)
  recurringScheduleId: string | null;
  status: 'active' | 'cancelled';
  createdAt: Date;
  updatedAt: Date;
}
```

### Recurring Schedule

```typescript
interface RecurringSchedule {
  id: string;
  leaseId: string;
  tenantId: string;
  stripeSubscriptionId: string;
  stripePriceId: string;
  amount: number;                      // USD cents
  dayOfMonth: number;
  status: 'active' | 'paused' | 'cancelled';
  nextChargeDate: Date;
  createdAt: Date;
}
```

### Late Fee Record

```typescript
interface LateFeeRecord {
  id: string;
  tenantId: string;
  propertyId: string;
  leaseId: string;
  amount: number;                      // USD cents
  daysLate: number;
  status: 'applied' | 'waived' | 'paid';
  waivedBy: string | null;            // landlordId if waived
  waivedAt: Date | null;
  appliedAt: Date;
  paidAt: Date | null;
}
```

### Compliance Records

```typescript
interface KYCRecord {
  id: string;
  userId: string;
  userType: 'tenant' | 'landlord';
  documentType: string;
  verificationStatus: 'pending' | 'verified' | 'failed';
  failureReasons: string[];
  verifiedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}

interface AMLAlert {
  id: string;
  paymentId: string;
  userId: string;
  alertType: string;
  reason: string;
  status: 'pending_review' | 'cleared' | 'escalated';
  reviewedBy: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
}
```

### Audit / Reconciliation

```typescript
interface TransactionChain {
  paymentId: string;
  fiatIngress: { stripePaymentIntentId: string; amount: number; timestamp: Date };
  usdcMint: { circleMintId: string; usdcAmount: string; rate: number; timestamp: Date };
  stellarTransfer: { txHash: string; fromWallet: string; toWallet: string; amount: string; timestamp: Date };
  usdcRedemption: { circleRedemptionId: string; fiatAmount: number; rate: number; timestamp: Date };
  fiatEgress: { circlePayoutId: string; amount: number; bankAccountId: string; timestamp: Date };
}
```

### Database Schema Notes

- All monetary values stored as integers in USD cents to avoid floating-point issues.
- `PaymentRecord` is the single source of truth — all external IDs (Stripe, Circle, Stellar) are stored here.
- Indexes on `tenantId`, `landlordId`, `propertyId`, `status`, and `createdAt` for query performance.
- `KYCRecord` and `AMLAlert` tables have a 7-year retention policy enforced via database-level TTL or scheduled cleanup jobs.
- Soft deletes on user records to maintain referential integrity with payment history.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: No crypto terminology leakage

*For any* user-facing API response (tenant or landlord), the serialized JSON output shall not contain any of the following terms: "cryptocurrency", "blockchain", "Stellar", "USDC", "Circle", "wallet address", "private key", "XLM", "trustline", "gas fee", "minting", or "on-chain".

**Validates: Requirements 1.5, 3.3, 4.5, 5.2, 7.3**

### Property 2: USD-only currency display

*For any* monetary amount returned by the Payment_System to a tenant or landlord, the currency field shall always be "USD" and the formatted display string shall use the dollar sign ($) prefix.

**Validates: Requirements 1.3**

### Property 3: Payment record completeness

*For any* payment that reaches "paid_out" status, the PaymentRecord shall have non-null values for: id, stripePaymentIntentId, circleMintId, stellarTxHash, circleRedemptionId, circlePayoutId, fiatToUsdcRate, usdcToFiatRate, settledAt, and paidOutAt.

**Validates: Requirements 1.4, 8.1, 8.2**

### Property 4: USDC mint amount equals fiat amount

*For any* confirmed Stripe payment of amount N (in USD cents), the Circle_Bridge mint call shall request exactly N cents worth of USDC, preserving the 1:1 USDC-to-USD peg.

**Validates: Requirements 2.1**

### Property 5: Pipeline stage sequencing

*For any* payment processed through the system, the settlement pipeline shall execute stages in strict order: Stripe confirmation → USDC mint → Stellar transfer → USDC redemption → fiat payout. No stage shall execute before its predecessor completes successfully.

**Validates: Requirements 2.2, 3.1, 3.2**

### Property 6: Retry with exponential backoff

*For any* failed Stellar network transaction, the retry mechanism shall attempt at most 3 retries, and the delay between retry N and retry N+1 shall be strictly greater than the delay between retry N-1 and retry N.

**Validates: Requirements 2.4**

### Property 7: Valid payment status transitions

*For any* PaymentRecord, status transitions shall only follow valid paths in the state machine: initiated → processing → settled → paid_out, with failure branches initiated → failed, processing → failed → refunding → refunded, and settled → failed → refunding → refunded. No other transitions are permitted.

**Validates: Requirements 5.1**

### Property 8: Notification on every status change

*For any* PaymentRecord status transition, the Notification_Service shall emit exactly one notification to the relevant user (tenant for payment-side events, landlord for payout-side events) containing the new status in fiat-friendly language.

**Validates: Requirements 5.3**

### Property 9: Payment history contains required fields by role

*For any* payment history entry, if the requesting user is a tenant, the entry shall contain date, amount (in USD), and status. If the requesting user is a landlord, the entry shall additionally contain a tenant reference.

**Validates: Requirements 5.4, 5.5**

### Property 10: Recurring schedule stores correct configuration

*For any* valid recurring schedule creation request with a day of month D (1–28) and payment method M, the resulting RecurringSchedule record shall have dayOfMonth equal to D and be linked to payment method M.

**Validates: Requirements 6.1**

### Property 11: Recurring payments use the same pipeline as one-time payments

*For any* payment triggered by a RecurringSchedule, the resulting PaymentRecord shall have the same structure and pass through the same status lifecycle (initiated → processing → settled → paid_out) as a one-time payment.

**Validates: Requirements 6.2**

### Property 12: Advance notice timing

*For any* RecurringSchedule with nextChargeDate T, the advance notification shall be sent at time T' where T' ≤ T - 3 days.

**Validates: Requirements 6.3**

### Property 13: Cancellation stops future charges

*For any* cancelled RecurringSchedule, no new PaymentRecords shall be created with that schedule's ID after the cancellation timestamp.

**Validates: Requirements 6.4**

### Property 14: Recurring payment retry logic

*For any* failed recurring payment charge, the system shall retry at most 2 times, and the tenant shall receive a notification for each failed attempt (up to 3 notifications total: initial failure + 2 retries).

**Validates: Requirements 6.5**

### Property 15: Fee calculation invariant

*For any* payment amount A, the Fee_Service shall produce a single serviceFee S such that totalCharged = A + S, netToLandlord = A - platformFee (where platformFee ≤ S), and the tenant-facing response contains exactly one fee line item labeled as a "service fee" with no component breakdown.

**Validates: Requirements 7.1, 7.2, 7.4**

### Property 16: Transaction chain completeness

*For any* completed payment (status = paid_out), the Reconciliation_Service shall return a TransactionChain with all five stages populated: fiatIngress, usdcMint, stellarTransfer, usdcRedemption, and fiatEgress, each with non-null identifiers and timestamps.

**Validates: Requirements 8.3**

### Property 17: Pre-settlement failure triggers refund

*For any* payment that fails after fiat collection (status = processing) but before Stellar settlement, the system shall transition the payment to "refunding" status and initiate a Stripe refund for the full totalCharged amount to the tenant's original payment method.

**Validates: Requirements 9.1**

### Property 18: Post-settlement failure triggers USDC reversal and refund

*For any* payment that fails after Stellar settlement (status = settled) but before landlord payout, the system shall reverse the USDC transfer on Stellar, redeem the reversed USDC to fiat, and initiate a refund to the tenant.

**Validates: Requirements 9.2**

### Property 19: Wallet creation on user lifecycle events

*For any* landlord registration, a custodial Stellar wallet with a USDC trustline shall be created and associated with the landlord. *For any* tenant's first payment, a custodial Stellar wallet with a USDC trustline shall be created and associated with the tenant. Subsequent payments by the same tenant shall not create additional wallets.

**Validates: Requirements 4.1, 4.2**

### Property 20: XLM reserve sufficiency

*For any* custodial Stellar wallet managed by the Wallet_Service, the XLM balance shall be ≥ (base_reserve + trustline_count × trustline_reserve) as defined by the current Stellar network parameters.

**Validates: Requirements 4.4**

### Property 21: Invite code uniqueness

*For any* two distinct properties created by any landlords, their generated invite codes shall be different.

**Validates: Requirements 10.3**

### Property 22: Tenant-property association via invite code

*For any* tenant registration using a valid invite code C that maps to property P owned by landlord L, the resulting Lease record shall have propertyId = P and landlordId = L.

**Validates: Requirements 10.4**

### Property 23: KYC gates payouts

*For any* landlord, the payoutsEnabled flag shall be false whenever kycVerified is false. No payout shall be initiated for a landlord where payoutsEnabled is false.

**Validates: Requirements 10.5, 12.1**

### Property 24: Rent amount update effective next cycle

*For any* rent amount update from oldAmount to newAmount, all PaymentRecords created before the next billing cycle date shall use oldAmount, and all PaymentRecords created on or after the next billing cycle date shall use newAmount.

**Validates: Requirements 10.7**

### Property 25: Late fee calculation

*For any* property with grace period G days and late fee config (type T, value V), and *for any* payment received D days after the due date where D > G, the applied late fee shall equal V (if T = fixed) or rentAmount × V / 10000 (if T = percentage, where V is in basis points).

**Validates: Requirements 11.3**

### Property 26: Late fee waiver round trip

*For any* applied late fee of amount F on a tenant's outstanding balance B, waiving that late fee shall result in the tenant's outstanding balance becoming B - F, and a LateFeeRecord with status = "waived" and a non-null waivedBy field shall exist.

**Validates: Requirements 11.6**

### Property 27: KYC failure restricts account

*For any* user (tenant or landlord) whose KYC verification status is "failed", the system shall reject any attempt to initiate or receive a payment, returning a restriction error.

**Validates: Requirements 12.4**

### Property 28: AML detection and transaction hold

*For any* transaction where the payment amount exceeds the configured AML threshold, or where the transaction frequency for the user exceeds the configured rate limit, the system shall set the payment status to "held", create an AMLAlert record with status "pending_review", and prevent further pipeline progression until the alert is resolved.

**Validates: Requirements 12.5, 12.6**

### Property 29: Sanctions screening on registration

*For any* user registration (tenant or landlord), the Compliance_Service shall perform a sanctions and PEP screening before the registration is marked complete. If the screening returns matches, the account shall be restricted.

**Validates: Requirements 12.3**

### Property 30: Registration required fields validation

*For any* landlord registration attempt missing identity verification info or bank account details, the system shall reject the registration. *For any* tenant registration attempt missing full legal name, date of birth, or address, the system shall reject the registration.

**Validates: Requirements 10.1, 12.2**

### Property 31: Tenant view displays lease terms

*For any* active lease, the tenant-facing view shall include the current rent amount, due date, grace period end date, and any outstanding late fees.

**Validates: Requirements 11.5, 13.7**

## Error Handling

### Error Categories

| Category | Examples | Response Strategy |
|----------|----------|-------------------|
| **Stripe Failures** | Card declined, ACH failure, webhook timeout | Return user-friendly error, suggest retry or alternate method |
| **Circle API Failures** | Mint timeout, transfer rejection, redemption failure | Queue for retry via BullMQ, exponential backoff |
| **Stellar Network Failures** | Transaction timeout, insufficient XLM, network congestion | Retry up to 3 times with exponential backoff (2s, 4s, 8s) |
| **Bank Transfer Failures** | Invalid account, bank rejection, payout timeout | Retry once, notify landlord, escalate to operator |
| **KYC/AML Failures** | Verification rejected, sanctions match, AML flag | Restrict account, notify user with remediation steps |
| **Validation Errors** | Missing fields, invalid amounts, expired invite codes | Return 400 with specific field-level error messages |
| **Refund Failures** | Stripe refund rejected, partial refund | Escalate to operator, notify tenant of delay |

### Pipeline Failure Handling

The payment pipeline has well-defined failure points with specific recovery actions:

```
Stage 1: Stripe collection fails
  → No money moved. Return error to tenant. No refund needed.

Stage 2: USDC minting fails (fiat collected, no USDC yet)
  → Initiate Stripe refund to tenant's original payment method.
  → Mark PaymentRecord as "failed" → "refunding" → "refunded".

Stage 3: Stellar transfer fails (USDC minted, not transferred)
  → Retry up to 3 times with exponential backoff.
  → If all retries fail: redeem USDC back to fiat, refund tenant via Stripe.

Stage 4: USDC redemption fails (USDC in landlord wallet, not redeemed)
  → Retry redemption. USDC is safe in custodial wallet.
  → Notify operator if retries exhausted.

Stage 5: Bank payout fails (fiat redeemed, not deposited)
  → Retry payout. Notify landlord of delay.
  → Escalate to operator if retries exhausted.
```

### Idempotency

All external API calls (Stripe, Circle) use idempotency keys derived from the PaymentRecord ID + stage name. This ensures retries don't create duplicate charges, mints, or payouts.

### Dead Letter Queue

Failed jobs that exhaust all retries are moved to a dead letter queue in BullMQ. The system operator receives an alert for each dead letter entry. A reconciliation job runs daily to identify stuck payments.

### Circuit Breaker

The Circle_Bridge and Wallet_Service implement circuit breaker patterns. If Circle or Stellar APIs return errors for >50% of requests in a 5-minute window, the circuit opens and new payments are queued rather than attempted, preventing cascade failures.

## Testing Strategy

### Dual Testing Approach

This system requires both unit tests and property-based tests for comprehensive coverage:

- **Unit tests** verify specific examples, edge cases, integration points, and error conditions
- **Property-based tests** verify universal properties across randomly generated inputs

Both are complementary — unit tests catch concrete bugs at integration boundaries, property tests verify general correctness across the input space.

### Property-Based Testing Configuration

- **Library**: [fast-check](https://github.com/dubzzz/fast-check) for TypeScript
- **Minimum iterations**: 100 per property test
- **Each property test must reference its design document property** using the tag format:
  `// Feature: crypto-landlord-payments, Property {number}: {property_text}`
- **Each correctness property shall be implemented by a single property-based test**

### Unit Test Focus Areas

- Stripe webhook signature verification and payload parsing
- Circle API response handling (success, error, timeout)
- Payment status state machine transition validation (specific transitions)
- Fee calculation with known input/output pairs
- Late fee calculation with specific grace period and config combinations
- Invite code generation and lookup
- KYC/AML threshold edge cases
- Refund flow at each pipeline failure point
- API endpoint request validation (missing fields, invalid types)
- Database query correctness for payment history and reconciliation

### Property Test Focus Areas

Each of the 31 correctness properties defined above shall have a corresponding fast-check property test. Key generator strategies:

- **Payment amounts**: `fc.integer({ min: 1, max: 100_000_00 })` (1 cent to $100,000)
- **User IDs**: `fc.uuid()`
- **Payment statuses**: `fc.constantFrom('initiated', 'processing', 'settled', 'paid_out', 'failed', 'refunding', 'refunded')`
- **Grace periods**: `fc.integer({ min: 0, max: 30 })`
- **Late fee configs**: `fc.record({ type: fc.constantFrom('fixed', 'percentage'), value: fc.integer({ min: 0, max: 50_00 }) })`
- **Day of month**: `fc.integer({ min: 1, max: 28 })`
- **Crypto terms**: `fc.constantFrom('cryptocurrency', 'blockchain', 'Stellar', 'USDC', 'Circle', 'XLM', 'trustline', 'gas fee', 'minting', 'on-chain')`

### Test Organization

```
tests/
├── unit/
│   ├── stripe-gateway.test.ts
│   ├── circle-bridge.test.ts
│   ├── wallet-service.test.ts
│   ├── payment-service.test.ts
│   ├── recurring-service.test.ts
│   ├── fee-service.test.ts
│   ├── onboarding-service.test.ts
│   ├── compliance-service.test.ts
│   └── reconciliation-service.test.ts
├── property/
│   ├── no-crypto-leakage.property.ts          // Property 1
│   ├── usd-only-display.property.ts           // Property 2
│   ├── payment-record-completeness.property.ts // Property 3
│   ├── usdc-mint-amount.property.ts           // Property 4
│   ├── pipeline-sequencing.property.ts        // Property 5
│   ├── retry-backoff.property.ts              // Property 6
│   ├── status-transitions.property.ts         // Property 7
│   ├── notification-on-change.property.ts     // Property 8
│   ├── history-required-fields.property.ts    // Property 9
│   ├── recurring-config.property.ts           // Property 10
│   ├── recurring-pipeline.property.ts         // Property 11
│   ├── advance-notice.property.ts             // Property 12
│   ├── cancellation-stops-charges.property.ts // Property 13
│   ├── recurring-retry.property.ts            // Property 14
│   ├── fee-calculation.property.ts            // Property 15
│   ├── transaction-chain.property.ts          // Property 16
│   ├── pre-settlement-refund.property.ts      // Property 17
│   ├── post-settlement-refund.property.ts     // Property 18
│   ├── wallet-creation.property.ts            // Property 19
│   ├── xlm-reserve.property.ts               // Property 20
│   ├── invite-code-uniqueness.property.ts     // Property 21
│   ├── tenant-property-association.property.ts // Property 22
│   ├── kyc-gates-payouts.property.ts          // Property 23
│   ├── rent-update-next-cycle.property.ts     // Property 24
│   ├── late-fee-calculation.property.ts       // Property 25
│   ├── late-fee-waiver.property.ts            // Property 26
│   ├── kyc-failure-restricts.property.ts      // Property 27
│   ├── aml-detection-hold.property.ts         // Property 28
│   ├── sanctions-screening.property.ts        // Property 29
│   ├── registration-validation.property.ts    // Property 30
│   └── tenant-view-lease-terms.property.ts    // Property 31
└── integration/
    ├── stripe-webhook.integration.ts
    ├── payment-pipeline.integration.ts
    └── recurring-billing.integration.ts
```

### Integration Test Strategy

Integration tests use Stripe test mode and Circle sandbox APIs to verify end-to-end flows:

- Full payment pipeline: initiate → Stripe charge → USDC mint → Stellar transfer → USDC redeem → bank payout
- Recurring billing: schedule creation → advance notice → charge → pipeline → cancellation
- Refund flows: failure at each pipeline stage → correct refund behavior
- Onboarding: landlord registration → Stripe Connect → invite code → tenant registration
