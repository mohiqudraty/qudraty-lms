import type { PaymentCheckoutRequest, PaymentProvider } from '@/integrations';
import { logger } from '@/lib/logger';

export class StripePaymentAdapter implements PaymentProvider {
  public readonly name = 'stripe';

  constructor(private readonly secretKey: string) {}

  async createCheckout(
    req: PaymentCheckoutRequest,
  ): Promise<{ checkoutUrl: string; providerPaymentId: string }> {
    const params = new URLSearchParams();
    params.set('mode', 'payment');
    params.set('success_url', `${req.successUrl}?session_id={CHECKOUT_SESSION_ID}`);
    params.set('cancel_url', req.cancelUrl);
    params.set('client_reference_id', req.enrollmentId);
    params.set('metadata[enrollmentId]', req.enrollmentId);
    params.set('line_items[0][quantity]', '1');
    params.set('line_items[0][price_data][currency]', req.currency.toLowerCase());
    params.set('line_items[0][price_data][unit_amount]', String(req.amountMinor));
    params.set('line_items[0][price_data][product_data][name]', 'Qudraty LMS Course Enrollment');

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': req.idempotencyKey,
      },
      body: params.toString(),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => 'Stripe API error');
      logger.error('Stripe checkout session creation failed', {
        status: res.status,
        enrollmentId: req.enrollmentId,
        error: errText.slice(0, 300),
      });
      throw new Error(`Stripe checkout creation failed (${res.status})`);
    }

    const session = (await res.json()) as { id: string; url?: string };
    logger.info('Stripe Checkout Session created', {
      providerPaymentId: session.id,
      enrollmentId: req.enrollmentId,
      amountMinor: req.amountMinor,
      currency: req.currency,
    });

    return {
      providerPaymentId: session.id,
      checkoutUrl: session.url ?? req.successUrl,
    };
  }

  async createRefund(input: {
    providerPaymentId: string;
    amountMinor: number;
    idempotencyKey: string;
  }): Promise<{ providerRefundId: string }> {
    const params = new URLSearchParams();
    params.set('payment_intent', input.providerPaymentId);
    params.set('amount', String(input.amountMinor));

    const res = await fetch('https://api.stripe.com/v1/refunds', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': input.idempotencyKey,
      },
      body: params.toString(),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => 'Stripe refund error');
      logger.error('Stripe refund creation failed', {
        status: res.status,
        error: errText.slice(0, 300),
      });
      throw new Error(`Stripe refund failed (${res.status})`);
    }

    const refund = (await res.json()) as { id: string };
    return { providerRefundId: refund.id };
  }
}
