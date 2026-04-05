"use strict";
/**
 * Generic circuit breaker that wraps async functions.
 *
 * Opens the circuit when the error rate exceeds a threshold within a
 * rolling time window. While open, calls are rejected immediately with
 * a CircuitOpenError so callers can queue work instead of attempting it.
 *
 * Requirements: 2.4, 2.5
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CircuitBreaker = exports.CircuitOpenError = void 0;
class CircuitOpenError extends Error {
    serviceName;
    constructor(serviceName) {
        super(`Circuit open for ${serviceName} — request queued`);
        this.serviceName = serviceName;
        this.name = 'CircuitOpenError';
    }
}
exports.CircuitOpenError = CircuitOpenError;
class CircuitBreaker {
    name;
    state = 'closed';
    windowMs;
    errorThreshold;
    minCalls;
    resetTimeoutMs;
    records = [];
    openedAt = 0;
    constructor(opts) {
        this.name = opts.name;
        this.windowMs = opts.windowMs ?? 5 * 60 * 1000;
        this.errorThreshold = opts.errorThreshold ?? 0.5;
        this.minCalls = opts.minCalls ?? 5;
        this.resetTimeoutMs = opts.resetTimeoutMs ?? 30_000;
    }
    /** Current circuit state. */
    getState() {
        return this.state;
    }
    /**
     * Execute `fn` through the circuit breaker.
     * Throws CircuitOpenError when the circuit is open.
     */
    async exec(fn) {
        this.pruneOldRecords();
        if (this.state === 'open') {
            if (Date.now() - this.openedAt >= this.resetTimeoutMs) {
                this.state = 'half-open';
            }
            else {
                throw new CircuitOpenError(this.name);
            }
        }
        try {
            const result = await fn();
            this.recordCall(true);
            if (this.state === 'half-open') {
                this.state = 'closed';
            }
            return result;
        }
        catch (err) {
            this.recordCall(false);
            if (this.state === 'half-open') {
                this.trip();
            }
            else {
                this.evaluateThreshold();
            }
            throw err;
        }
    }
    /** Force-reset the breaker to closed (useful in tests). */
    reset() {
        this.state = 'closed';
        this.records = [];
        this.openedAt = 0;
    }
    // ── internals ───────────────────────────────────────────────────
    recordCall(success) {
        this.records.push({ timestamp: Date.now(), success });
    }
    pruneOldRecords() {
        const cutoff = Date.now() - this.windowMs;
        this.records = this.records.filter((r) => r.timestamp >= cutoff);
    }
    evaluateThreshold() {
        if (this.records.length < this.minCalls)
            return;
        const failures = this.records.filter((r) => !r.success).length;
        if (failures / this.records.length > this.errorThreshold) {
            this.trip();
        }
    }
    trip() {
        this.state = 'open';
        this.openedAt = Date.now();
    }
}
exports.CircuitBreaker = CircuitBreaker;
//# sourceMappingURL=circuit-breaker.js.map