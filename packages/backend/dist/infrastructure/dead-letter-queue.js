"use strict";
/**
 * BullMQ dead letter queue setup and daily reconciliation job.
 *
 * - Failed jobs that exhaust retries are moved to a dead letter queue.
 * - An operator alert fires on each dead letter entry.
 * - A daily scheduled job identifies stuck payments.
 *
 * Requirements: 2.5, 8.3
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECONCILIATION_JOB = exports.DLQ_NAME = void 0;
exports.moveToDeadLetterQueue = moveToDeadLetterQueue;
exports.setupDeadLetterQueue = setupDeadLetterQueue;
const bullmq_1 = require("bullmq");
/** Name constants for the queues. */
exports.DLQ_NAME = 'payment-dlq';
exports.RECONCILIATION_JOB = 'daily-reconciliation';
/**
 * Move a failed job's data into the dead letter queue and alert the operator.
 *
 * Call this from your main worker's `failed` event handler when
 * `job.attemptsMade >= job.opts.attempts`.
 */
async function moveToDeadLetterQueue(dlq, job, alertSender, operatorId) {
    await dlq.add('dead-letter', {
        originalJobId: job.id,
        originalQueue: job.queueName,
        data: job.data,
        failedReason: job.failedReason ?? 'unknown',
        failedAt: new Date().toISOString(),
    });
    await alertSender.sendEmail(operatorId, 'dead-letter-alert', {
        subject: `Dead letter: job ${job.id} from ${job.queueName}`,
        jobId: job.id,
        queue: job.queueName,
        reason: job.failedReason ?? 'unknown',
    });
}
/**
 * Create the dead letter queue and the daily reconciliation worker.
 *
 * Returns the DLQ queue instance and a cleanup function to shut
 * everything down gracefully.
 */
function setupDeadLetterQueue(pool, alertSender, opts) {
    const { connection, operatorId, stuckThresholdMs = 60 * 60 * 1000 } = opts;
    const dlq = new bullmq_1.Queue(exports.DLQ_NAME, { connection });
    // Schedule the daily reconciliation job (repeats every 24 h).
    // BullMQ deduplicates by job name so this is safe to call on startup.
    void dlq.add(exports.RECONCILIATION_JOB, {}, { repeat: { every: 24 * 60 * 60 * 1000 }, jobId: exports.RECONCILIATION_JOB });
    const reconciliationWorker = new bullmq_1.Worker(exports.DLQ_NAME, async (job) => {
        if (job.name !== exports.RECONCILIATION_JOB)
            return;
        await identifyStuckPayments(pool, alertSender, operatorId, stuckThresholdMs);
    }, { connection });
    const cleanup = async () => {
        await reconciliationWorker.close();
        await dlq.close();
    };
    return { dlq, reconciliationWorker, cleanup };
}
/**
 * Query for payments that have been in a non-terminal status for longer
 * than the configured threshold and alert the operator.
 */
async function identifyStuckPayments(pool, alertSender, operatorId, thresholdMs) {
    const cutoff = new Date(Date.now() - thresholdMs);
    const { rows } = await pool.query(`SELECT id, status, updated_at
     FROM payment_records
     WHERE status NOT IN ('paid_out', 'failed', 'refunded')
       AND updated_at < $1
     ORDER BY updated_at ASC`, [cutoff]);
    if (rows.length === 0)
        return;
    await alertSender.sendEmail(operatorId, 'stuck-payments-alert', {
        subject: `${rows.length} stuck payment(s) detected`,
        count: rows.length,
        payments: rows.map((r) => ({
            id: r.id,
            status: r.status,
            lastUpdate: r.updated_at,
        })),
    });
}
//# sourceMappingURL=dead-letter-queue.js.map