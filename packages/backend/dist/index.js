"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const pg_1 = require("pg");
const stripe_1 = __importDefault(require("stripe"));
// Services
const auth_service_1 = require("./services/auth-service");
const fee_service_1 = require("./services/fee-service");
const stripe_gateway_1 = require("./services/stripe-gateway");
const circle_bridge_1 = require("./services/circle-bridge");
const compliance_service_1 = require("./services/compliance-service");
const onboarding_service_1 = require("./services/onboarding-service");
const reconciliation_service_1 = require("./services/reconciliation-service");
const payment_service_1 = require("./services/payment-service");
const recurring_service_1 = require("./services/recurring-service");
const notification_service_1 = require("./services/notification-service");
const websocket_server_1 = require("./services/websocket-server");
// Middleware
const auth_1 = require("./middleware/auth");
// Routes
const auth_2 = require("./routes/auth");
const index_1 = require("./routes/index");
// ── Config ────────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT ?? '4000', 10);
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://localhost:5432/rentflow';
const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me';
// ── Database ──────────────────────────────────────────────────────
const pool = new pg_1.Pool({ connectionString: DATABASE_URL });
// ── Services ──────────────────────────────────────────────────────
const authService = new auth_service_1.AuthService(pool, { jwtSecret: JWT_SECRET });
const feeService = new fee_service_1.FeeService(pool);
const stripe = new stripe_1.default(process.env.STRIPE_SECRET_KEY ?? '', {
    apiVersion: '2024-06-20',
});
const stripeGateway = new stripe_gateway_1.StripeGateway(stripe, process.env.STRIPE_WEBHOOK_SECRET ?? '');
const circleBridge = new circle_bridge_1.CircleBridge(process.env.CIRCLE_BASE_URL ?? 'https://api-sandbox.circle.com', process.env.CIRCLE_API_KEY ?? '');
const complianceService = new compliance_service_1.ComplianceService(pool);
const reconciliationService = new reconciliation_service_1.ReconciliationService(pool);
// Stub email provider for dev (logs to console)
const emailProvider = {
    async send(params) {
        console.log(`[EMAIL] To: ${params.to} | Subject: ${params.subject}`);
    },
};
// WebSocket server (will attach to HTTP server later)
const wsServer = new websocket_server_1.WebSocketServerWrapper(async (token) => {
    try {
        const payload = authService.verifyToken(token);
        return { userId: payload.userId, role: payload.role };
    }
    catch {
        return null;
    }
});
const notificationService = new notification_service_1.NotificationService(pool, emailProvider, wsServer);
// WalletService requires KMS + Stellar config — use a stub for now
// until real KMS is configured. PaymentService needs it for the full pipeline.
// For auth + basic API, we can start without it.
const onboardingService = new onboarding_service_1.OnboardingService(pool, stripeGateway, 
// WalletService placeholder — will be wired when Stellar keys are configured
{ createWallet: async () => ({ walletId: 'stub', publicKey: 'stub' }), ensureUSDCTrustline: async () => ({ status: 'stub' }), getWallet: async () => null }, complianceService);
const paymentService = new payment_service_1.PaymentService(pool, feeService, stripeGateway, circleBridge, 
// WalletService stub
{ createWallet: async () => ({ walletId: 'stub', publicKey: 'stub' }), ensureUSDCTrustline: async () => ({ status: 'stub' }), getWallet: async () => ({ walletId: 'stub', publicKey: 'stub' }) }, complianceService, notificationService);
const recurringService = new recurring_service_1.RecurringService(pool, stripeGateway, paymentService, notificationService);
// ── Express App ───────────────────────────────────────────────────
const app = (0, express_1.default)();
// CORS — allow any origin for dev/testing (restrict in production)
app.use((0, cors_1.default)({
    origin: true,
    credentials: true,
}));
// Parse JSON for all routes except webhooks (which need raw body)
app.use((req, res, next) => {
    if (req.path === '/webhooks/stripe') {
        express_1.default.raw({ type: 'application/json' })(req, res, next);
    }
    else {
        express_1.default.json()(req, res, next);
    }
});
// Auth routes (public — no middleware)
app.use((0, auth_2.createAuthRoutes)(authService));
// Auth middleware for protected routes
const authMiddleware = (0, auth_1.createAuthMiddleware)(authService);
// Service container for protected routes
const services = {
    pool,
    paymentService,
    recurringService,
    onboardingService,
    feeService,
    reconciliationService,
    stripeGateway,
};
// Protected API routes
app.use(authMiddleware, (0, index_1.createRouter)(services));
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
//# sourceMappingURL=index.js.map