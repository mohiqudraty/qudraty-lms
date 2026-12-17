import { NextRequest, NextResponse } from 'next/server';
import { okResponse, toErrorResult } from '@/lib/errors';
import { handlePaymentWebhook } from '@/modules/billing/service';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await context.params;
    const rawBody = await request.text();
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
