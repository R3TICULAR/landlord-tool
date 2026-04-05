"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createRouter = createRouter;
const express_1 = require("express");
const payments_1 = require("./payments");
const recurring_1 = require("./recurring");
const onboarding_1 = require("./onboarding");
const properties_1 = require("./properties");
const webhooks_1 = require("./webhooks");
/**
 * Create the main Express router with all sub-routes mounted.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 1.1, 1.5, 3.3, 5.2, 10.1, 10.3, 10.6, 11.1, 11.2, 11.6
 */
function createRouter(services) {
    const router = (0, express_1.Router)();
    router.use((0, payments_1.createPaymentRoutes)(services));
    router.use((0, recurring_1.createRecurringRoutes)(services));
    router.use((0, onboarding_1.createOnboardingRoutes)(services));
    router.use((0, properties_1.createPropertyRoutes)(services));
    router.use((0, webhooks_1.createWebhookRoutes)(services));
    return router;
}
//# sourceMappingURL=index.js.map