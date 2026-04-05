import { describe, it, expect } from 'vitest';
import { validateTransition, transitionPaymentStatus } from './payment-state-machine';
import type { PaymentStatus } from '@crypto-landlord/shared';

describe('payment-state-machine', () => {
  describe('validateTransition', () => {
    const validTransitions: [PaymentStatus, PaymentStatus][] = [
      ['initiated', 'processing'],
      ['initiated', 'failed'],
      ['processing', 'settled'],
      ['processing', 'failed'],
      ['settled', 'paid_out'],
      ['settled', 'failed'],
      ['failed', 'refunding'],
      ['refunding', 'refunded'],
    ];

    it.each(validTransitions)('allows %s → %s', (from, to) => {
      expect(validateTransition(from, to)).toBe(true);
    });

    const invalidTransitions: [PaymentStatus, PaymentStatus][] = [
      ['initiated', 'settled'],
      ['initiated', 'paid_out'],
      ['initiated', 'refunding'],
      ['processing', 'paid_out'],
      ['processing', 'refunding'],
      ['settled', 'processing'],
      ['paid_out', 'failed'],
      ['paid_out', 'initiated'],
      ['failed', 'processing'],
      ['refunding', 'failed'],
      ['refunded', 'initiated'],
    ];

    it.each(invalidTransitions)('rejects %s → %s', (from, to) => {
      expect(validateTransition(from, to)).toBe(false);
    });
  });

  describe('transitionPaymentStatus', () => {
    it('returns the new status on valid transition', () => {
      expect(transitionPaymentStatus('initiated', 'processing')).toBe('processing');
    });

    it('throws on invalid transition', () => {
      expect(() => transitionPaymentStatus('initiated', 'paid_out')).toThrow(
        'Invalid payment status transition: initiated → paid_out'
      );
    });
  });
});
