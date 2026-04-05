import { Router } from 'express';
import type { ServiceContainer } from './index';
/**
 * Payment routes: initiate, status, history, refunds, reconciliation.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 1.1, 1.5, 5.2, 5.4, 5.5
 */
export declare function createPaymentRoutes(services: ServiceContainer): Router;
