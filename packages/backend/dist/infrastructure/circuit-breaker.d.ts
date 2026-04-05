/**
 * Generic circuit breaker that wraps async functions.
 *
 * Opens the circuit when the error rate exceeds a threshold within a
 * rolling time window. While open, calls are rejected immediately with
 * a CircuitOpenError so callers can queue work instead of attempting it.
 *
 * Requirements: 2.4, 2.5
 */
export declare class CircuitOpenError extends Error {
    readonly serviceName: string;
    constructor(serviceName: string);
}
export interface CircuitBreakerOptions {
    /** Human-readable name for logging / errors. */
    name: string;
    /** Rolling window size in ms. Default 5 minutes. */
    windowMs?: number;
    /** Error-rate threshold (0–1). Default 0.5 (50%). */
    errorThreshold?: number;
    /** Minimum number of calls in the window before the breaker can trip. */
    minCalls?: number;
    /** How long the circuit stays open before allowing a probe. Default 30 s. */
    resetTimeoutMs?: number;
}
type CircuitState = 'closed' | 'open' | 'half-open';
export declare class CircuitBreaker {
    readonly name: string;
    private state;
    private readonly windowMs;
    private readonly errorThreshold;
    private readonly minCalls;
    private readonly resetTimeoutMs;
    private records;
    private openedAt;
    constructor(opts: CircuitBreakerOptions);
    /** Current circuit state. */
    getState(): CircuitState;
    /**
     * Execute `fn` through the circuit breaker.
     * Throws CircuitOpenError when the circuit is open.
     */
    exec<T>(fn: () => Promise<T>): Promise<T>;
    /** Force-reset the breaker to closed (useful in tests). */
    reset(): void;
    private recordCall;
    private pruneOldRecords;
    private evaluateThreshold;
    private trip;
}
export {};
