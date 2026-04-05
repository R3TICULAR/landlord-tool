import type { Pool } from 'pg';
import type { TransactionChain, ReconciliationResult, AuditFilters, AuditReport } from '@crypto-landlord/shared';
export declare class ReconciliationService {
    private readonly pool;
    constructor(pool: Pool);
    /**
     * Assemble the complete transaction chain for a payment by linking
     * fiatIngress, usdcMint, stellarTransfer, usdcRedemption, and fiatEgress
     * from the PaymentRecord's stored external IDs.
     */
    getFullTransactionChain(paymentId: string): Promise<TransactionChain>;
    /**
     * Verify all 5 pipeline stages have non-null IDs and that amounts
     * are consistent across the chain.
     */
    reconcilePayment(paymentId: string): Promise<ReconciliationResult>;
    /**
     * Query and aggregate payment data by the provided audit filters.
     */
    generateAuditReport(filters: AuditFilters): Promise<AuditReport>;
}
