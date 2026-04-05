"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateTransition = validateTransition;
exports.transitionPaymentStatus = transitionPaymentStatus;
/**
 * Valid payment status transitions.
 *
 * Happy path: initiated → processing → settled → paid_out
 * Failure:    initiated|processing|settled → failed
 * Refund:     failed → refunding → refunded
 */
const VALID_TRANSITIONS = {
    initiated: ['processing', 'failed'],
    processing: ['settled', 'failed'],
    settled: ['paid_out', 'failed'],
    paid_out: [],
    failed: ['refunding'],
    refunding: ['refunded'],
    refunded: [],
};
function validateTransition(from, to) {
    return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}
function transitionPaymentStatus(from, to) {
    if (!validateTransition(from, to)) {
        throw new Error(`Invalid payment status transition: ${from} → ${to}`);
    }
    return to;
}
//# sourceMappingURL=payment-state-machine.js.map