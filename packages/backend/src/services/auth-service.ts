import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Pool } from 'pg';
import type { UserType } from '@crypto-landlord/shared';

const SALT_ROUNDS = 12;
const JWT_EXPIRY = '7d';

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

export class AuthService {
  constructor(
    private pool: Pool,
    private config: AuthConfig,
  ) {}

  /**
   * Register a new user. Creates a users row + a landlords/tenants profile row.
   * Returns a JWT token for immediate login after registration.
   */
  async register(params: {
    email: string;
    password: string;
    name: string;
    role: UserType;
    dateOfBirth?: string;
    address?: string;
    inviteCode?: string;
  }): Promise<{ token: string; user: AuthUser }> {
    const { email, password, name, role } = params;

    // Check if email already exists
    const existing = await this.pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email],
    );
    if (existing.rows.length > 0) {
      throw new Error('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Create the profile row first
    let profileId: string;

    if (role === 'landlord') {
      const result = await this.pool.query<{ id: string }>(
        'INSERT INTO landlords (email, name) VALUES ($1, $2) RETURNING id',
        [email, name],
      );
      profileId = result.rows[0].id;
    } else {
      // Tenant — validate invite code if provided
      if (params.inviteCode) {
        const propResult = await this.pool.query(
          'SELECT id FROM properties WHERE invite_code = $1',
          [params.inviteCode],
        );
        if (propResult.rows.length === 0) {
          throw new Error('Invalid invite code');
        }
      }

      const result = await this.pool.query<{ id: string }>(
        `INSERT INTO tenants (email, name, date_of_birth, address)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [email, name, params.dateOfBirth ?? '1990-01-01', params.address ?? ''],
      );
      profileId = result.rows[0].id;
    }

    // Create the auth user row
    const userResult = await this.pool.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, role, profile_id)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [email, passwordHash, role, profileId],
    );

    const user: AuthUser = {
      id: userResult.rows[0].id,
      email,
      name,
      role,
      profileId,
    };

    const token = this.generateToken(user);
    return { token, user };
  }

  /**
   * Login with email and password. Returns a JWT token.
   */
  async login(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
    const result = await this.pool.query<{
      id: string;
      email: string;
      password_hash: string;
      role: UserType;
      profile_id: string | null;
    }>(
      'SELECT id, email, password_hash, role, profile_id FROM users WHERE email = $1',
      [email],
    );

    if (result.rows.length === 0) {
      throw new Error('Invalid email or password');
    }

    const row = result.rows[0];
    const valid = await bcrypt.compare(password, row.password_hash);

    if (!valid) {
      throw new Error('Invalid email or password');
    }

    // Fetch name from the profile table
    const profileTable = row.role === 'landlord' ? 'landlords' : 'tenants';
    const profileResult = await this.pool.query<{ name: string }>(
      `SELECT name FROM ${profileTable} WHERE id = $1`,
      [row.profile_id],
    );
    const name = profileResult.rows[0]?.name ?? '';

    const user: AuthUser = {
      id: row.id,
      email: row.email,
      name,
      role: row.role,
      profileId: row.profile_id,
    };

    const token = this.generateToken(user);
    return { token, user };
  }

  /**
   * Verify a JWT token and return the user payload.
   */
  verifyToken(token: string): AuthTokenPayload {
    try {
      return jwt.verify(token, this.config.jwtSecret) as AuthTokenPayload;
    } catch {
      throw new Error('Invalid or expired token');
    }
  }

  private generateToken(user: AuthUser): string {
    const payload: AuthTokenPayload = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      profileId: user.profileId,
    };
    return jwt.sign(payload, this.config.jwtSecret, { expiresIn: JWT_EXPIRY });
  }
}
