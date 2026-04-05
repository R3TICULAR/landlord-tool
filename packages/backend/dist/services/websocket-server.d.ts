import type { Server as HttpServer } from 'node:http';
import type { PaymentStatus } from '@crypto-landlord/shared';
/**
 * Authenticates a WebSocket connection by extracting a user token
 * from the URL query string (?token=...).
 * Returns the userId or null if authentication fails.
 */
export type AuthenticateFn = (token: string) => Promise<{
    userId: string;
    role: 'tenant' | 'landlord';
} | null>;
/**
 * WebSocket server for real-time payment status updates.
 *
 * - Authenticates connections with user tokens
 * - Routes status updates to the correct tenant/landlord connection
 *
 * Requirements: 5.3
 */
export declare class WebSocketServerWrapper {
    private wss;
    /** Map userId → set of active WebSocket connections */
    private connections;
    private authenticate;
    constructor(authenticate: AuthenticateFn);
    /**
     * Attach to an existing HTTP server and start accepting WebSocket upgrades.
     */
    attach(server: HttpServer): void;
    private handleConnection;
    /**
     * Send a status update to a specific user's connected clients.
     */
    sendToUser(userId: string, data: {
        paymentId: string;
        status: PaymentStatus;
        label: string;
    }): void;
    /**
     * Close all connections and shut down the server.
     */
    close(): void;
    /** Visible for testing — number of connected users */
    get connectedUserCount(): number;
}
