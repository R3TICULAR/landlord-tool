import { createHash } from 'crypto';

/**
 * Pipeline stage names used as part of idempotency key derivation.
 * Each stage maps to a specific external API call (Stripe or Circle).
 *
 * Requirements: 2.4, 9.1, 9.2
 */
export type PipelineStage =
  | 'stripe_payment_intent'
  | 'stripe_refund'
  | 'circle_mint'
  | 'circle_transfer'
  | 'circle_redeem'
  | 'circle_payout';

/**
 * Derive a deterministic idempotency key from a PaymentRecord ID and
 * pipeline stage name. The same (paymentId, stage) pair always produces
 * the same key, ensuring retries don't create duplicate charges, mints,
 * or payouts.
 *
 * Keys are SHA-256 hashes truncated to 64 hex chars — safe for use as
 * Stripe idempotency keys and Circle X-Request-Id headers.
 *
 * Requirements: 2.4, 9.1, 9.2
 */
export function generateIdempotencyKey(
  paymentId: string,
  stage: PipelineStage,
): string {
  return createHash('sha256')
    .update(`${paymentId}:${stage}`)
    .digest('hex');
}
