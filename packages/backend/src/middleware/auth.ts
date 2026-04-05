import type { Request, Response, NextFunction } from 'express';
import type { AuthService, AuthTokenPayload } from '../services/auth-service';

// Extend Express Request to include the authenticated user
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
export function createAuthMiddleware(authService: AuthService) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;

    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing or invalid authorization header' });
      return;
    }

    const token = header.slice(7);

    try {
      req.user = authService.verifyToken(token);
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired token' });
    }
  };
}

/**
 * Middleware that restricts access to a specific role.
 */
export function requireRole(role: 'tenant' | 'landlord') {
  return (req: Request, res: Response, next: NextFunction): void => {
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
