import { Router } from 'express';
import type { ServiceContainer } from './index';
/**
 * Property management routes: add property, invite codes, rent config,
 * late fee config, and late fee waivers.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 10.3, 10.6, 11.1, 11.2, 11.6
 */
export declare function createPropertyRoutes(services: ServiceContainer): Router;
