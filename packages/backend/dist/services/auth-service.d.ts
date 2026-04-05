import type { Pool } from 'pg';
import type { UserType } from '@crypto-landlord/shared';
export interface AuthConfig {
    jwtSecret: string;
}
export interface AuthUser {
    id: string;
    email: string;
    name: string;
    role: UserType;
    profileId: string | null;
}
export interface AuthTokenPayload {
    userId: string;
    email: string;
    name: string;
    role: UserType;
    profileId: string | null;
}
export declare class AuthService {
    private pool;
    private config;
    constructor(pool: Pool, config: AuthConfig);
    /**
     * Register a new user. Creates a users row + a landlords/tenants profile row.
     * Returns a JWT token for immediate login after registration.
     */
    register(params: {
        email: string;
        password: string;
        name: string;
        role: UserType;
        dateOfBirth?: string;
        address?: string;
        inviteCode?: string;
    }): Promise<{
        token: string;
        user: AuthUser;
    }>;
    /**
     * Login with email and password. Returns a JWT token.
     */
    login(email: string, password: string): Promise<{
        token: string;
        user: AuthUser;
    }>;
    /**
     * Verify a JWT token and return the user payload.
     */
    verifyToken(token: string): AuthTokenPayload;
    private generateToken;
}
