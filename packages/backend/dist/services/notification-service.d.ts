import type { Pool } from 'pg';
import type { PaymentStatus, NotificationType } from '@crypto-landlord/shared';
import type { WebSocketServerWrapper } from './websocket-server';
/**
 * Swappable email backend interface.
 * Implement this to plug in SendGrid, SES, Mailgun, etc.
 */
export interface EmailProvider {
    send(params: {
        to: string;
        subject: string;
        html: string;
    }): Promise<void>;
}
/**
 * Returns a fiat-friendly label for a given PaymentStatus.
 */
export declare function getFriendlyStatusLabel(status: PaymentStatus): string;
/**
 * NotificationService handles email, in-app, and real-time broadcast
 * notifications. All user-facing language is fiat-friendly with no
 * crypto terminology.
 *
 * Requirements: 5.2, 5.3
 */
export declare class NotificationService {
    private pool;
    private emailProvider;
    private wsServer;
    constructor(pool: Pool, emailProvider: EmailProvider, wsServer: WebSocketServerWrapper);
    /**
     * Send a templated email notification to a user.
     *
     * Requirements: 5.3
     */
    sendEmail(userId: string, template: string, data: Record<string, unknown>): Promise<void>;
    /**
     * Push an in-app notification to a user.
     *
     * Requirements: 5.3
     */
    sendInApp(userId: string, message: string, type: NotificationType): Promise<void>;
    /**
     * Broadcast a payment status change via WebSocket to connected clients.
     * Uses fiat-friendly labels — no crypto terminology.
     *
     * Requirements: 5.2, 5.3
     */
    broadcastStatusUpdate(paymentId: string, status: PaymentStatus, userId: string): Promise<void>;
    private resolveUserEmail;
    private renderTemplate;
}
