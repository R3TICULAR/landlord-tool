-- Migration: 001_initial_schema
-- Description: Initial database schema for crypto landlord payments system
-- Created: 2024-01-01
-- Requirements: 8.4, 12.7

BEGIN;

-- ============================================================================
-- ENUM TYPES
-- ============================================================================

CREATE TYPE payment_status AS ENUM (
  'initiated', 'processing', 'settled', 'paid_out',
  'failed', 'refunding', 'refunded'
);

CREATE TYPE lease_status AS ENUM ('active', 'cancelled');

CREATE TYPE recurring_schedule_status AS ENUM ('active', 'paused', 'cancelled');

CREATE TYPE late_fee_status AS ENUM ('applied', 'waived', 'paid');

CREATE TYPE late_fee_type AS ENUM ('fixed', 'percentage');

CREATE TYPE kyc_verification_status AS ENUM ('pending', 'verified', 'failed');

CREATE TYPE aml_alert_status AS ENUM ('pending_review', 'cleared', 'escalated');

CREATE TYPE user_type AS ENUM ('tenant', 'landlord');

-- ============================================================================
-- EXTENSION: uuid-ossp for UUID generation
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- TABLE: landlords
-- ============================================================================

CREATE TABLE landlords (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  stripe_connect_account_id VARCHAR(255),
  stellar_wallet_id VARCHAR(255),
  bank_account_id VARCHAR(255),
  kyc_verified BOOLEAN NOT NULL DEFAULT FALSE,
  sanctions_cleared BOOLEAN NOT NULL DEFAULT FALSE,
  payouts_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Soft-delete support
  deleted_at TIMESTAMPTZ
);

-- ============================================================================
-- TABLE: tenants
-- ============================================================================

CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  date_of_birth DATE NOT NULL,
  address TEXT NOT NULL,
  stellar_wallet_id VARCHAR(255),
  kyc_verified BOOLEAN NOT NULL DEFAULT FALSE,
  sanctions_cleared BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Soft-delete support
  deleted_at TIMESTAMPTZ
);

-- ============================================================================
-- TABLE: properties
-- ============================================================================

