import { describe, it, expect, vi } from 'vitest';
import { moveToDeadLetterQueue, type OperatorAlertSender } from './dead-letter-queue';

describe('moveToDeadLetterQueue', () => {
  it('adds job data to the DLQ and alerts the operator', async () => {
    const addFn = vi.fn().mockResolvedValue(undefined);
    const dlq = { add: addFn } as any;

    const alertSender: OperatorAlertSender = {
      sendEmail: vi.fn().mockResolvedValue(undefined),
    };

    const job = {
      id: 'job-1',
      queueName: 'settlement',
      data: { paymentId: 'pay-42' },
      failedReason: 'Stellar timeout',
    } as any;

    await moveToDeadLetterQueue(dlq, job, alertSender, 'operator-1');

    expect(addFn).toHaveBeenCalledOnce();
    const [name, data] = addFn.mock.calls[0];
    expect(name).toBe('dead-letter');
    expect(data.originalJobId).toBe('job-1');
    expect(data.originalQueue).toBe('settlement');
    expect(data.failedReason).toBe('Stellar timeout');

    expect(alertSender.sendEmail).toHaveBeenCalledWith(
      'operator-1',
      'dead-letter-alert',
      expect.objectContaining({ jobId: 'job-1', queue: 'settlement' }),
    );
  });

  it('uses "unknown" when failedReason is null', async () => {
    const addFn = vi.fn().mockResolvedValue(undefined);
    const dlq = { add: addFn } as any;
    const alertSender: OperatorAlertSender = {
      sendEmail: vi.fn().mockResolvedValue(undefined),
    };

    const job = {
      id: 'job-2',
      queueName: 'settlement',
      data: {},
      failedReason: null,
    } as any;

    await moveToDeadLetterQueue(dlq, job, alertSender, 'op');

    const [, data] = addFn.mock.calls[0];
    expect(data.failedReason).toBe('unknown');
  });
});
