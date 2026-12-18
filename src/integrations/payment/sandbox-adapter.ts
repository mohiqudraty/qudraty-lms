import { createHmac, timingSafeEqual } from 'crypto';
import type { PaymentCheckoutRequest, PaymentProvider } from '@/integrations';
import { logger } from '@/lib/logger';
import { StripePaymentAdapter } from './stripe-adapter';

const DEFAULT_SANDBOX_WEBHOOK_SECRET = 'qudraty-sandbox-webhook-secret-dev-only';

export function getWebhookSecret(): string {
  return process.env.PAYMENT_WEBHOOK_SECRET || DEFAULT_SANDBOX_WEBHOOK_SECRET;
}

export function signWebhookPayload(rawBody: string, secret = getWebhookSecret()): string {
  return createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
}

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret = getWebhookSecret()
): boolean {
  if (!signatureHeader) return false;
  const expected = signWebhookPayload(rawBody, secret);
  const providedBuf = Buffer.from(signatureHeader.trim(), 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Sandbox Payment Provider Adapter (NON-PRODUCTION).
 * Implements the PaymentProvider contract for local development and automated tests.
 * Replace with a verified Stripe / SSLCommerz adapter when live credentials are configured.
 */
export class SandboxPaymentAdapter implements PaymentProvider {
  public readonly name = 'sandbox';

  async createCheckout(
    req: PaymentCheckoutRequest
  ): Promise<{ checkoutUrl: string; providerPaymentId: string }> {
    const providerPaymentId = `sbx_pay_${req.idempotencyKey.slice(0, 16)}_${Date.now().toString(36)}`;
    logger.info('Sandbox checkout session created (non-production)', {
      providerPaymentId,
      enrollmentId: req.enrollmentId,
      amountMinor: req.amountMinor,
      currency: req.currency,
    });
    return {
      providerPaymentId,
      checkoutUrl: `${req.successUrl}?providerPaymentId=${providerPaymentId}&sandbox=1`,
    };
  }

  async createRefund(input: {
    providerPaymentId: string;
    amountMinor: number;
    idempotencyKey: string;
  }): Promise<{ providerRefundId: string }> {
    const providerRefundId = `sbx_ref_${input.idempotencyKey.slice(0, 16)}_${Date.now().toString(36)}`;
    logger.info('Sandbox refund executed (non-production)', {
      providerRefundId,
      providerPaymentId: input.providerPaymentId,
      amountMinor: input.amountMinor,
    });
    return { providerRefundId };
  }
}

export function getPaymentProvider(): PaymentProvider {
  if (
    process.env.PAYMENT_PROVIDER === 'stripe' &&
    process.env.STRIPE_SECRET_KEY &&
    process.env.NODE_ENV !== 'test'
  ) {
    return new StripePaymentAdapter(process.env.STRIPE_SECRET_KEY);
  }
  return new SandboxPaymentAdapter();
}
