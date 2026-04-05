import type { PaymentStatus } from '@crypto-landlord/shared';

/**
 * Valid payment status transitions.
 *
 * Happy path: initiated → processing → settled → paid_out
 * Failure:    initiated|processing|settled → failed
 * Refund:     failed → refunding → refunded
 */
const VALID_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  initiated: ['processing', 'failed'],
  processing: ['settled', 'failed'],
  settled: ['paid_out', 'failed'],
  paid_out: [],
  failed: ['refunding'],
  refunding: ['refunded'],
  refunded: [],
};

export function validateTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionPaymentStatus(from: PaymentStatus, to: PaymentStatus): PaymentStatus {
  if (!validateTransition(from, to)) {
    throw new Error(`Invalid payment status transition: ${from} → ${to}`);
  }
  return to;
}
