-- Migration: 002_wallets_table
-- Description: Add wallets table for custodial Stellar wallet management
-- Requirements: 4.1, 4.2, 4.3, 4.4

BEGIN;

CREATE TABLE wallets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  user_type user_type NOT NULL,
  public_key VARCHAR(56) NOT NULL UNIQUE,
  kms_key_id VARCHAR(255) NOT NULL,
  has_usdc_trustline BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_wallets_user_id_user_type ON wallets(user_id, user_type);
CREATE INDEX idx_wallets_public_key ON wallets(public_key);

COMMIT;
