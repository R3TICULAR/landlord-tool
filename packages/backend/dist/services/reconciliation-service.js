"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReconciliationService = void 0;
class ReconciliationService {
    pool;
    constructor(pool) {
        this.pool = pool;
    }
    /**
     * Assemble the complete transaction chain for a payment by linking
     * fiatIngress, usdcMint, stellarTransfer, usdcRedemption, and fiatEgress
     * from the PaymentRecord's stored external IDs.
     */
    async getFullTransactionChain(paymentId) {
        const result = await this.pool.query(`SELECT pr.*,
              t.stellar_wallet_id AS tenant_wallet,
              l.stellar_wallet_id AS landlord_wallet,
              l.bank_account_id
       FROM payment_records pr
       JOIN tenants t ON t.id = pr.tenant_id
       JOIN landlords l ON l.id = pr.landlord_id
       WHERE pr.id = $1`, [paymentId]);
        if (result.rows.length === 0) {
            throw new Error(`Payment record ${paymentId} not found`);
        }
        const row = result.rows[0];
        return {
            paymentId,
            fiatIngress: {
                stripePaymentIntentId: row.stripe_payment_intent_id,
                amount: row.total_charged,
                timestamp: row.created_at,
            },
            usdcMint: {
                circleMintId: row.circle_mint_id,
                usdcAmount: row.amount != null ? String(row.amount) : '',
                rate: row.fiat_to_usdc_rate != null ? Number(row.fiat_to_usdc_rate) : 0,
                timestamp: row.updated_at,
            },
            stellarTransfer: {
                txHash: row.stellar_tx_hash,
                fromWallet: row.tenant_wallet ?? '',
                toWallet: row.landlord_wallet ?? '',
                amount: row.amount != null ? String(row.amount) : '',
                timestamp: row.settled_at ?? row.updated_at,
            },
            usdcRedemption: {
                circleRedemptionId: row.circle_redemption_id,
                fiatAmount: row.net_to_landlord,
                rate: row.usdc_to_fiat_rate != null ? Number(row.usdc_to_fiat_rate) : 0,
                timestamp: row.settled_at ?? row.updated_at,
            },
            fiatEgress: {
                circlePayoutId: row.circle_payout_id,
                amount: row.net_to_landlord,
                bankAccountId: row.bank_account_id ?? '',
                timestamp: row.paid_out_at ?? row.updated_at,
            },
        };
    }
    /**
     * Verify all 5 pipeline stages have non-null IDs and that amounts
     * are consistent across the chain.
     */
    async reconcilePayment(paymentId) {
        const chain = await this.getFullTransactionChain(paymentId);
        const discrepancies = [];
        // Check all 5 stages have non-null identifiers
        if (!chain.fiatIngress.stripePaymentIntentId) {
            discrepancies.push('Missing stripePaymentIntentId in fiatIngress');
        }
        if (!chain.usdcMint.circleMintId) {
            discrepancies.push('Missing circleMintId in usdcMint');
        }
        if (!chain.stellarTransfer.txHash) {
            discrepancies.push('Missing txHash in stellarTransfer');
        }
        if (!chain.usdcRedemption.circleRedemptionId) {
            discrepancies.push('Missing circleRedemptionId in usdcRedemption');
        }
        if (!chain.fiatEgress.circlePayoutId) {
            discrepancies.push('Missing circlePayoutId in fiatEgress');
        }
        // Verify amount consistency: mint amount should match transfer amount
        if (chain.usdcMint.usdcAmount !== chain.stellarTransfer.amount) {
            discrepancies.push(`USDC mint amount (${chain.usdcMint.usdcAmount}) does not match Stellar transfer amount (${chain.stellarTransfer.amount})`);
        }
        // Verify fiat egress amount matches redemption fiat amount
        if (chain.fiatEgress.amount !== chain.usdcRedemption.fiatAmount) {
            discrepancies.push(`Fiat egress amount (${chain.fiatEgress.amount}) does not match redemption fiat amount (${chain.usdcRedemption.fiatAmount})`);
        }
        return {
            paymentId,
            matched: discrepancies.length === 0,
            discrepancies,
            verifiedAt: new Date(),
        };
    }
    /**
     * Query and aggregate payment data by the provided audit filters.
     */
    async generateAuditReport(filters) {
        const conditions = [];
        const params = [];
        let paramIndex = 1;
        if (filters.startDate) {
            conditions.push(`created_at >= $${paramIndex++}`);
            params.push(filters.startDate);
        }
        if (filters.endDate) {
            conditions.push(`created_at <= $${paramIndex++}`);
            params.push(filters.endDate);
        }
        if (filters.landlordId) {
            conditions.push(`landlord_id = $${paramIndex++}`);
            params.push(filters.landlordId);
        }
        if (filters.tenantId) {
            conditions.push(`tenant_id = $${paramIndex++}`);
            params.push(filters.tenantId);
        }
        if (filters.propertyId) {
            conditions.push(`property_id = $${paramIndex++}`);
            params.push(filters.propertyId);
        }
        if (filters.status) {
            conditions.push(`status = $${paramIndex++}`);
            params.push(filters.status);
        }
        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const countResult = await this.pool.query(`SELECT COUNT(*)::int AS total, COALESCE(SUM(amount), 0)::int AS total_amount
       FROM payment_records ${whereClause}`, params);
        const recordsResult = await this.pool.query(`SELECT id, tenant_id, landlord_id, amount, status, created_at
       FROM payment_records ${whereClause}
       ORDER BY created_at DESC`, params);
        const { total, total_amount } = countResult.rows[0];
        return {
            filters,
            totalPayments: total,
            totalAmount: total_amount,
            records: recordsResult.rows.map((row) => ({
                paymentId: row.id,
                tenantId: row.tenant_id,
                landlordId: row.landlord_id,
                amount: row.amount,
                status: row.status,
                createdAt: row.created_at,
            })),
            generatedAt: new Date(),
        };
    }
}
exports.ReconciliationService = ReconciliationService;
//# sourceMappingURL=reconciliation-service.js.map