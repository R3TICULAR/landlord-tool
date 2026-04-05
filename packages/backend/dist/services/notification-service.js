"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationService = void 0;
exports.getFriendlyStatusLabel = getFriendlyStatusLabel;
/**
 * Map internal PaymentStatus values to fiat-friendly labels.
 * No crypto terminology is exposed to users.
 *
 * Requirements: 5.2
 */
const STATUS_LABELS = {
    initiated: 'Payment Received',
    processing: 'Processing Payment',
    settled: 'Payment Settled',
    paid_out: 'Funds Transferred',
    failed: 'Payment Failed',
    refunding: 'Refund In Progress',
    refunded: 'Refund Complete',
};
/**
 * Returns a fiat-friendly label for a given PaymentStatus.
 */
function getFriendlyStatusLabel(status) {
    return STATUS_LABELS[status] ?? status;
}
/**
 * NotificationService handles email, in-app, and real-time broadcast
 * notifications. All user-facing language is fiat-friendly with no
 * crypto terminology.
 *
 * Requirements: 5.2, 5.3
 */
class NotificationService {
    pool;
    emailProvider;
    wsServer;
    constructor(pool, emailProvider, wsServer) {
        this.pool = pool;
        this.emailProvider = emailProvider;
        this.wsServer = wsServer;
    }
    /**
     * Send a templated email notification to a user.
     *
     * Requirements: 5.3
     */
    async sendEmail(userId, template, data) {
        // Look up user email from tenants or landlords table
        const email = await this.resolveUserEmail(userId);
        if (!email)
            return;
        const subject = typeof data['subject'] === 'string' ? data['subject'] : 'Payment Update';
        const html = this.renderTemplate(template, data);
        await this.emailProvider.send({ to: email, subject, html });
    }
    /**
     * Push an in-app notification to a user.
     *
     * Requirements: 5.3
     */
    async sendInApp(userId, message, type) {
        await this.pool.query(`INSERT INTO notifications (user_id, message, type, read, created_at)
       VALUES ($1, $2, $3, false, NOW())`, [userId, message, type]);
    }
    /**
     * Broadcast a payment status change via WebSocket to connected clients.
     * Uses fiat-friendly labels — no crypto terminology.
     *
     * Requirements: 5.2, 5.3
     */
    async broadcastStatusUpdate(paymentId, status, userId) {
        const label = getFriendlyStatusLabel(status);
        this.wsServer.sendToUser(userId, { paymentId, status, label });
    }
    // ── Private helpers ─────────────────────────────────────────────
    async resolveUserEmail(userId) {
        // Try tenants first, then landlords
        const tenantResult = await this.pool.query(`SELECT email FROM tenants WHERE id = $1`, [userId]);
        if (tenantResult.rows.length > 0)
            return tenantResult.rows[0].email;
        const landlordResult = await this.pool.query(`SELECT email FROM landlords WHERE id = $1`, [userId]);
        if (landlordResult.rows.length > 0)
            return landlordResult.rows[0].email;
        return null;
    }
    renderTemplate(template, data) {
        let html = template;
        for (const [key, value] of Object.entries(data)) {
            html = html.replace(new RegExp(`{{${key}}}`, 'g'), String(value ?? ''));
        }
        return html;
    }
}
exports.NotificationService = NotificationService;
//# sourceMappingURL=notification-service.js.map