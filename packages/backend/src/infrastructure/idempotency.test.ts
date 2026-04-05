import { describe, it, expect } from 'vitest';
import { generateIdempotencyKey, type PipelineStage } from './idempotency';

describe('generateIdempotencyKey', () => {
  it('returns a deterministic hex string', () => {
    const key1 = generateIdempotencyKey('pay-123', 'circle_mint');
    const key2 = generateIdempotencyKey('pay-123', 'circle_mint');
    expect(key1).toBe(key2);
    expect(key1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('produces different keys for different stages', () => {
    const a = generateIdempotencyKey('pay-123', 'circle_mint');
    const b = generateIdempotencyKey('pay-123', 'circle_transfer');
    expect(a).not.toBe(b);
  });

  it('produces different keys for different payment IDs', () => {
    const a = generateIdempotencyKey('pay-1', 'circle_mint');
    const b = generateIdempotencyKey('pay-2', 'circle_mint');
    expect(a).not.toBe(b);
  });

  it('covers all pipeline stages without error', () => {
    const stages: PipelineStage[] = [
      'stripe_payment_intent',
      'stripe_refund',
      'circle_mint',
      'circle_transfer',
      'circle_redeem',
      'circle_payout',
    ];
    const keys = stages.map((s) => generateIdempotencyKey('pay-x', s));
    // All unique
    expect(new Set(keys).size).toBe(stages.length);
  });
});
