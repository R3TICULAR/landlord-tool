/**
 * BullMQ dead letter queue setup and daily reconciliation job.
 *
 * - Failed jobs that exhaust retries are moved to a dead letter queue.
 * - An operator alert fires on each dead letter entry.
 * - A daily scheduled job identifies stuck payments.
 *
 * Requirements: 2.5, 8.3
 */
import { Queue, Worker, type Job } from 'bullmq';
import type { Pool } from 'pg';
/**
 * Minimal interface for sending operator alerts.
 * Keeps this module decoupled from the full NotificationService.
 */
export interface OperatorAlertSender {
    sendEmail(userId: string, template: string, data: Record<string, unknown>): Promise<void>;
}
export interface DeadLetterQueueOptions {
    /** Redis connection config passed to BullMQ. */
    connection: {
        host: string;
        port: number;
    };
    /** Operator user ID that receives alerts. */
    operatorId: string;
    /** Payments stuck longer than this (ms) are flagged. Default 1 hour. */
    stuckThresholdMs?: number;
}
/** Name constants for the queues. */
export declare const DLQ_NAME = "payment-dlq";
export declare const RECONCILIATION_JOB = "daily-reconciliation";
/**
 * Move a failed job's data into the dead letter queue and alert the operator.
 *
 * Call this from your main worker's `failed` event handler when
 * `job.attemptsMade >= job.opts.attempts`.
 */
export declare function moveToDeadLetterQueue(dlq: Queue, job: Job, alertSender: OperatorAlertSender, operatorId: string): Promise<void>;
/**
 * Create the dead letter queue and the daily reconciliation worker.
 *
 * Returns the DLQ queue instance and a cleanup function to shut
 * everything down gracefully.
 */
export declare function setupDeadLetterQueue(pool: Pool, alertSender: OperatorAlertSender, opts: DeadLetterQueueOptions): {
    dlq: Queue;
    reconciliationWorker: Worker;
    cleanup: () => Promise<void>;
};
