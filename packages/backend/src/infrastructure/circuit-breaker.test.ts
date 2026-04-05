import { describe, it, expect } from 'vitest';
import { CircuitBreaker, CircuitOpenError } from './circuit-breaker';

describe('CircuitBreaker', () => {
  it('passes calls through when closed', async () => {
    const cb = new CircuitBreaker({ name: 'test', minCalls: 2 });
    const result = await cb.exec(async () => 42);
    expect(result).toBe(42);
    expect(cb.getState()).toBe('closed');
  });

  it('opens after error threshold is exceeded', async () => {
    const cb = new CircuitBreaker({
      name: 'test',
      minCalls: 2,
      errorThreshold: 0.5,
      windowMs: 60_000,
    });

    // Two failures in a row → 100% error rate > 50% threshold
    const fail = () => cb.exec(async () => { throw new Error('boom'); });
    await expect(fail()).rejects.toThrow('boom');
    await expect(fail()).rejects.toThrow('boom');

    // Circuit should now be open
    expect(cb.getState()).toBe('open');
    await expect(cb.exec(async () => 1)).rejects.toThrow(CircuitOpenError);
  });

  it('transitions to half-open after reset timeout', async () => {
    const cb = new CircuitBreaker({
      name: 'test',
      minCalls: 1,
      errorThreshold: 0.5,
      resetTimeoutMs: 10, // very short for test
    });

    await expect(cb.exec(async () => { throw new Error('fail'); })).rejects.toThrow();
    expect(cb.getState()).toBe('open');

    // Wait for reset timeout
    await new Promise((r) => setTimeout(r, 20));

    // Next call should go through (half-open probe)
    const result = await cb.exec(async () => 'ok');
    expect(result).toBe('ok');
    expect(cb.getState()).toBe('closed');
  });

  it('re-opens from half-open on failure', async () => {
    const cb = new CircuitBreaker({
      name: 'test',
      minCalls: 1,
      errorThreshold: 0.5,
      resetTimeoutMs: 10,
    });

    await expect(cb.exec(async () => { throw new Error('fail'); })).rejects.toThrow();
    await new Promise((r) => setTimeout(r, 20));

    // Half-open probe fails → back to open
    await expect(cb.exec(async () => { throw new Error('still broken'); })).rejects.toThrow('still broken');
    expect(cb.getState()).toBe('open');
  });

  it('does not trip when below minCalls', async () => {
    const cb = new CircuitBreaker({
      name: 'test',
      minCalls: 5,
      errorThreshold: 0.5,
    });

    // 3 failures, but minCalls is 5 so breaker stays closed
    for (let i = 0; i < 3; i++) {
      await expect(cb.exec(async () => { throw new Error('fail'); })).rejects.toThrow();
    }
    expect(cb.getState()).toBe('closed');
  });

  it('reset() clears state', async () => {
    const cb = new CircuitBreaker({ name: 'test', minCalls: 1, errorThreshold: 0.5 });
    await expect(cb.exec(async () => { throw new Error('fail'); })).rejects.toThrow();
    expect(cb.getState()).toBe('open');

    cb.reset();
    expect(cb.getState()).toBe('closed');
    const result = await cb.exec(async () => 'works');
    expect(result).toBe('works');
  });
});
