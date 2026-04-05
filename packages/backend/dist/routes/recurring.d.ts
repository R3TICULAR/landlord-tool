import { Router } from 'express';
import type { ServiceContainer } from './index';
/**
 * Recurring schedule routes: create and cancel recurring payments.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 6.1, 6.4
 */
export declare function createRecurringRoutes(services: ServiceContainer): Router;
