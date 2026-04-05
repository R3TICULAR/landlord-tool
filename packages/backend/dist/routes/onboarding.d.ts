import { Router } from 'express';
import type { ServiceContainer } from './index';
/**
 * Onboarding routes: landlord and tenant registration.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 10.1, 10.4, 12.2
 */
export declare function createOnboardingRoutes(services: ServiceContainer): Router;
