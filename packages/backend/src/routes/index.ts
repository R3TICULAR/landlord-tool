import { Router } from 'express';
import type { Pool } from 'pg';
import type { PaymentService } from '../services/payment-service';
import type { RecurringService } from '../services/recurring-service';
import type { OnboardingService } from '../services/onboarding-service';
import type { FeeService } from '../services/fee-service';
import type { ReconciliationService } from '../services/reconciliation-service';
import type { StripeGateway } from '../services/stripe-gateway';
import { createPaymentRoutes } from './payments';
import { createRecurringRoutes } from './recurring';
import { createOnboardingRoutes } from './onboarding';
import { createPropertyRoutes } from './properties';
import { createWebhookRoutes } from './webhooks';

/**
 * Dependency container for all route handlers.
 * Services are injected at startup — routes never instantiate services.
 */
export interface ServiceContainer {
  pool: Pool;
  paymentService: PaymentService;
  recurringService: RecurringService;
  onboardingService: OnboardingService;
  feeService: FeeService;
  reconciliationService: ReconciliationService;
  stripeGateway: StripeGateway;
}

/**
 * Create the main Express router with all sub-routes mounted.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 1.1, 1.5, 3.3, 5.2, 10.1, 10.3, 10.6, 11.1, 11.2, 11.6
 */
export function createRouter(services: ServiceContainer): Router {
  const router = Router();

  router.use(createPaymentRoutes(services));
  router.use(createRecurringRoutes(services));
  router.use(createOnboardingRoutes(services));
  router.use(createPropertyRoutes(services));
  router.use(createWebhookRoutes(services));

  return router;
}
