-- Migration: 003_users_auth
-- Description: Add users table for authentication (email/password/JWT)
-- Links to landlords/tenants tables via profile_id + role

BEGIN;

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role user_type NOT NULL,  -- 'tenant' or 'landlord'
  profile_id UUID,          -- FK to landlords.id or tenants.id based on role
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_profile_id ON users(profile_id);

COMMIT;
