import { z } from 'zod';

export const createCouponSchema = z.object({
  workspaceId: z.string().min(1).nullable().optional(),
  code: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .transform((v) => v.toUpperCase()),
  discountType: z.enum(['PERCENT', 'FIXED_MINOR']),
  discountValue: z.number().int().min(1),
  maxRedemptions: z.number().int().min(1).nullable().optional(),
  validFrom: z.coerce.date().optional(),
  validUntil: z.coerce.date().nullable().optional(),
});

export const initiateCheckoutSchema = z.object({
  offeringId: z.string().min(1),
  bookingSlotId: z.string().min(1).optional().nullable(),
  couponCode: z.string().trim().max(40).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120),
  taxRateBps: z.number().int().min(0).max(5000).optional(),
});

export const paymentWebhookPayloadSchema = z.object({
  externalEventId: z.string().min(4),
  eventType: z.enum(['payment.succeeded', 'payment.failed']),
  providerPaymentId: z.string().min(4),
  gatewayFeeMinor: z.number().int().min(0).optional().default(0),
});

export const requestRefundSchema = z.object({
  enrollmentId: z.string().min(1),
  reason: z.string().trim().min(5).max(500),
});

export const executeRefundSchema = z.object({
  paymentId: z.string().min(1),
  amountMinor: z.number().int().min(1),
  reason: z.string().trim().min(3).max(500),
  idempotencyKey: z.string().trim().min(8).max(120),
});
