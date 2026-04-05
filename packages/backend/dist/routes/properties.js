"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPropertyRoutes = createPropertyRoutes;
const express_1 = require("express");
/**
 * Property management routes: add property, invite codes, rent config,
 * late fee config, and late fee waivers.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 10.3, 10.6, 11.1, 11.2, 11.6
 */
function createPropertyRoutes(services) {
    const router = (0, express_1.Router)();
    const { pool, onboardingService, feeService } = services;
    /**
     * POST /properties — Add a new property for a landlord.
     * Requirements: 10.3
     */
    router.post('/properties', async (req, res) => {
        try {
            const { landlordId, address } = req.body;
            if (!landlordId || !address) {
                res.status(400).json({ error: 'Missing required fields: landlordId, address' });
                return;
            }
            const result = await pool.query(`INSERT INTO properties (landlord_id, address)
         VALUES ($1, $2)
         RETURNING id, created_at`, [landlordId, address]);
            const row = result.rows[0];
            res.status(201).json({
                id: row.id,
                landlordId,
                address,
                createdAt: row.created_at,
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to create property';
            res.status(500).json({ error: message });
        }
    });
    /**
     * POST /properties/:id/invite — Generate an invite code for a property.
     * Requirements: 10.3
     */
    router.post('/properties/:id/invite', async (req, res) => {
        try {
            const { landlordId } = req.body;
            if (!landlordId) {
                res.status(400).json({ error: 'Missing required field: landlordId' });
                return;
            }
            const result = await onboardingService.generateInviteCode(landlordId, req.params.id);
            res.status(201).json({
                propertyId: req.params.id,
                inviteCode: result.inviteCode,
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to generate invite code';
            res.status(400).json({ error: message });
        }
    });
    /**
     * PUT /properties/:id/rent — Update rent amount for a tenant on a property.
     * Requirements: 10.6
     */
    router.put('/properties/:id/rent', async (req, res) => {
        try {
            const { landlordId, tenantId, amount } = req.body;
            if (!landlordId || !tenantId || amount == null) {
                res.status(400).json({ error: 'Missing required fields: landlordId, tenantId, amount' });
                return;
            }
            const result = await onboardingService.updateRentAmount(landlordId, tenantId, req.params.id, amount);
            res.json({
                propertyId: req.params.id,
                tenantId,
                amount,
                currency: 'USD',
                effectiveDate: result.effectiveDate,
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to update rent amount';
            res.status(400).json({ error: message });
        }
    });
    /**
     * PUT /properties/:id/late-fee-config — Configure late fees and grace period.
     * Requirements: 11.1, 11.2
     */
    router.put('/properties/:id/late-fee-config', async (req, res) => {
        try {
            const { landlordId, gracePeriodDays, lateFeeType, lateFeeValue } = req.body;
            if (!landlordId || gracePeriodDays == null || !lateFeeType || lateFeeValue == null) {
                res.status(400).json({
                    error: 'Missing required fields: landlordId, gracePeriodDays, lateFeeType, lateFeeValue',
                });
                return;
            }
            if (lateFeeType !== 'fixed' && lateFeeType !== 'percentage') {
                res.status(400).json({ error: 'lateFeeType must be "fixed" or "percentage"' });
                return;
            }
            // Verify ownership
            const propResult = await pool.query(`SELECT id FROM properties WHERE id = $1 AND landlord_id = $2`, [req.params.id, landlordId]);
            if (propResult.rows.length === 0) {
                res.status(404).json({ error: 'Property not found or not owned by landlord' });
                return;
            }
            await pool.query(`UPDATE properties
         SET grace_period_days = $1, late_fee_type = $2, late_fee_value = $3
         WHERE id = $4`, [gracePeriodDays, lateFeeType, lateFeeValue, req.params.id]);
            res.json({
                propertyId: req.params.id,
                gracePeriodDays,
                lateFeeType,
                lateFeeValue,
                currency: 'USD',
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to update late fee configuration';
            res.status(500).json({ error: message });
        }
    });
    /**
     * POST /late-fees/:id/waive — Waive a late fee.
     * Requirements: 11.6
     */
    router.post('/late-fees/:id/waive', async (req, res) => {
        try {
            const { waiverId } = req.body;
            if (!waiverId) {
                res.status(400).json({ error: 'Missing required field: waiverId' });
                return;
            }
            const result = await feeService.waiveLateFee(req.params.id, waiverId);
            res.json({
                id: result.id,
                tenantId: result.tenantId,
                propertyId: result.propertyId,
                amount: result.amount,
                currency: 'USD',
                status: result.status,
                waivedBy: result.waivedBy,
                waivedAt: result.waivedAt,
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to waive late fee';
            res.status(400).json({ error: message });
        }
    });
    return router;
}
//# sourceMappingURL=properties.js.map