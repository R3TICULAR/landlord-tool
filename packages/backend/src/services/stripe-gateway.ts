import type Stripe from 'stripe';

/**
 * StripeGateway wraps all Stripe API interactions: payment intents,
 * subscriptions, Connect accounts, and webhook verification.
 *
 * Accepts a Stripe instance in its constructor so callers can inject
 * test-mode or live-mode clients.
 */
export class StripeGateway {
  private stripe: Stripe;
  private webhookSecret: string;

  constructor(stripe: Stripe, webhookSecret: string) {
    this.stripe = stripe;
    this.webhookSecret = webhookSecret;
  }

  // ── Payment Collection ──────────────────────────────────────────

  async createPaymentIntent(params: {
    amount: number;
    currency: 'usd';
    paymentMethodId: string;
    tenantId: string;
    metadata: Record<string, string>;
  }): Promise<{ intentId: string; clientSecret: string; status: string }> {
    const intent = await this.stripe.paymentIntents.create({
      amount: params.amount,
      currency: params.currency,
      payment_method: params.paymentMethodId,
      metadata: {
        tenantId: params.tenantId,
        ...params.metadata,
      },
    });

    return {
      intentId: intent.id,
      clientSecret: intent.client_secret ?? '',
      status: intent.status,
    };
  }

  async confirmPaymentIntent(
    intentId: string,
  ): Promise<{ status: string }> {
    const intent = await this.stripe.paymentIntents.confirm(intentId);
    return { status: intent.status };
  }

  async refundPayment(
    intentId: string,
    amount?: number,
  ): Promise<{ refundId: string; status: string }> {
    const refund = await this.stripe.refunds.create({
      payment_intent: intentId,
      ...(amount !== undefined ? { amount } : {}),
    });

    return {
      refundId: refund.id,
      status: refund.status ?? 'unknown',
    };
  }

  // ── Recurring Billing ───────────────────────────────────────────

  async createSubscription(params: {
    customerId: string;
    priceId: string;
    paymentMethodId: string;
    billingAnchorDay: number;
  }): Promise<{ subscriptionId: string; status: string }> {
    const subscription = await this.stripe.subscriptions.create({
      customer: params.customerId,
      items: [{ price: params.priceId }],
      default_payment_method: params.paymentMethodId,
      billing_cycle_anchor_config: {
        day_of_month: params.billingAnchorDay,
      },
    });

    return {
      subscriptionId: subscription.id,
      status: subscription.status,
    };
  }

  async cancelSubscription(
    subscriptionId: string,
  ): Promise<{ status: string }> {
    const subscription =
      await this.stripe.subscriptions.cancel(subscriptionId);
    return { status: subscription.status };
  }

  async retryInvoice(
    invoiceId: string,
  ): Promise<{ status: string }> {
    const invoice = await this.stripe.invoices.pay(invoiceId);
    return { status: invoice.status ?? 'unknown' };
  }

  // ── Connect (Landlord Onboarding) ──────────────────────────────

  async createConnectAccount(
    landlordId: string,
    params: { email: string; country: string },
  ): Promise<{ accountId: string; onboardingUrl: string }> {
    const account = await this.stripe.accounts.create({
      type: 'express',
      email: params.email,
      country: params.country,
      metadata: { landlordId },
    });

    const accountLink = await this.stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${process.env.APP_URL ?? 'http://localhost:3000'}/onboarding/refresh`,
      return_url: `${process.env.APP_URL ?? 'http://localhost:3000'}/onboarding/complete`,
      type: 'account_onboarding',
    });

    return {
      accountId: account.id,
      onboardingUrl: accountLink.url,
    };
  }

  async getAccountStatus(
    accountId: string,
  ): Promise<{ verified: boolean; payoutsEnabled: boolean }> {
    const account = await this.stripe.accounts.retrieve(accountId);

    return {
      verified: account.details_submitted ?? false,
      payoutsEnabled: account.payouts_enabled ?? false,
    };
  }

  // ── Webhooks ────────────────────────────────────────────────────

  verifyWebhookSignature(payload: Buffer, signature: string): boolean {
    try {
      this.stripe.webhooks.constructEvent(
        payload,
        signature,
        this.webhookSecret,
      );
      return true;
    } catch {
      return false;
    }
  }
}
