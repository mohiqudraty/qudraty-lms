import { NextRequest, NextResponse } from 'next/server';
import { signWebhookPayload } from '@/integrations/payment/sandbox-adapter';
import { verifyStripeWebhookSignature } from '@/integrations/payment/stripe-adapter';
import { AppError, okResponse, toErrorResult } from '@/lib/errors';
import { handlePaymentWebhook } from '@/modules/billing/service';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  try {
    const { provider } = await context.params;
    const rawBody = await request.text();

    // Native Stripe Webhook verification & event translation
    if (provider === 'stripe' && request.headers.has('stripe-signature')) {
      const stripeSig = request.headers.get('stripe-signature');
      const secret = process.env.STRIPE_WEBHOOK_SECRET;
      if (!verifyStripeWebhookSignature(rawBody, stripeSig, secret)) {
        throw new AppError('BAD_REQUEST', 'Invalid Stripe webhook signature.', 400);
      }

      const stripeEvent = JSON.parse(rawBody) as {
        id: string;
        type: string;
        data?: { object?: { id?: string; amount_total?: number } };
      };

      const providerPaymentId = stripeEvent.data?.object?.id;
      let canonicalType: 'payment.succeeded' | 'payment.failed' | null = null;
      if (stripeEvent.type === 'checkout.session.completed') {
        canonicalType = 'payment.succeeded';
      } else if (
        stripeEvent.type === 'checkout.session.expired' ||
        stripeEvent.type === 'payment_intent.payment_failed'
      ) {
        canonicalType = 'payment.failed';
      }

      if (!canonicalType || !providerPaymentId) {
        return NextResponse.json(
          okResponse({ ignored: true, stripeEventType: stripeEvent.type }),
          { status: 200 },
        );
      }

      const canonicalRaw = JSON.stringify({
        eventId: stripeEvent.id,
        type: canonicalType,
        providerPaymentId,
        amountMinor: stripeEvent.data?.object?.amount_total,
      });

      const result = await handlePaymentWebhook({
        provider: 'stripe',
        rawBody: canonicalRaw,
        signatureHeader: signWebhookPayload(canonicalRaw),
      });
      return NextResponse.json(okResponse(result), { status: 200 });
    }

    const signatureHeader = request.headers.get('x-qudraty-signature');
    const result = await handlePaymentWebhook({
      provider,
      rawBody,
      signatureHeader,
    });

    return NextResponse.json(okResponse(result), { status: 200 });
  } catch (err) {
    const { status, body } = toErrorResult(err);
    return NextResponse.json(body, { status });
  }
}
