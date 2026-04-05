/**
 * Generic circuit breaker that wraps async functions.
 *
 * Opens the circuit when the error rate exceeds a threshold within a
 * rolling time window. While open, calls are rejected immediately with
 * a CircuitOpenError so callers can queue work instead of attempting it.
 *
 * Requirements: 2.4, 2.5
 */

export class CircuitOpenError extends Error {
  constructor(public readonly serviceName: string) {
    super(`Circuit open for ${serviceName} — request queued`);
    this.name = 'CircuitOpenError';
  }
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

interface CallRecord {
  timestamp: number;
  success: boolean;
}

export class CircuitBreaker {
  readonly name: string;
  private state: CircuitState = 'closed';
  private readonly windowMs: number;
  private readonly errorThreshold: number;
  private readonly minCalls: number;
  private readonly resetTimeoutMs: number;
  private records: CallRecord[] = [];
  private openedAt = 0;

  constructor(opts: CircuitBreakerOptions) {
    this.name = opts.name;
    this.windowMs = opts.windowMs ?? 5 * 60 * 1000;
    this.errorThreshold = opts.errorThreshold ?? 0.5;
    this.minCalls = opts.minCalls ?? 5;
    this.resetTimeoutMs = opts.resetTimeoutMs ?? 30_000;
  }

  /** Current circuit state. */
  getState(): CircuitState {
    return this.state;
  }

  /**
   * Execute `fn` through the circuit breaker.
   * Throws CircuitOpenError when the circuit is open.
   */
  async exec<T>(fn: () => Promise<T>): Promise<T> {
    this.pruneOldRecords();

    if (this.state === 'open') {
      if (Date.now() - this.openedAt >= this.resetTimeoutMs) {
        this.state = 'half-open';
      } else {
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
    } catch (err) {
      this.recordCall(false);

      if (this.state === 'half-open') {
        this.trip();
      } else {
        this.evaluateThreshold();
      }

      throw err;
    }
  }

  /** Force-reset the breaker to closed (useful in tests). */
  reset(): void {
    this.state = 'closed';
    this.records = [];
    this.openedAt = 0;
  }

  // ── internals ───────────────────────────────────────────────────

  private recordCall(success: boolean): void {
    this.records.push({ timestamp: Date.now(), success });
  }

  private pruneOldRecords(): void {
    const cutoff = Date.now() - this.windowMs;
    this.records = this.records.filter((r) => r.timestamp >= cutoff);
  }

  private evaluateThreshold(): void {
    if (this.records.length < this.minCalls) return;

    const failures = this.records.filter((r) => !r.success).length;
    if (failures / this.records.length > this.errorThreshold) {
      this.trip();
    }
  }

  private trip(): void {
    this.state = 'open';
    this.openedAt = Date.now();
  }
}
