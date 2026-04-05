import type {
  PaymentStatus,
  LeaseStatus,
  RecurringScheduleStatus,
  LateFeeStatus,
  LateFeeType,
  KYCVerificationStatus,
  AMLAlertStatus,
  UserType,
} from './enums';

// --- Core Payment ---

export interface PaymentRecord {
  id: string;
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
  fiatToUsdcRate: number | null;
  usdcToFiatRate: number | null;
  refundId: string | null;
  failureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  settledAt: Date | null;
  paidOutAt: Date | null;
}

// --- User Models ---

export interface Landlord {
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

export interface Tenant {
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

// --- Property and Lease ---

export interface Property {
  id: string;
  landlordId: string;
  address: string;
  inviteCode: string;
  gracePeriodDays: number;             // Default: 5
  lateFeeType: LateFeeType;
  lateFeeValue: number;               // USD cents (fixed) or basis points (percentage)
  createdAt: Date;
}

export interface Lease {
  id: string;
  propertyId: string;
  tenantId: string;
  landlordId: string;
  rentAmount: number;                  // USD cents
  dueDay: number;                      // Day of month (1-28)
  recurringScheduleId: string | null;
  status: LeaseStatus;
  createdAt: Date;
  updatedAt: Date;
}

// --- Recurring Schedule ---

export interface RecurringSchedule {
  id: string;
  leaseId: string;
  tenantId: string;
  stripeSubscriptionId: string;
  stripePriceId: string;
  amount: number;                      // USD cents
  dayOfMonth: number;
  status: RecurringScheduleStatus;
  nextChargeDate: Date;
  createdAt: Date;
}

// --- Late Fee ---

export interface LateFeeRecord {
  id: string;
  tenantId: string;
  propertyId: string;
  leaseId: string;
  amount: number;                      // USD cents
  daysLate: number;
  status: LateFeeStatus;
  waivedBy: string | null;            // landlordId if waived
  waivedAt: Date | null;
  appliedAt: Date;
  paidAt: Date | null;
}

// --- Compliance ---

export interface KYCRecord {
  id: string;
  userId: string;
  userType: UserType;
  documentType: string;
  verificationStatus: KYCVerificationStatus;
  failureReasons: string[];
  verifiedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}

export interface AMLAlert {
  id: string;
  paymentId: string;
  userId: string;
  alertType: string;
  reason: string;
  status: AMLAlertStatus;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
}

// --- Audit / Reconciliation ---

export interface TransactionChain {
  paymentId: string;
  fiatIngress: {
    stripePaymentIntentId: string;
    amount: number;
    timestamp: Date;
  };
  usdcMint: {
    circleMintId: string;
    usdcAmount: string;
    rate: number;
    timestamp: Date;
  };
  stellarTransfer: {
    txHash: string;
    fromWallet: string;
    toWallet: string;
    amount: string;
    timestamp: Date;
  };
  usdcRedemption: {
    circleRedemptionId: string;
    fiatAmount: number;
    rate: number;
    timestamp: Date;
  };
  fiatEgress: {
    circlePayoutId: string;
    amount: number;
    bankAccountId: string;
    timestamp: Date;
  };
}
