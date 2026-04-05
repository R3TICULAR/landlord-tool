"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const SALT_ROUNDS = 12;
const JWT_EXPIRY = '7d';
class AuthService {
    pool;
    config;
    constructor(pool, config) {
        this.pool = pool;
        this.config = config;
    }
    /**
     * Register a new user. Creates a users row + a landlords/tenants profile row.
     * Returns a JWT token for immediate login after registration.
     */
    async register(params) {
        const { email, password, name, role } = params;
        // Check if email already exists
        const existing = await this.pool.query('SELECT id FROM users WHERE email = $1', [email]);
        if (existing.rows.length > 0) {
            throw new Error('An account with this email already exists');
        }
        const passwordHash = await bcryptjs_1.default.hash(password, SALT_ROUNDS);
        // Create the profile row first
        let profileId;
        if (role === 'landlord') {
            const result = await this.pool.query('INSERT INTO landlords (email, name) VALUES ($1, $2) RETURNING id', [email, name]);
            profileId = result.rows[0].id;
        }
        else {
            // Tenant — validate invite code if provided
            if (params.inviteCode) {
                const propResult = await this.pool.query('SELECT id FROM properties WHERE invite_code = $1', [params.inviteCode]);
                if (propResult.rows.length === 0) {
                    throw new Error('Invalid invite code');
                }
            }
            const result = await this.pool.query(`INSERT INTO tenants (email, name, date_of_birth, address)
         VALUES ($1, $2, $3, $4) RETURNING id`, [email, name, params.dateOfBirth ?? '1990-01-01', params.address ?? '']);
            profileId = result.rows[0].id;
        }
        // Create the auth user row
        const userResult = await this.pool.query(`INSERT INTO users (email, password_hash, role, profile_id)
       VALUES ($1, $2, $3, $4) RETURNING id`, [email, passwordHash, role, profileId]);
        const user = {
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
    async login(email, password) {
        const result = await this.pool.query('SELECT id, email, password_hash, role, profile_id FROM users WHERE email = $1', [email]);
        if (result.rows.length === 0) {
            throw new Error('Invalid email or password');
        }
        const row = result.rows[0];
        const valid = await bcryptjs_1.default.compare(password, row.password_hash);
        if (!valid) {
            throw new Error('Invalid email or password');
        }
        // Fetch name from the profile table
        const profileTable = row.role === 'landlord' ? 'landlords' : 'tenants';
        const profileResult = await this.pool.query(`SELECT name FROM ${profileTable} WHERE id = $1`, [row.profile_id]);
        const name = profileResult.rows[0]?.name ?? '';
        const user = {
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
    verifyToken(token) {
        try {
            return jsonwebtoken_1.default.verify(token, this.config.jwtSecret);
        }
        catch {
            throw new Error('Invalid or expired token');
        }
    }
    generateToken(user) {
        const payload = {
            userId: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            profileId: user.profileId,
        };
        return jsonwebtoken_1.default.sign(payload, this.config.jwtSecret, { expiresIn: JWT_EXPIRY });
    }
}
exports.AuthService = AuthService;
//# sourceMappingURL=auth-service.js.map