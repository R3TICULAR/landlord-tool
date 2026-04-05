import type { LateFeeType } from './enums';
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
export interface PropertyConfig {
    gracePeriodDays: number;
    lateFeeType: LateFeeType;
    lateFeeValue: number;
}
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
export interface SanctionMatch {
    listName: string;
    matchedName: string;
    matchScore: number;
}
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
    totalAmount: number;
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
export interface ReconciliationResult {
    paymentId: string;
    matched: boolean;
    discrepancies: string[];
    verifiedAt: Date;
}
//# sourceMappingURL=types.d.ts.map