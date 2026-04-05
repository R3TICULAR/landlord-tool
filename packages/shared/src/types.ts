import type { LateFeeType } from './enums';

// --- Pagination ---

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// --- Property Configuration ---

export interface PropertyConfig {
  gracePeriodDays: number;
  lateFeeType: LateFeeType;
  lateFeeValue: number;               // USD cents (fixed) or basis points (percentage)
}

// --- Onboarding ---

export interface BankAccountDetails {
  accountHolderName: string;
  routingNumber: string;
  accountNumber: string;
  accountType: 'checking' | 'savings';
}

export interface KYCDocuments {
  governmentIdType: string;
  governmentIdNumber: string;
  proofOfAddress: string;
}

export interface PersonalInfo {
  fullName: string;
  dateOfBirth: string;
  address: string;
  country: string;
}

// --- Compliance ---

export interface SanctionMatch {
  listName: string;
  matchedName: string;
  matchScore: number;
}

// --- Audit ---

export interface AuditFilters {
  startDate?: Date;
  endDate?: Date;
  landlordId?: string;
  tenantId?: string;
  propertyId?: string;
  status?: string;
}

export interface AuditReport {
  filters: AuditFilters;
  totalPayments: number;
  totalAmount: number;                 // USD cents
  records: Array<{
    paymentId: string;
    tenantId: string;
    landlordId: string;
    amount: number;
    status: string;
    createdAt: Date;
  }>;
  generatedAt: Date;
}

// --- Reconciliation ---

export interface ReconciliationResult {
  paymentId: string;
  matched: boolean;
  discrepancies: string[];
  verifiedAt: Date;
}
