import { Router } from 'express';
import type { Request, Response } from 'express';
import type { ServiceContainer } from './index';

/**
 * Recurring schedule routes: create and cancel recurring payments.
 * All responses use fiat-friendly language — no crypto terminology.
 *
 * Requirements: 6.1, 6.4
 */
export function createRecurringRoutes(services: ServiceContainer): Router {
  const router = Router();
  const { recurringService } = services;

  /**
   * POST /recurring — Create a recurring rent payment schedule.
   * Requirements: 6.1
   */
  router.post('/recurring', async (req: Request, res: Response) => {
    try {
      const { leaseId, tenantId, customerId, priceId, amount, paymentMethodId, dayOfMonth } = req.body;

      if (!leaseId || !tenantId || !customerId || !priceId || !amount || !paymentMethodId || !dayOfMonth) {
        res.status(400).json({
          error: 'Missing required fields: leaseId, tenantId, customerId, priceId, amount, paymentMethodId, dayOfMonth',
        });
        return;
      }

      const schedule = await recurringService.createSchedule({
        leaseId,
        tenantId,
        customerId,
        priceId,
        amount,
        paymentMethodId,
        dayOfMonth,
      });

      res.status(201).json({
        id: schedule.id,
        leaseId: schedule.leaseId,
        tenantId: schedule.tenantId,
        amount: schedule.amount,
        currency: 'USD',
        dayOfMonth: schedule.dayOfMonth,
        status: schedule.status,
        nextChargeDate: schedule.nextChargeDate,
        createdAt: schedule.createdAt,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create recurring schedule';
      res.status(500).json({ error: message });
    }
  });

  /**
   * DELETE /recurring/:id — Cancel a recurring schedule.
   * Requirements: 6.4
   */
  router.delete('/recurring/:id', async (req: Request, res: Response) => {
    try {
      const result = await recurringService.cancelSchedule(req.params.id);
      res.json({ id: req.params.id, status: result.status });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to cancel recurring schedule';
      res.status(500).json({ error: message });
    }
  });

  return router;
}
