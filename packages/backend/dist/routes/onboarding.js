"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOnboardingRoutes = createOnboardingRoutes;
const express_1 = require("express");
/**
 * Onboarding routes: landlord and tenant registration.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 10.1, 10.4, 12.2
 */
function createOnboardingRoutes(services) {
    const router = (0, express_1.Router)();
    const { onboardingService } = services;
    /**
     * POST /landlords/register — Register a new landlord.
     * Requirements: 10.1, 10.2, 10.5
     */
    router.post('/landlords/register', async (req, res) => {
        try {
            const { email, name, country, personalInfo, bankAccount } = req.body;
            if (!email || !name || !country || !personalInfo || !bankAccount) {
                res.status(400).json({
                    error: 'Missing required fields: email, name, country, personalInfo, bankAccount',
                });
                return;
            }
            const result = await onboardingService.registerLandlord({
                email,
                name,
                country,
                personalInfo,
                bankAccount,
            });
            res.status(201).json({
                landlordId: result.landlordId,
                onboardingUrl: result.stripeConnectUrl,
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Landlord registration failed';
            res.status(400).json({ error: message });
        }
    });
    /**
     * POST /tenants/register — Register a new tenant via invite code.
     * Requirements: 10.4, 12.2
     */
    router.post('/tenants/register', async (req, res) => {
        try {
            const { email, name, dateOfBirth, address, inviteCode } = req.body;
            if (!email || !name || !dateOfBirth || !address || !inviteCode) {
                res.status(400).json({
                    error: 'Missing required fields: email, name, dateOfBirth, address, inviteCode',
                });
                return;
            }
            const result = await onboardingService.registerTenant({
                email,
                name,
                dateOfBirth,
                address,
                inviteCode,
            });
            res.status(201).json({
                tenantId: result.tenantId,
                propertyId: result.propertyId,
                landlordId: result.landlordId,
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Tenant registration failed';
            res.status(400).json({ error: message });
        }
    });
    return router;
}
//# sourceMappingURL=onboarding.js.map