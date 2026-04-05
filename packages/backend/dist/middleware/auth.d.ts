import type { Request, Response, NextFunction } from 'express';
import type { AuthService, AuthTokenPayload } from '../services/auth-service';
declare global {
    namespace Express {
        interface Request {
            user?: AuthTokenPayload;
        }
    }
}
/**
 * Express middleware that verifies the JWT from the Authorization header.
 * Attaches the decoded user to req.user.
 */
export declare function createAuthMiddleware(authService: AuthService): (req: Request, res: Response, next: NextFunction) => void;
/**
 * Middleware that restricts access to a specific role.
 */
export declare function requireRole(role: 'tenant' | 'landlord'): (req: Request, res: Response, next: NextFunction) => void;
