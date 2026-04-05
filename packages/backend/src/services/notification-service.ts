import type { Pool } from 'pg';
import type { PaymentStatus, NotificationType } from '@crypto-landlord/shared';
import type { WebSocketServerWrapper } from './websocket-server';

/**
 * Swappable email backend interface.
 * Implement this to plug in SendGrid, SES, Mailgun, etc.
 */
export interface EmailProvider {
  send(params: { to: string; subject: string; html: string }): Promise<void>;
}

/**
 * Map internal PaymentStatus values to fiat-friendly labels.
 * No crypto terminology is exposed to users.
 *
 * Requirements: 5.2
 */
const STATUS_LABELS: Record<PaymentStatus, string> = {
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
export function getFriendlyStatusLabel(status: PaymentStatus): string {
  return STATUS_LABELS[status] ?? status;
}

/**
 * NotificationService handles email, in-app, and real-time broadcast
 * notifications. All user-facing language is fiat-friendly with no
 * crypto terminology.
 *
 * Requirements: 5.2, 5.3
 */
export class NotificationService {
  constructor(
    private pool: Pool,
    private emailProvider: EmailProvider,
    private wsServer: WebSocketServerWrapper,
  ) {}

  /**
   * Send a templated email notification to a user.
   *
   * Requirements: 5.3
   */
  async sendEmail(userId: string, template: string, data: Record<string, unknown>): Promise<void> {
    // Look up user email from tenants or landlords table
    const email = await this.resolveUserEmail(userId);
    if (!email) return;

    const subject = typeof data['subject'] === 'string' ? data['subject'] : 'Payment Update';
    const html = this.renderTemplate(template, data);

    await this.emailProvider.send({ to: email, subject, html });
  }

  /**
   * Push an in-app notification to a user.
   *
   * Requirements: 5.3
   */
  async sendInApp(userId: string, message: string, type: NotificationType): Promise<void> {
    await this.pool.query(
      `INSERT INTO notifications (user_id, message, type, read, created_at)
       VALUES ($1, $2, $3, false, NOW())`,
      [userId, message, type],
    );
  }

  /**
   * Broadcast a payment status change via WebSocket to connected clients.
   * Uses fiat-friendly labels — no crypto terminology.
   *
   * Requirements: 5.2, 5.3
   */
  async broadcastStatusUpdate(paymentId: string, status: PaymentStatus, userId: string): Promise<void> {
    const label = getFriendlyStatusLabel(status);
    this.wsServer.sendToUser(userId, { paymentId, status, label });
  }

  // ── Private helpers ─────────────────────────────────────────────

  private async resolveUserEmail(userId: string): Promise<string | null> {
    // Try tenants first, then landlords
    const tenantResult = await this.pool.query<{ email: string }>(
      `SELECT email FROM tenants WHERE id = $1`,
      [userId],
    );
    if (tenantResult.rows.length > 0) return tenantResult.rows[0].email;

    const landlordResult = await this.pool.query<{ email: string }>(
      `SELECT email FROM landlords WHERE id = $1`,
      [userId],
    );
    if (landlordResult.rows.length > 0) return landlordResult.rows[0].email;

    return null;
  }

  private renderTemplate(template: string, data: Record<string, unknown>): string {
    let html = template;
    for (const [key, value] of Object.entries(data)) {
      html = html.replace(new RegExp(`{{${key}}}`, 'g'), String(value ?? ''));
    }
    return html;
  }
}
