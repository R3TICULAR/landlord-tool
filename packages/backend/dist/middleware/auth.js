"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAuthMiddleware = createAuthMiddleware;
exports.requireRole = requireRole;
/**
 * Express middleware that verifies the JWT from the Authorization header.
 * Attaches the decoded user to req.user.
 */
function createAuthMiddleware(authService) {
    return (req, res, next) => {
        const header = req.headers.authorization;
        if (!header || !header.startsWith('Bearer ')) {
            res.status(401).json({ error: 'Missing or invalid authorization header' });
            return;
        }
        const token = header.slice(7);
        try {
            req.user = authService.verifyToken(token);
            next();
        }
        catch {
            res.status(401).json({ error: 'Invalid or expired token' });
        }
    };
}
/**
 * Middleware that restricts access to a specific role.
 */
function requireRole(role) {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }
        if (req.user.role !== role) {
            res.status(403).json({ error: `Access restricted to ${role}s` });
            return;
        }
        next();
    };
}
//# sourceMappingURL=auth.js.map