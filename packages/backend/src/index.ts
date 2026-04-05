import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import Stripe from 'stripe';

// Services
import { AuthService } from './services/auth-service';
import { FeeService } from './services/fee-service';
import { StripeGateway } from './services/stripe-gateway';
import { CircleBridge } from './services/circle-bridge';
import { ComplianceService } from './services/compliance-service';
import { OnboardingService } from './services/onboarding-service';
import { ReconciliationService } from './services/reconciliation-service';
import { PaymentService } from './services/payment-service';
import { RecurringService } from './services/recurring-service';
import { NotificationService, type EmailProvider } from './services/notification-service';
import { WebSocketServerWrapper } from './services/websocket-server';

// Middleware
import { createAuthMiddleware } from './middleware/auth';

// Routes
import { createAuthRoutes } from './routes/auth';
import { createRouter, type ServiceContainer } from './routes/index';

// ── Config ────────────────────────────────────────────────────────

const PORT = parseInt(process.env.PORT ?? '4000', 10);
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://localhost:5432/rentflow';
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me';

// ── Database ──────────────────────────────────────────────────────

const pool = new Pool({ connectionString: DATABASE_URL });

// ── Services ──────────────────────────────────────────────────────

const authService = new AuthService(pool, { jwtSecret: JWT_SECRET });
const feeService = new FeeService(pool);

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? '', {
  apiVersion: '2024-06-20' as Stripe.LatestApiVersion,
});
const stripeGateway = new StripeGateway(stripe, process.env.STRIPE_WEBHOOK_SECRET ?? '');

const circleBridge = new CircleBridge(
  process.env.CIRCLE_BASE_URL ?? 'https://api-sandbox.circle.com',
  process.env.CIRCLE_API_KEY ?? '',
);

const complianceService = new ComplianceService(pool);
const reconciliationService = new ReconciliationService(pool);

// Stub email provider for dev (logs to console)
const emailProvider: EmailProvider = {
  async send(params) {
    console.log(`[EMAIL] To: ${params.to} | Subject: ${params.subject}`);
  },
};

// WebSocket server (will attach to HTTP server later)
const wsServer = new WebSocketServerWrapper(async (token) => {
  try {
    const payload = authService.verifyToken(token);
    return { userId: payload.userId, role: payload.role as 'tenant' | 'landlord' };
  } catch {
    return null;
  }
});

const notificationService = new NotificationService(pool, emailProvider, wsServer);

// WalletService requires KMS + Stellar config — use a stub for now
// until real KMS is configured. PaymentService needs it for the full pipeline.
// For auth + basic API, we can start without it.

const onboardingService = new OnboardingService(
  pool,
  stripeGateway,
  // WalletService placeholder — will be wired when Stellar keys are configured
  { createWallet: async () => ({ walletId: 'stub', publicKey: 'stub' }), ensureUSDCTrustline: async () => ({ status: 'stub' }), getWallet: async () => null } as any,
  complianceService,
);

const paymentService = new PaymentService(
  pool,
  feeService,
  stripeGateway,
  circleBridge,
  // WalletService stub
  { createWallet: async () => ({ walletId: 'stub', publicKey: 'stub' }), ensureUSDCTrustline: async () => ({ status: 'stub' }), getWallet: async () => ({ walletId: 'stub', publicKey: 'stub' }) } as any,
  complianceService,
  notificationService,
);

const recurringService = new RecurringService(
  pool,
  stripeGateway,
  paymentService,
  notificationService,
);

// ── Express App ───────────────────────────────────────────────────

const app = express();

// CORS — allow any origin for dev/testing (restrict in production)
app.use(cors({
  origin: true,
  credentials: true,
}));

// Parse JSON for all routes except webhooks (which need raw body)
app.use((req, res, next) => {
  if (req.path === '/webhooks/stripe') {
    express.raw({ type: 'application/json' })(req, res, next);
  } else {
    express.json()(req, res, next);
  }
});

// Auth routes (public — no middleware)
app.use(createAuthRoutes(authService));

// Auth middleware for protected routes
const authMiddleware = createAuthMiddleware(authService);

// Service container for protected routes
const services: ServiceContainer = {
  pool,
  paymentService,
  recurringService,
  onboardingService,
  feeService,
  reconciliationService,
  stripeGateway,
};

// Protected API routes
app.use(authMiddleware, createRouter(services));

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Start Server ──────────────────────────────────────────────────

const server = app.listen(PORT, () => {
  console.log(`🏠 RentFlow API running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/health`);
});

// Attach WebSocket server
wsServer.attach(server);

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down...');
  wsServer.close();
  server.close(() => {
    pool.end();
    process.exit(0);
  });
});
