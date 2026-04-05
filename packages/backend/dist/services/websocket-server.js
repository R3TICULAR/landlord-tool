"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebSocketServerWrapper = void 0;
const ws_1 = require("ws");
/**
 * WebSocket server for real-time payment status updates.
 *
 * - Authenticates connections with user tokens
 * - Routes status updates to the correct tenant/landlord connection
 *
 * Requirements: 5.3
 */
class WebSocketServerWrapper {
    wss = null;
    /** Map userId → set of active WebSocket connections */
    connections = new Map();
    authenticate;
    constructor(authenticate) {
        this.authenticate = authenticate;
    }
    /**
     * Attach to an existing HTTP server and start accepting WebSocket upgrades.
     */
    attach(server) {
        this.wss = new ws_1.WebSocketServer({ server });
        this.wss.on('connection', (ws, req) => {
            this.handleConnection(ws, req);
        });
    }
    async handleConnection(ws, req) {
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
        this.connections.get(userId).add(ws);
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
    sendToUser(userId, data) {
        const userConns = this.connections.get(userId);
        if (!userConns)
            return;
        const message = JSON.stringify(data);
        for (const ws of userConns) {
            if (ws.readyState === ws_1.WebSocket.OPEN) {
                ws.send(message);
            }
        }
    }
    /**
     * Close all connections and shut down the server.
     */
    close() {
        if (this.wss) {
            this.wss.close();
        }
        this.connections.clear();
    }
    /** Visible for testing — number of connected users */
    get connectedUserCount() {
        return this.connections.size;
    }
}
exports.WebSocketServerWrapper = WebSocketServerWrapper;
//# sourceMappingURL=websocket-server.js.map