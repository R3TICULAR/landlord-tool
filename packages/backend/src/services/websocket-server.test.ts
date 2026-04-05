import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import http from 'node:http';
import { WebSocket } from 'ws';
import { WebSocketServerWrapper } from './websocket-server';
import type { AuthenticateFn } from './websocket-server';

// ── Helpers ───────────────────────────────────────────────────────

function createTestServer(authenticate: AuthenticateFn) {
  const httpServer = http.createServer();
  const wsServer = new WebSocketServerWrapper(authenticate);
  wsServer.attach(httpServer);
  return { httpServer, wsServer };
}

function listenOnRandomPort(server: http.Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, () => {
      const addr = server.address();
      resolve(typeof addr === 'object' && addr ? addr.port : 0);
    });
  });
}

function connectWs(port: number, token: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${port}?token=${token}`);
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}

function waitForMessage(ws: WebSocket): Promise<string> {
  return new Promise((resolve) => {
    ws.on('message', (data) => resolve(data.toString()));
  });
}

function waitForClose(ws: WebSocket): Promise<{ code: number }> {
  return new Promise((resolve) => {
    ws.on('close', (code) => resolve({ code }));
  });
}

// ── Tests ─────────────────────────────────────────────────────────

describe('WebSocketServerWrapper', () => {
  let httpServer: http.Server;
  let wsServer: WebSocketServerWrapper;
  let port: number;
  const clients: WebSocket[] = [];

  afterEach(() => {
    for (const c of clients) {
      if (c.readyState === WebSocket.OPEN) c.close();
    }
    clients.length = 0;
    wsServer.close();
    httpServer.close();
  });

  it('authenticates connections and routes messages to the correct user', async () => {
    const authenticate: AuthenticateFn = async (token) => {
      if (token === 'valid-tenant') return { userId: 'tenant-1', role: 'tenant' };
      return null;
    };

    ({ httpServer, wsServer } = createTestServer(authenticate));
    port = await listenOnRandomPort(httpServer);

    const ws = await connectWs(port, 'valid-tenant');
    clients.push(ws);

    const msgPromise = waitForMessage(ws);
    wsServer.sendToUser('tenant-1', {
      paymentId: 'pay-1',
      status: 'processing',
      label: 'Processing Payment',
    });

    const msg = JSON.parse(await msgPromise);
    expect(msg).toEqual({
      paymentId: 'pay-1',
      status: 'processing',
      label: 'Processing Payment',
    });
  });

  it('rejects connections with missing token', async () => {
    const authenticate: AuthenticateFn = async () => null;
    ({ httpServer, wsServer } = createTestServer(authenticate));
    port = await listenOnRandomPort(httpServer);

    const ws = new WebSocket(`ws://localhost:${port}`);
    clients.push(ws);
    const { code } = await waitForClose(ws);
    expect(code).toBe(4001);
  });

  it('rejects connections with invalid token', async () => {
    const authenticate: AuthenticateFn = async () => null;
    ({ httpServer, wsServer } = createTestServer(authenticate));
    port = await listenOnRandomPort(httpServer);

    const ws = new WebSocket(`ws://localhost:${port}?token=bad`);
    clients.push(ws);
    const { code } = await waitForClose(ws);
    expect(code).toBe(4003);
  });

  it('cleans up connections on close', async () => {
    const authenticate: AuthenticateFn = async (token) => {
      if (token === 'user') return { userId: 'u1', role: 'tenant' };
      return null;
    };

    ({ httpServer, wsServer } = createTestServer(authenticate));
    port = await listenOnRandomPort(httpServer);

    const ws = await connectWs(port, 'user');
    expect(wsServer.connectedUserCount).toBe(1);

    ws.close();
    // Wait a tick for the close handler
    await new Promise((r) => setTimeout(r, 50));
    expect(wsServer.connectedUserCount).toBe(0);
  });

  it('does not send to users with no connections', () => {
    const authenticate: AuthenticateFn = async () => null;
    ({ httpServer, wsServer } = createTestServer(authenticate));

    // Should not throw
    wsServer.sendToUser('nonexistent', {
      paymentId: 'p1',
      status: 'initiated',
      label: 'Payment Received',
    });
  });
});
