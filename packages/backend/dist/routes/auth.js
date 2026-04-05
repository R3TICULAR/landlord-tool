"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAuthRoutes = createAuthRoutes;
const express_1 = require("express");
function createAuthRoutes(authService) {
    const router = (0, express_1.Router)();
    /**
     * POST /auth/register — Create a new account (landlord or tenant).
     */
    router.post('/auth/register', async (req, res) => {
        try {
            const { email, password, name, role, dateOfBirth, address, inviteCode } = req.body;
            if (!email || !password || !name || !role) {
                res.status(400).json({ error: 'Missing required fields: email, password, name, role' });
                return;
            }
            if (role !== 'landlord' && role !== 'tenant') {
                res.status(400).json({ error: 'Role must be "landlord" or "tenant"' });
                return;
            }
            if (password.length < 8) {
                res.status(400).json({ error: 'Password must be at least 8 characters' });
                return;
            }
            const result = await authService.register({
                email,
                password,
                name,
                role,
                dateOfBirth,
                address,
                inviteCode,
            });
            res.status(201).json({
                token: result.token,
                user: {
                    id: result.user.id,
                    email: result.user.email,
                    name: result.user.name,
                    role: result.user.role,
                    profileId: result.user.profileId,
                },
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Registration failed';
            res.status(400).json({ error: message });
        }
    });
    /**
     * POST /auth/login — Sign in with email and password.
     */
    router.post('/auth/login', async (req, res) => {
        try {
            const { email, password } = req.body;
            if (!email || !password) {
                res.status(400).json({ error: 'Missing required fields: email, password' });
                return;
            }
            const result = await authService.login(email, password);
            res.json({
                token: result.token,
                user: {
                    id: result.user.id,
                    email: result.user.email,
                    name: result.user.name,
                    role: result.user.role,
                    profileId: result.user.profileId,
                },
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Login failed';
            res.status(401).json({ error: message });
        }
    });
    /**
     * GET /auth/me — Get the current authenticated user.
     */
    router.get('/auth/me', (req, res) => {
        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }
        res.json({ user: req.user });
    });
    return router;
}
//# sourceMappingURL=auth.js.map