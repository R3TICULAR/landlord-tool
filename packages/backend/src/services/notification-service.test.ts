import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotificationService, getFriendlyStatusLabel } from './notification-service';
import type { EmailProvider } from './notification-service';
import type { WebSocketServerWrapper } from './websocket-server';
import type { PaymentStatus } from '@crypto-landlord/shared';

// ── Helpers ───────────────────────────────────────────────────────

function mockPool(emailResult: { email: string } | null = { email: 'user@test.com' }) {
  return {
    query: vi.fn().mockImplementation((_sql: string, _params?: unknown[]) => {
      const sql = _sql as string;
      if (sql.includes('INSERT INTO notifications')) {
        return { rows: [], rowCount: 1 };
      }
      // email lookup
      if (emailResult) {
        return { rows: [emailResult], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }),
  } as any;
}

function mockEmailProvider(): EmailProvider {
  return { send: vi.fn().mockResolvedValue(undefined) };
}

function mockWsServer(): WebSocketServerWrapper {
  return { sendToUser: vi.fn() } as any;
}

// ── Tests ─────────────────────────────────────────────────────────

describe('getFriendlyStatusLabel', () => {
  it('maps all PaymentStatus values to fiat-friendly labels', () => {
    const cases: [PaymentStatus, string][] = [
      ['initiated', 'Payment Received'],
      ['processing', 'Processing Payment'],
      ['settled', 'Payment Settled'],
      ['paid_out', 'Funds Transferred'],
      ['failed', 'Payment Failed'],
      ['refunding', 'Refund In Progress'],
      ['refunded', 'Refund Complete'],
    ];
    for (const [status, expected] of cases) {
      expect(getFriendlyStatusLabel(status)).toBe(expected);
    }
  });

  it('contains no crypto terminology in any label', () => {
    const cryptoTerms = [
      'crypto', 'blockchain', 'stellar', 'usdc', 'circle',
      'wallet', 'xlm', 'trustline', 'mint', 'on-chain',
    ];
    const statuses: PaymentStatus[] = [
      'initiated', 'processing', 'settled', 'paid_out',
      'failed', 'refunding', 'refunded',
    ];
    for (const status of statuses) {
      const label = getFriendlyStatusLabel(status).toLowerCase();
      for (const term of cryptoTerms) {
        expect(label).not.toContain(term);
      }
    }
  });
});

describe('NotificationService', () => {
  let pool: ReturnType<typeof mockPool>;
  let emailProvider: EmailProvider;
  let wsServer: ReturnType<typeof mockWsServer>;
  let service: NotificationService;

  beforeEach(() => {
    pool = mockPool();
    emailProvider = mockEmailProvider();
    wsServer = mockWsServer();
    service = new NotificationService(pool, emailProvider, wsServer);
  });

  describe('sendEmail', () => {
    it('resolves user email and sends via email provider', async () => {
      await service.sendEmail('user-1', '<p>Hello {{name}}</p>', {
        subject: 'Payment Update',
        name: 'Alice',
      });

      expect(emailProvider.send).toHaveBeenCalledWith({
        to: 'user@test.com',
        subject: 'Payment Update',
        html: '<p>Hello Alice</p>',
      });
    });

    it('does not send if user email is not found', async () => {
      pool = mockPool(null);
      service = new NotificationService(pool, emailProvider, wsServer);

      await service.sendEmail('unknown', 'template', {});
      expect(emailProvider.send).not.toHaveBeenCalled();
    });
  });

  describe('sendInApp', () => {
    it('inserts a notification row into the database', async () => {
      await service.sendInApp('user-1', 'Your payment was received', 'success');

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO notifications'),
        ['user-1', 'Your payment was received', 'success'],
      );
    });
  });

  describe('broadcastStatusUpdate', () => {
    it('sends fiat-friendly label via WebSocket', async () => {
      await service.broadcastStatusUpdate('pay-1', 'processing', 'user-1');

      expect(wsServer.sendToUser).toHaveBeenCalledWith('user-1', {
        paymentId: 'pay-1',
        status: 'processing',
        label: 'Processing Payment',
      });
    });
  });
});
