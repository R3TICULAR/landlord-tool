import type Stripe from 'stripe';
/**
 * StripeGateway wraps all Stripe API interactions: payment intents,
 * subscriptions, Connect accounts, and webhook verification.
 *
 * Accepts a Stripe instance in its constructor so callers can inject
 * test-mode or live-mode clients.
 */
export declare class StripeGateway {
    private stripe;
    private webhookSecret;
    constructor(stripe: Stripe, webhookSecret: string);
    createPaymentIntent(params: {
        amount: number;
        currency: 'usd';
        paymentMethodId: string;
        tenantId: string;
        metadata: Record<string, string>;
    }): Promise<{
        intentId: string;
        clientSecret: string;
        status: string;
    }>;
    confirmPaymentIntent(intentId: string): Promise<{
        status: string;
    }>;
    refundPayment(intentId: string, amount?: number): Promise<{
        refundId: string;
        status: string;
    }>;
    createSubscription(params: {
        customerId: string;
        priceId: string;
        paymentMethodId: string;
        billingAnchorDay: number;
    }): Promise<{
        subscriptionId: string;
        status: string;
    }>;
    cancelSubscription(subscriptionId: string): Promise<{
        status: string;
    }>;
    retryInvoice(invoiceId: string): Promise<{
        status: string;
    }>;
    createConnectAccount(landlordId: string, params: {
        email: string;
        country: string;
    }): Promise<{
        accountId: string;
        onboardingUrl: string;
    }>;
    getAccountStatus(accountId: string): Promise<{
        verified: boolean;
        payoutsEnabled: boolean;
    }>;
    verifyWebhookSignature(payload: Buffer, signature: string): boolean;
}
