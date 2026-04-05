import { WebSocketServer as WSServer, WebSocket } from 'ws';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { PaymentStatus } from '@crypto-landlord/shared';

/**
 * Authenticates a WebSocket connection by extracting a user token
 * from the URL query string (?token=...).
 * Returns the userId or null if authentication fails.
 */
export type AuthenticateFn = (token: string) => Promise<{ userId: string; role: 'tenant' | 'landlord' } | null>;

/**
 * WebSocket server for real-time payment status updates.
 *
 * - Authenticates connections with user tokens
 * - Routes status updates to the correct tenant/landlord connection
 *
 * Requirements: 5.3
 */
export class WebSocketServerWrapper {
  private wss: WSServer | null = null;
  /** Map userId → set of active WebSocket connections */
  private connections = new Map<string, Set<WebSocket>>();
  private authenticate: AuthenticateFn;

  constructor(authenticate: AuthenticateFn) {
    this.authenticate = authenticate;
  }

  /**
   * Attach to an existing HTTP server and start accepting WebSocket upgrades.
   */
  attach(server: HttpServer): void {
    this.wss = new WSServer({ server });
    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      this.handleConnection(ws, req);
    });
  }

  private async handleConnection(ws: WebSocket, req: IncomingMessage): Promise<void> {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const token = url.searchParams.get('token');

    if (!token) {
      ws.close(4001, 'Missing authentication token');
      return;
    }

    const authResult = await this.authenticate(token);
    if (!authResult) {
      ws.close(4003, 'Invalid authentication token');
      return;
    }

    const { userId } = authResult;

    // Register connection
    if (!this.connections.has(userId)) {
      this.connections.set(userId, new Set());
    }
    this.connections.get(userId)!.add(ws);

    ws.on('close', () => {
      const userConns = this.connections.get(userId);
      if (userConns) {
        userConns.delete(ws);
        if (userConns.size === 0) {
          this.connections.delete(userId);
        }
      }
    });
  }

  /**
   * Send a status update to a specific user's connected clients.
   */
  sendToUser(userId: string, data: { paymentId: string; status: PaymentStatus; label: string }): void {
    const userConns = this.connections.get(userId);
    if (!userConns) return;

    const message = JSON.stringify(data);
    for (const ws of userConns) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    }
  }

  /**
   * Close all connections and shut down the server.
   */
  close(): void {
    if (this.wss) {
      this.wss.close();
    }
    this.connections.clear();
  }

  /** Visible for testing — number of connected users */
  get connectedUserCount(): number {
    return this.connections.size;
  }
}
