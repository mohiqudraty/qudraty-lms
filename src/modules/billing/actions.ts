'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentSession } from '@/lib/auth';
import { okResponse, toErrorResult, type ApiEnvelope } from '@/lib/errors';
import {
  createCoupon,
  initiateCheckout,
  requestRefund,
} from './service';

export async function initiateCheckoutAction(input: unknown): Promise<
  ApiEnvelope<{
    paymentId: string;
    providerPaymentId: string | null;
    enrollmentId: string;
    enrollmentStatus: string;
    paymentStatus: string;
    grossAmountMinor: number;
    currency: string;
    checkoutUrl: string;
  }>
> {
  try {
    const session = await getCurrentSession();
    const res = await initiateCheckout(session, input);
    revalidatePath('/student');
    return okResponse({
      paymentId: res.paymentId,
      providerPaymentId: res.providerPaymentId,
      enrollmentId: res.enrollmentId,
      enrollmentStatus: res.enrollmentStatus,
      paymentStatus: res.paymentStatus,
      grossAmountMinor: res.totals.grossAmountMinor,
      currency: res.currency,
      checkoutUrl: res.checkoutUrl,
    });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function createCouponAction(
  input: unknown
): Promise<ApiEnvelope<{ couponId: string; code: string }>> {
  try {
    const session = await getCurrentSession();
    const coupon = await createCoupon(session, input);
    return okResponse({ couponId: coupon.id, code: coupon.code });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function requestRefundAction(
  input: unknown
): Promise<ApiEnvelope<{ enrollmentId: string; status: string }>> {
  try {
    const session = await getCurrentSession();
    const updated = await requestRefund(session, input);
    revalidatePath('/student');
    return okResponse({ enrollmentId: updated.id, status: updated.status });
  } catch (err) {
    return toErrorResult(err).body;
  }
}
