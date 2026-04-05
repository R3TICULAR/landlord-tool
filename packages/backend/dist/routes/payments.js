"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPaymentRoutes = createPaymentRoutes;
const express_1 = require("express");
/**
 * Payment routes: initiate, status, history, refunds, reconciliation.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 1.1, 1.5, 5.2, 5.4, 5.5
 */
function createPaymentRoutes(services) {
    const router = (0, express_1.Router)();
    const { paymentService, reconciliationService } = services;
    /**
     * POST /payments — Initiate a one-time rent payment.
     * Requirements: 1.1, 1.2
     */
    router.post('/payments', async (req, res) => {
        try {
            const { tenantId, landlordId, propertyId, amount, paymentMethodId } = req.body;
            if (!tenantId || !landlordId || !propertyId || !amount || !paymentMethodId) {
                res.status(400).json({ error: 'Missing required fields: tenantId, landlordId, propertyId, amount, paymentMethodId' });
                return;
            }
            const record = await paymentService.initiatePayment({
                tenantId,
                landlordId,
                propertyId,
                amount,
                paymentMethodId,
            });
            res.status(201).json(sanitizePaymentRecord(record));
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Payment initiation failed';
            res.status(500).json({ error: message });
        }
    });
    /**
     * GET /payments/:id — Get payment status with fiat-friendly label.
     * Requirements: 5.2, 5.4
     */
    router.get('/payments/:id', async (req, res) => {
        try {
            const result = await paymentService.getPaymentStatus(req.params.id);
            res.json(sanitizePaymentRecord(result));
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Payment not found';
            res.status(404).json({ error: message });
        }
    });
    /**
     * GET /payments — Get paginated payment history (role-aware).
     * Requirements: 5.4, 5.5
     */
    router.get('/payments', async (req, res) => {
        try {
            const userId = req.query.userId;
            const role = req.query.role ?? 'tenant';
            const page = parseInt(req.query.page, 10) || 1;
            const pageSize = parseInt(req.query.pageSize, 10) || 20;
            if (!userId) {
                res.status(400).json({ error: 'Missing required query parameter: userId' });
                return;
            }
            const result = await paymentService.getPaymentHistory(userId, role, { page, pageSize });
            res.json(result);
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to retrieve payment history';
            res.status(500).json({ error: message });
        }
    });
    /**
     * POST /refunds — Initiate a refund for a payment.
     * Requirements: 9.1, 9.4
     */
    router.post('/refunds', async (req, res) => {
        try {
            const { paymentId, reason } = req.body;
            if (!paymentId || !reason) {
                res.status(400).json({ error: 'Missing required fields: paymentId, reason' });
                return;
            }
            const refund = await paymentService.initiateRefund(paymentId, reason);
            res.status(201).json({
                paymentId: refund.paymentId,
                refundId: refund.refundId,
                amount: refund.amount,
                currency: 'USD',
                status: refund.status,
                reason: refund.reason,
                createdAt: refund.createdAt,
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Refund initiation failed';
            res.status(500).json({ error: message });
        }
    });
    /**
     * GET /reconciliation/:paymentId — Get full transaction chain.
     * Requirements: 8.1, 8.3
     */
    router.get('/reconciliation/:paymentId', async (req, res) => {
        try {
            const chain = await reconciliationService.getFullTransactionChain(req.params.paymentId);
            res.json(sanitizeTransactionChain(chain));
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Reconciliation data not found';
            res.status(404).json({ error: message });
        }
    });
    return router;
}
/**
 * Strip internal crypto-related fields from a payment record before
 * sending to the client. All responses use fiat-friendly language.
 *
 * Requirements: 1.5, 3.3, 5.2
 */
function sanitizePaymentRecord(record) {
    const { circleMintId: _1, stellarTxHash: _2, circleRedemptionId: _3, circlePayoutId: _4, fiatToUsdcRate: _5, usdcToFiatRate: _6, ...safe } = record;
    return { ...safe, currency: 'USD' };
}
/**
 * Sanitize transaction chain for API responses — replace crypto
 * terminology with fiat-friendly equivalents.
 *
 * Requirements: 1.5, 3.3
 */
function sanitizeTransactionChain(chain) {
    return {
        paymentId: chain.paymentId,
        stages: {
            collection: chain.fiatIngress,
            processing: chain.usdcMint,
            settlement: chain.stellarTransfer,
            conversion: chain.usdcRedemption,
            payout: chain.fiatEgress,
        },
    };
}
//# sourceMappingURL=payments.js.map