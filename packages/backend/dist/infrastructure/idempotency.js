"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateIdempotencyKey = generateIdempotencyKey;
const crypto_1 = require("crypto");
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
function generateIdempotencyKey(paymentId, stage) {
    return (0, crypto_1.createHash)('sha256')
        .update(`${paymentId}:${stage}`)
        .digest('hex');
}
//# sourceMappingURL=idempotency.js.map