CREATE TABLE properties (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  landlord_id UUID NOT NULL REFERENCES landlords(id),
  address TEXT NOT NULL,
  invite_code VARCHAR(64) NOT NULL UNIQUE,
  grace_period_days INTEGER NOT NULL DEFAULT 5,
  late_fee_type late_fee_type NOT NULL DEFAULT 'fixed',
  late_fee_value INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- TABLE: leases
-- ============================================================================

CREATE TABLE leases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id UUID NOT NULL REFERENCES properties(id),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  landlord_id UUID NOT NULL REFERENCES landlords(id),
  rent_amount INTEGER NOT NULL,
  due_day INTEGER NOT NULL CHECK (due_day >= 1 AND due_day <= 28),
  recurring_schedule_id UUID,
  status lease_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- TABLE: payment_records
-- ============================================================================

CREATE TABLE payment_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  landlord_id UUID NOT NULL REFERENCES landlords(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  amount INTEGER NOT NULL,
  service_fee INTEGER NOT NULL,
  total_charged INTEGER NOT NULL,
  net_to_landlord INTEGER NOT NULL,
  status payment_status NOT NULL DEFAULT 'initiated',
  stripe_payment_intent_id VARCHAR(255),
  circle_mint_id VARCHAR(255),
  stellar_tx_hash VARCHAR(255),
  circle_redemption_id VARCHAR(255),
  circle_payout_id VARCHAR(255),
  fiat_to_usdc_rate NUMERIC(18, 8),
  usdc_to_fiat_rate NUMERIC(18, 8),
  refund_id VARCHAR(255),
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ,
  paid_out_at TIMESTAMPTZ
);

-- ============================================================================
-- TABLE: recurring_schedules
-- ============================================================================

CREATE TABLE recurring_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lease_id UUID NOT NULL REFERENCES leases(id),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  stripe_subscription_id VARCHAR(255) NOT NULL,
  stripe_price_id VARCHAR(255) NOT NULL,
  amount INTEGER NOT NULL,
  day_of_month INTEGER NOT NULL CHECK (day_of_month >= 1 AND day_of_month <= 28),
  status recurring_schedule_status NOT NULL DEFAULT 'active',
  next_charge_date TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- TABLE: late_fee_records
-- ============================================================================

CREATE TABLE late_fee_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  lease_id UUID NOT NULL REFERENCES leases(id),
  amount INTEGER NOT NULL,
  days_late INTEGER NOT NULL,
  status late_fee_status NOT NULL DEFAULT 'applied',
  waived_by UUID REFERENCES landlords(id),
  waived_at TIMESTAMPTZ,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

-- ============================================================================
-- TABLE: kyc_records
-- 7-year retention policy: Records must be retained for a minimum of 7 years
-- per financial record-keeping and KYC/AML compliance requirements (Req 12.7).
-- Implement scheduled cleanup for records older than 7 years from created_at.
-- ============================================================================

CREATE TABLE kyc_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  user_type user_type NOT NULL,
  document_type VARCHAR(100) NOT NULL,
  verification_status kyc_verification_status NOT NULL DEFAULT 'pending',
  failure_reasons TEXT[] NOT NULL DEFAULT '{}',
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE kyc_records IS 'KYC verification records. RETENTION POLICY: 7-year minimum retention required (Requirement 12.7). Do not delete records less than 7 years old.';

-- ============================================================================
-- TABLE: aml_alerts
-- 7-year retention policy: Records must be retained for a minimum of 7 years
-- per financial record-keeping and AML compliance requirements (Req 12.7).
-- Implement scheduled cleanup for records older than 7 years from created_at.
-- ============================================================================

CREATE TABLE aml_alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payment_id UUID NOT NULL REFERENCES payment_records(id),
  user_id UUID NOT NULL,
  alert_type VARCHAR(100) NOT NULL,
  reason TEXT NOT NULL,
  status aml_alert_status NOT NULL DEFAULT 'pending_review',
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE aml_alerts IS 'AML alert records. RETENTION POLICY: 7-year minimum retention required (Requirement 12.7). Do not delete records less than 7 years old.';

-- ============================================================================
-- INDEXES
-- ============================================================================

-- landlords
CREATE INDEX idx_landlords_created_at ON landlords(created_at);
CREATE INDEX idx_landlords_deleted_at ON landlords(deleted_at) WHERE deleted_at IS NOT NULL;

-- tenants
CREATE INDEX idx_tenants_created_at ON tenants(created_at);
CREATE INDEX idx_tenants_deleted_at ON tenants(deleted_at) WHERE deleted_at IS NOT NULL;

-- properties
CREATE INDEX idx_properties_landlord_id ON properties(landlord_id);
CREATE INDEX idx_properties_created_at ON properties(created_at);

-- leases
CREATE INDEX idx_leases_property_id ON leases(property_id);
CREATE INDEX idx_leases_tenant_id ON leases(tenant_id);
CREATE INDEX idx_leases_landlord_id ON leases(landlord_id);
CREATE INDEX idx_leases_status ON leases(status);
CREATE INDEX idx_leases_created_at ON leases(created_at);

-- payment_records
CREATE INDEX idx_payment_records_tenant_id ON payment_records(tenant_id);
CREATE INDEX idx_payment_records_landlord_id ON payment_records(landlord_id);
CREATE INDEX idx_payment_records_property_id ON payment_records(property_id);
CREATE INDEX idx_payment_records_status ON payment_records(status);
CREATE INDEX idx_payment_records_created_at ON payment_records(created_at);

-- recurring_schedules
CREATE INDEX idx_recurring_schedules_lease_id ON recurring_schedules(lease_id);
CREATE INDEX idx_recurring_schedules_tenant_id ON recurring_schedules(tenant_id);
CREATE INDEX idx_recurring_schedules_status ON recurring_schedules(status);
CREATE INDEX idx_recurring_schedules_created_at ON recurring_schedules(created_at);

-- late_fee_records
CREATE INDEX idx_late_fee_records_tenant_id ON late_fee_records(tenant_id);
CREATE INDEX idx_late_fee_records_property_id ON late_fee_records(property_id);
CREATE INDEX idx_late_fee_records_lease_id ON late_fee_records(lease_id);
CREATE INDEX idx_late_fee_records_status ON late_fee_records(status);

-- kyc_records
CREATE INDEX idx_kyc_records_user_id ON kyc_records(user_id);
CREATE INDEX idx_kyc_records_verification_status ON kyc_records(verification_status);
CREATE INDEX idx_kyc_records_created_at ON kyc_records(created_at);

-- aml_alerts
CREATE INDEX idx_aml_alerts_payment_id ON aml_alerts(payment_id);
CREATE INDEX idx_aml_alerts_user_id ON aml_alerts(user_id);
CREATE INDEX idx_aml_alerts_status ON aml_alerts(status);
CREATE INDEX idx_aml_alerts_created_at ON aml_alerts(created_at);

-- Add foreign key for recurring_schedule_id on leases (deferred since table created after)
ALTER TABLE leases
  ADD CONSTRAINT fk_leases_recurring_schedule
  FOREIGN KEY (recurring_schedule_id) REFERENCES recurring_schedules(id);

COMMIT;
