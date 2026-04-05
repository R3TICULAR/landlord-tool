import { Router } from 'express';
import type { ServiceContainer } from './index';
/**
 * Stripe webhook handler.
 * Verifies signatures and routes events to the appropriate service.
 *
 * Requirements: 1.2, 2.1, 6.2
 */
export declare function createWebhookRoutes(services: ServiceContainer): Router;
