import { Router } from 'express';
import type { AuthService } from '../services/auth-service';
export declare function createAuthRoutes(authService: AuthService): Router;
