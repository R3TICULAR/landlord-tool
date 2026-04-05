"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createWebhookRoutes = createWebhookRoutes;
const express_1 = require("express");
/**
 * Stripe webhook handler.
 * Verifies signatures and routes events to the appropriate service.
 *
 * Requirements: 1.2, 2.1, 6.2
 */
function createWebhookRoutes(services) {
    const router = (0, express_1.Router)();
    const { stripeGateway, paymentService, recurringService } = services;
    /**
     * POST /webhooks/stripe — Handle Stripe webhook events.
     *
     * Expects raw body (Buffer) for signature verification.
     * The Express app must mount this route with `express.raw()` middleware
     * for the /webhooks/stripe path.
     *
     * Handled events:
     * - payment_intent.succeeded → process settlement pipeline
     * - payment_intent.payment_failed → handle payment failure
     * - invoice.payment_succeeded → handle recurring charge success
     * - invoice.payment_failed → handle recurring charge failure
     *
     * Requirements: 1.2, 2.1, 6.2
     */
    router.post('/webhooks/stripe', async (req, res) => {
        const signature = req.headers['stripe-signature'];
        if (!signature) {
            res.status(400).json({ error: 'Missing stripe-signature header' });
            return;
        }
        // Verify webhook signature (Req 1.2)
        const rawBody = req.body;
        const valid = stripeGateway.verifyWebhookSignature(rawBody, signature);
        if (!valid) {
            res.status(401).json({ error: 'Invalid webhook signature' });
            return;
        }
        let event;
        try {
            event = JSON.parse(rawBody.toString());
        }
        catch {
            res.status(400).json({ error: 'Invalid JSON payload' });
            return;
        }
        try {
            const obj = event.data.object;
            const metadata = (obj.metadata ?? {});
            switch (event.type) {
                case 'payment_intent.succeeded': {
                    const paymentId = metadata.paymentId;
                    if (paymentId) {
                        await paymentService.processSettlement(paymentId);
                    }
                    break;
                }
                case 'payment_intent.payment_failed': {
                    const paymentId = metadata.paymentId;
                    if (paymentId) {
                        const lastError = obj.last_payment_error;
                        const reason = lastError?.message ?? 'Payment failed';
                        await paymentService.initiateRefund(paymentId, reason);
                    }
                    break;
                }
                case 'invoice.payment_succeeded': {
                    const subscriptionId = obj.subscription;
                    const paymentMethodId = obj.default_payment_method ?? obj.payment_method ?? '';
                    if (subscriptionId) {
                        const scheduleId = metadata.scheduleId;
                        if (scheduleId) {
                            await recurringService.handleRecurringCharge({
                                scheduleId,
                                paymentMethodId,
                            });
                        }
                    }
                    break;
                }
                case 'invoice.payment_failed': {
                    const invoiceId = obj.id;
                    const scheduleId = metadata.scheduleId;
                    const attemptCount = obj.attempt_count ?? 1;
                    if (scheduleId && invoiceId) {
                        await recurringService.handleChargeFailure({
                            scheduleId,
                            invoiceId,
                            attemptNumber: attemptCount,
                        });
                    }
                    break;
                }
                default:
                    // Unhandled event type — acknowledge receipt
                    break;
            }
            // Always return 200 to acknowledge receipt
            res.json({ received: true });
        }
        catch (err) {
            // Log but still return 200 to prevent Stripe retries for processing errors
            console.error('Webhook processing error:', err);
            res.json({ received: true });
        }
    });
    return router;
}
//# sourceMappingURL=webhooks.js.map