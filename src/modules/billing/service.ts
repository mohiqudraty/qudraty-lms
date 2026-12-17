import { createHash } from 'crypto';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import type { AuthenticatedSession } from '@/lib/auth';
import { requireAuth, requirePlatformRole, requireWorkspacePermission } from '@/lib/authz';
import { AppError } from '@/lib/errors';
import { parseOrThrow } from '@/lib/validation';
import {
  getPaymentProvider,
  verifyWebhookSignature,
} from '@/integrations/payment/sandbox-adapter';
import {
  calculateCheckoutTotals,
  calculateCommissionSplit,
  calculateProportionalRefund,
} from './calculations';
import {
  createCouponSchema,
  executeRefundSchema,
  initiateCheckoutSchema,
  paymentWebhookPayloadSchema,
  requestRefundSchema,
} from './schemas';

const SEAT_HOLD_MS = 15 * 60 * 1000; // 15 minutes
const ESCROW_HOLD_MS = 7 * 24 * 60 * 60 * 1000; // 7 days default
const WAITLIST_OFFER_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function createCoupon(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(createCouponSchema, rawInput);
  if (input.workspaceId) {
    requireWorkspacePermission(session, input.workspaceId, 'workspace:settings:edit');
  } else {
    requirePlatformRole(session, ['FINANCE_ADMIN', 'SUPER_ADMIN']);
  }

  return db.coupon.create({
    data: {
      workspaceId: input.workspaceId ?? null,
      code: input.code,
      discountType: input.discountType,
      discountValue: input.discountValue,
      maxRedemptions: input.maxRedemptions ?? null,
      validFrom: input.validFrom ?? new Date(),
      validUntil: input.validUntil ?? null,
      isActive: true,
    },
  });
}

async function promoteNextWaitlistEntryTx(tx: Prisma.TransactionClient, offeringId: string) {
  const next = await tx.waitlistEntry.findFirst({
    where: { offeringId, status: 'WAITING' },
    orderBy: { position: 'asc' },
  });
  if (!next) return null;

  const promoted = await tx.waitlistEntry.update({
    where: { id: next.id },
    data: {
      status: 'OFFERED',
      offerExpiresAt: new Date(Date.now() + WAITLIST_OFFER_MS),
    },
  });

  await tx.notification.create({
    data: {
      userId: next.studentId,
      type: 'WAITLIST_SEAT_OFFERED',
      title: 'A seat opened in your waitlisted course!',
      body: 'You have 24 hours to claim your seat before it passes to the next learner.',
    },
  });

  return promoted;
}

/**
 * Initiates checkout idempotently with atomic PostgreSQL row locks:
 * - Prevents duplicate charges via Payment.idempotencyKey
 * - Prevents concurrent overbooking via FOR UPDATE on course_offerings / booking_slots
 * - Never marks a paid enrollment ACTIVE before signed backend webhook confirmation
 */
export async function initiateCheckout(session: AuthenticatedSession | null, rawInput: unknown) {
  const authed = requireAuth(session);
  const input = parseOrThrow(initiateCheckoutSchema, rawInput);

  // 1. Idempotency fast-path: if this exact payment request was already initiated, return it safely
  const existingPayment = await db.payment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { enrollment: true },
  });
  if (existingPayment) {
    if (existingPayment.enrollment.studentId !== authed.userId) {
      throw new AppError('FORBIDDEN', 'Idempotency key belongs to another user.', 403);
    }
    return {
      paymentId: existingPayment.id,
      providerPaymentId: existingPayment.providerPaymentId,
      enrollmentId: existingPayment.enrollmentId,
      enrollmentStatus: existingPayment.enrollment.status,
      paymentStatus: existingPayment.status,
      holdExpiresAt: existingPayment.enrollment.holdExpiresAt,
      totals: {
        listAmountMinor: existingPayment.listAmountMinor,
        discountMinor: existingPayment.discountMinor,
        taxMinor: existingPayment.taxMinor,
        grossAmountMinor: existingPayment.grossAmountMinor,
      },
      currency: existingPayment.currency,
      checkoutUrl: `/checkout/${existingPayment.enrollment.offeringId}?paymentId=${existingPayment.id}`,
      reusedIdempotent: true,
    };
  }

  // 2. Atomic reservation + pricing + payment initiation inside transaction
  const reserved = await db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      {
        id: string;
        course_id: string;
        workspace_id: string;
        instructor_id: string;
        label: string;
        delivery_mode: string;
        price_minor: number;
        currency: string;
        max_capacity: number | null;
        status: string;
      }[]
    >`
      SELECT id, course_id, workspace_id, instructor_id, label, delivery_mode,
             price_minor, currency, max_capacity, status
      FROM course_offerings
      WHERE id = ${input.offeringId}
      FOR UPDATE
    `;

    const offering = locked[0];
    if (!offering) throw new AppError('NOT_FOUND', 'Course offering not found.', 404);
    if (offering.instructor_id === authed.userId) {
      throw new AppError('FORBIDDEN', 'Instructors cannot purchase their own offering.', 403);
    }

    const now = new Date();
    // Expire stale holds inline
    await tx.enrollment.updateMany({
      where: {
        offeringId: offering.id,
        status: 'PENDING_PAYMENT',
        holdExpiresAt: { lte: now },
      },
      data: { status: 'EXPIRED' },
    });

    if (offering.status !== 'OPEN_FOR_ENROLLMENT' && offering.status !== 'FULL') {
      throw new AppError('INVALID_STATE', `Offering is not open (status: ${offering.status}).`, 409);
    }

    // Validate optional coupon
    let coupon: {
      id: string;
      workspaceId: string | null;
      discountType: string;
      discountValue: number;
    } | null = null;
    if (input.couponCode && input.couponCode.trim() !== '') {
      const code = input.couponCode.trim().toUpperCase();
      const found = await tx.coupon.findUnique({ where: { code } });
      if (
        !found ||
        !found.isActive ||
        found.validFrom > now ||
        (found.validUntil && found.validUntil < now) ||
        (found.maxRedemptions !== null && found.redeemedCount >= found.maxRedemptions) ||
        (found.workspaceId !== null && found.workspaceId !== offering.workspace_id)
      ) {
        throw new AppError('BAD_REQUEST', 'Coupon code is invalid or expired.', 400);
      }
      coupon = found;
    }

    const totals = calculateCheckoutTotals({
      listAmountMinor: offering.price_minor,
      discountType: (coupon?.discountType as 'PERCENT' | 'FIXED_MINOR' | undefined) ?? null,
      discountValue: coupon?.discountValue ?? null,
      taxRateBps: input.taxRateBps ?? 0,
    });

    // Lock 1-on-1 slot OR check group/cohort capacity
    let lockedSlot: { id: string; starts_at: Date; ends_at: Date } | null = null;
    if (offering.delivery_mode === 'ONE_TO_ONE') {
      if (!input.bookingSlotId) {
        throw new AppError('BAD_REQUEST', 'A bookingSlotId is required for ONE_TO_ONE checkout.', 400);
      }
      const slotRows = await tx.$queryRaw<
        { id: string; instructor_id: string; starts_at: Date; ends_at: Date; status: string; hold_expires_at: Date | null }[]
      >`
        SELECT id, instructor_id, starts_at, ends_at, status, hold_expires_at
        FROM booking_slots
        WHERE id = ${input.bookingSlotId}
        FOR UPDATE
      `;
      const slot = slotRows[0];
      if (!slot || slot.instructor_id !== offering.instructor_id) {
        throw new AppError('NOT_FOUND', 'Booking slot not found for this offering.', 404);
      }
      const slotHoldExpired =
        slot.status === 'HELD' && slot.hold_expires_at !== null && slot.hold_expires_at <= now;
      if (slot.status !== 'OPEN' && !slotHoldExpired) {
        throw new AppError('CAPACITY_EXHAUSTED', 'This 1-on-1 slot is no longer available.', 409);
      }
      lockedSlot = slot;
    } else {
      // Prevent duplicate active/pending enrollment
      const dup = await tx.enrollment.findFirst({
        where: {
          studentId: authed.userId,
          offeringId: offering.id,
          status: { in: ['ACTIVE', 'PENDING_PAYMENT'] },
        },
      });
      if (dup) {
        throw new AppError(
          'DUPLICATE_ENROLLMENT',
          'You already have an active or pending enrollment for this offering.',
          409
        );
      }

      const occupied = await tx.enrollment.count({
        where: {
          offeringId: offering.id,
          OR: [{ status: 'ACTIVE' }, { status: 'PENDING_PAYMENT', holdExpiresAt: { gt: now } }],
        },
      });
      if (offering.max_capacity !== null && occupied >= offering.max_capacity) {
        await tx.courseOffering.update({
          where: { id: offering.id },
          data: { status: 'FULL' },
        });
        throw new AppError('CAPACITY_EXHAUSTED', 'Offering has reached maximum capacity.', 409);
      }
    }

    const course = await tx.course.findUnique({
      where: { id: offering.course_id },
      select: { title: true },
    });

    const isFree = totals.grossAmountMinor === 0;
    const holdExpiresAt = isFree ? null : new Date(now.getTime() + SEAT_HOLD_MS);

    const enrollment = await tx.enrollment.create({
      data: {
        studentId: authed.userId,
        offeringId: offering.id,
        bookingSlotId: lockedSlot?.id ?? null,
        status: isFree ? 'ACTIVE' : 'PENDING_PAYMENT',
        holdExpiresAt,
        enrolledAt: isFree ? now : null,
        courseTitleSnapshot: course?.title ?? offering.label,
        offeringLabelSnapshot: offering.label,
      },
    });

    if (lockedSlot) {
      if (isFree) {
        await tx.session.create({
          data: {
            offeringId: offering.id,
            instructorId: offering.instructor_id,
            bookingSlotId: lockedSlot.id,
            title: `1-on-1: ${offering.label}`,
            startsAt: lockedSlot.starts_at,
            endsAt: lockedSlot.ends_at,
            status: 'SCHEDULED',
          },
        });
        await tx.bookingSlot.update({
          where: { id: lockedSlot.id },
          data: { status: 'BOOKED', holdExpiresAt: null },
        });
      } else {
        await tx.bookingSlot.update({
          where: { id: lockedSlot.id },
          data: { status: 'HELD', holdExpiresAt },
        });
      }
    } else if (offering.max_capacity !== null) {
      const nextOccupied = await tx.enrollment.count({
        where: {
          offeringId: offering.id,
          OR: [{ status: 'ACTIVE' }, { status: 'PENDING_PAYMENT', holdExpiresAt: { gt: now } }],
        },
      });
      if (nextOccupied >= offering.max_capacity) {
        await tx.courseOffering.update({
          where: { id: offering.id },
          data: { status: 'FULL' },
        });
      }
    }

    return {
      offering,
      enrollment,
      coupon,
      totals,
      isFree,
    };
  });

  // 3. Create Payment record (with Sandbox/Configured Provider)
  const provider = getPaymentProvider();
  const providerCheckout = reserved.isFree
    ? { providerPaymentId: `free_${reserved.enrollment.id}`, checkoutUrl: `/student` }
    : await provider.createCheckout({
        enrollmentId: reserved.enrollment.id,
        amountMinor: reserved.totals.grossAmountMinor,
        currency: reserved.offering.currency,
        idempotencyKey: input.idempotencyKey,
        successUrl: `/checkout/${reserved.offering.id}`,
        cancelUrl: `/catalog/${reserved.offering.course_id}`,
      });

  const payment = await db.payment.create({
    data: {
      enrollmentId: reserved.enrollment.id,
      couponId: reserved.coupon?.id ?? null,
      provider: provider.name,
      providerPaymentId: providerCheckout.providerPaymentId,
      idempotencyKey: input.idempotencyKey,
      currency: reserved.offering.currency,
      listAmountMinor: reserved.totals.listAmountMinor,
      discountMinor: reserved.totals.discountMinor,
      taxMinor: reserved.totals.taxMinor,
      grossAmountMinor: reserved.totals.grossAmountMinor,
      status: reserved.isFree ? 'CAPTURED' : 'INITIATED',
      capturedAt: reserved.isFree ? new Date() : null,
    },
  });

  return {
    paymentId: payment.id,
    providerPaymentId: payment.providerPaymentId,
    enrollmentId: reserved.enrollment.id,
    enrollmentStatus: reserved.enrollment.status,
    paymentStatus: payment.status,
    holdExpiresAt: reserved.enrollment.holdExpiresAt,
    totals: reserved.totals,
    currency: payment.currency,
    checkoutUrl: providerCheckout.checkoutUrl,
    reusedIdempotent: false,
  };
}

/**
 * Trusted backend webhook processor:
 * - Verifies cryptographic HMAC signature before parsing
 * - Deduplicates via unique (provider, externalEventId)
 * - Handles payment success after reservation expiry cleanly (recovers if seat free, auto-refunds if FULL)
 * - Appends immutable Commission + LedgerEntry rows
 */
export async function handlePaymentWebhook(input: {
  provider: string;
  rawBody: string;
  signatureHeader: string | null | undefined;
}) {
  if (!verifyWebhookSignature(input.rawBody, input.signatureHeader)) {
    throw new AppError('BAD_REQUEST', 'Invalid webhook signature.', 400);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(input.rawBody);
  } catch {
    throw new AppError('BAD_REQUEST', 'Malformed webhook JSON payload.', 400);
  }

  const payload = parseOrThrow(paymentWebhookPayloadSchema, parsedJson);
  const payloadHash = createHash('sha256').update(input.rawBody).digest('hex');

  return db.$transaction(async (tx) => {
    // 1. Atomic webhook deduplication
    const existingEvent = await tx.webhookEvent.findUnique({
      where: {
        provider_externalEventId: {
          provider: input.provider,
          externalEventId: payload.externalEventId,
        },
      },
    });
    if (existingEvent) {
      return { duplicate: true, processed: false, status: 'DUPLICATE_IGNORED' };
    }

    await tx.webhookEvent.create({
      data: {
        provider: input.provider,
        externalEventId: payload.externalEventId,
        payloadHash,
      },
    });

    const payment = await tx.payment.findFirst({
      where: { providerPaymentId: payload.providerPaymentId },
      include: {
        coupon: true,
        enrollment: {
          include: {
            offering: {
              include: { workspace: true },
            },
          },
        },
      },
    });

    if (!payment) {
      throw new AppError('NOT_FOUND', 'Payment not found for providerPaymentId.', 404);
    }

    const { enrollment } = payment;
    const { offering } = enrollment;
    const now = new Date();

    // 2. Payment Failed branch -> expire enrollment, release slot, promote waitlist
    if (payload.eventType === 'payment.failed') {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });
      await tx.enrollment.update({
        where: { id: enrollment.id },
        data: { status: 'EXPIRED' },
      });
      if (enrollment.bookingSlotId) {
        await tx.bookingSlot.update({
          where: { id: enrollment.bookingSlotId },
          data: { status: 'OPEN', holdExpiresAt: null },
        });
      }
      if (offering.status === 'FULL') {
        const promoted = await promoteNextWaitlistEntryTx(tx, offering.id);
        if (!promoted) {
          await tx.courseOffering.update({
            where: { id: offering.id },
            data: { status: 'OPEN_FOR_ENROLLMENT' },
          });
        }
      }
      return { duplicate: false, processed: true, status: 'PAYMENT_FAILED' };
    }

    // 3. Payment Succeeded branch -> lock offering row & handle late-payment expiry safely
    await tx.$queryRaw`
      SELECT id FROM course_offerings WHERE id = ${offering.id} FOR UPDATE
    `;

    const holdWasExpired =
      enrollment.status === 'EXPIRED' ||
      (enrollment.holdExpiresAt !== null && enrollment.holdExpiresAt <= now);

    let canFulfillSeat = true;
    if (offering.deliveryMode === 'ONE_TO_ONE' && enrollment.bookingSlotId) {
      const slot = await tx.bookingSlot.findUnique({ where: { id: enrollment.bookingSlotId } });
      if (!slot || slot.status === 'BOOKED') {
        canFulfillSeat = false;
      }
    } else if (holdWasExpired && offering.maxCapacity !== null) {
      const activeCount = await tx.enrollment.count({
        where: {
          offeringId: offering.id,
          id: { not: enrollment.id },
          OR: [{ status: 'ACTIVE' }, { status: 'PENDING_PAYMENT', holdExpiresAt: { gt: now } }],
        },
      });
      if (activeCount >= offering.maxCapacity) {
        canFulfillSeat = false;
      }
    }

    // Edge case: Payment succeeded AFTER seat reservation expired AND capacity is now exhausted -> Auto-Refund!
    if (!canFulfillSeat) {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'REFUNDED',
          capturedAt: now,
          gatewayFeeMinor: payload.gatewayFeeMinor,
        },
      });
      await tx.enrollment.update({
        where: { id: enrollment.id },
        data: { status: 'REFUNDED' },
      });
      await tx.refund.create({
        data: {
          paymentId: payment.id,
          idempotencyKey: `auto_late_ref_${payment.id}`,
          amountMinor: payment.grossAmountMinor,
          reason: 'Automatic refund: payment succeeded after seat reservation expired and offering became full.',
          approvedById: 'SYSTEM_AUTO_REFUND',
          providerRefundId: `sbx_auto_ref_${payment.id}`,
        },
      });
      await tx.auditLog.create({
        data: {
          workspaceId: offering.workspaceId,
          action: 'LATE_PAYMENT_AUTO_REFUND',
          entityType: 'PAYMENT',
          entityId: payment.id,
          metadata: { enrollmentId: enrollment.id, amountMinor: payment.grossAmountMinor },
        },
      });
      return { duplicate: false, processed: true, status: 'AUTO_REFUNDED_CAPACITY_FULL' };
    }

    // Normal fulfillment (or clean recovery if seat was still available!)
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'CAPTURED',
        capturedAt: now,
        gatewayFeeMinor: payload.gatewayFeeMinor,
      },
    });

    await tx.enrollment.update({
      where: { id: enrollment.id },
      data: {
        status: 'ACTIVE',
        enrolledAt: now,
        holdExpiresAt: null,
      },
    });

    if (offering.deliveryMode === 'ONE_TO_ONE' && enrollment.bookingSlotId) {
      const slot = await tx.bookingSlot.findUnique({ where: { id: enrollment.bookingSlotId } });
      if (slot) {
        await tx.session.create({
          data: {
            offeringId: offering.id,
            instructorId: offering.instructorId,
            bookingSlotId: slot.id,
            title: `1-on-1: ${offering.label}`,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            status: 'SCHEDULED',
          },
        });
        await tx.bookingSlot.update({
          where: { id: slot.id },
          data: { status: 'BOOKED', holdExpiresAt: null },
        });
      }
    }

    if (payment.couponId) {
      await tx.coupon.update({
        where: { id: payment.couponId },
        data: { redeemedCount: { increment: 1 } },
      });
    }

    // Calculate & snapshot immutable Commission + append-only LedgerEntries
    const discountFundedBy =
      payment.coupon && payment.coupon.workspaceId === null ? 'PLATFORM' : 'WORKSPACE';

    const split = calculateCommissionSplit({
      listAmountMinor: payment.listAmountMinor,
      discountMinor: payment.discountMinor,
      taxMinor: payment.taxMinor,
      grossAmountMinor: payment.grossAmountMinor,
      commissionRateBps: offering.workspace.commissionRateBps,
      discountFundedBy,
    });

    await tx.commission.create({
      data: {
        paymentId: payment.id,
        commissionRateBps: split.commissionRateBps,
        platformFeeMinor: split.platformFeeMinor,
        netWorkspaceMinor: split.netWorkspaceMinor,
        discountFundedBy: split.discountFundedBy,
      },
    });

    const netCollectedExTax = Math.max(0, payment.grossAmountMinor - payment.taxMinor);
    const escrowReleasesAt = new Date(now.getTime() + ESCROW_HOLD_MS);

    await tx.ledgerEntry.createMany({
      data: [
        {
          workspaceId: offering.workspaceId,
          entryType: 'SALE_CREDIT',
          amountMinor: netCollectedExTax,
          currency: payment.currency,
          referenceType: 'PAYMENT',
          referenceId: payment.id,
          escrowReleasesAt,
        },
        ...(split.platformFeeMinor > 0
          ? [
              {
                workspaceId: offering.workspaceId,
                entryType: 'COMMISSION_DEBIT' as const,
                amountMinor: -split.platformFeeMinor,
                currency: payment.currency,
                referenceType: 'PAYMENT',
                referenceId: payment.id,
                escrowReleasesAt,
              },
            ]
          : []),
      ],
    });

    await tx.auditLog.create({
      data: {
        workspaceId: offering.workspaceId,
        action: 'PAYMENT_CAPTURED_AND_ENROLLED',
        entityType: 'PAYMENT',
        entityId: payment.id,
        metadata: {
          enrollmentId: enrollment.id,
          grossAmountMinor: payment.grossAmountMinor,
          platformFeeMinor: split.platformFeeMinor,
          netWorkspaceMinor: split.netWorkspaceMinor,
        },
      },
    });

    return { duplicate: false, processed: true, status: 'ENROLLED_ACTIVE' };
  });
}

export async function requestRefund(session: AuthenticatedSession | null, rawInput: unknown) {
  const authed = requireAuth(session);
  const input = parseOrThrow(requestRefundSchema, rawInput);

  const enrollment = await db.enrollment.findFirst({
    where: { id: input.enrollmentId, studentId: authed.userId, status: 'ACTIVE' },
  });
  if (!enrollment) {
    throw new AppError('NOT_FOUND', 'Active enrollment not found for refund request.', 404);
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.enrollment.update({
      where: { id: enrollment.id },
      data: { status: 'REFUND_REQUESTED' },
    });
    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        action: 'REFUND_REQUESTED',
        entityType: 'ENROLLMENT',
        entityId: enrollment.id,
        metadata: { reason: input.reason },
      },
    });
    return updated;
  });
}

export async function executeRefund(session: AuthenticatedSession | null, rawInput: unknown) {
  const financeAdmin = requirePlatformRole(session, ['FINANCE_ADMIN', 'SUPER_ADMIN']);
  const input = parseOrThrow(executeRefundSchema, rawInput);

  const payment = await db.payment.findUnique({
    where: { id: input.paymentId },
    include: {
      commission: true,
      refunds: true,
      enrollment: { include: { offering: true } },
    },
  });
  if (!payment) throw new AppError('NOT_FOUND', 'Payment not found.', 404);
  if (payment.status !== 'CAPTURED' && payment.status !== 'PARTIALLY_REFUNDED') {
    throw new AppError('INVALID_STATE', `Payment in ${payment.status} cannot be refunded.`, 409);
  }

  const alreadyRefunded = payment.refunds.reduce((sum, r) => sum + r.amountMinor, 0);
  if (alreadyRefunded + input.amountMinor > payment.grossAmountMinor) {
    throw new AppError(
      'BAD_REQUEST',
      'Refund amount exceeds remaining captured payment amount.',
      400
    );
  }

  const provider = getPaymentProvider();
  const providerRefund = await provider.createRefund({
    providerPaymentId: payment.providerPaymentId ?? payment.id,
    amountMinor: input.amountMinor,
    idempotencyKey: input.idempotencyKey,
  });

  const adjustment = calculateProportionalRefund({
    capturedGrossMinor: payment.grossAmountMinor,
    platformFeeMinor: payment.commission?.platformFeeMinor ?? 0,
    netWorkspaceMinor: payment.commission?.netWorkspaceMinor ?? payment.grossAmountMinor,
    refundAmountMinor: input.amountMinor,
  });

  const isFullRefund = alreadyRefunded + input.amountMinor === payment.grossAmountMinor;

  return db.$transaction(async (tx) => {
    const refund = await tx.refund.create({
      data: {
        paymentId: payment.id,
        idempotencyKey: input.idempotencyKey,
        amountMinor: input.amountMinor,
        reason: input.reason,
        approvedById: financeAdmin.userId,
        providerRefundId: providerRefund.providerRefundId,
      },
    });

    await tx.payment.update({
      where: { id: payment.id },
      data: { status: isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED' },
    });

    if (isFullRefund) {
      await tx.enrollment.update({
        where: { id: payment.enrollmentId },
        data: { status: 'REFUNDED' },
      });
      if (payment.enrollment.offering.status === 'FULL') {
        const promoted = await promoteNextWaitlistEntryTx(tx, payment.enrollment.offeringId);
        if (!promoted) {
          await tx.courseOffering.update({
            where: { id: payment.enrollment.offeringId },
            data: { status: 'OPEN_FOR_ENROLLMENT' },
          });
        }
      }
    }

    // Immutable offsetting ledger reversal
    if (adjustment.workspaceReversalMinor > 0) {
      await tx.ledgerEntry.create({
        data: {
          workspaceId: payment.enrollment.offering.workspaceId,
          entryType: 'REFUND_REVERSAL',
          amountMinor: -adjustment.workspaceReversalMinor,
          currency: payment.currency,
          referenceType: 'REFUND',
          referenceId: refund.id,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: financeAdmin.userId,
        workspaceId: payment.enrollment.offering.workspaceId,
        action: 'REFUND_EXECUTED',
        entityType: 'REFUND',
        entityId: refund.id,
        metadata: {
          paymentId: payment.id,
          amountMinor: input.amountMinor,
          workspaceReversalMinor: adjustment.workspaceReversalMinor,
        },
      },
    });

    return { refund, adjustment, isFullRefund };
  });
}

export async function getWorkspaceFinancialSummary(
  session: AuthenticatedSession | null,
  workspaceId: string
) {
  requireWorkspacePermission(session, workspaceId, 'workspace:view');

  const entries = await db.ledgerEntry.findMany({
    where: { workspaceId },
    orderBy: { createdAt: 'desc' },
  });

  const now = new Date();
  let grossRevenueMinor = 0;
  let platformCommissionMinor = 0;
  let refundAdjustmentsMinor = 0;
  let pendingEscrowMinor = 0;
  let availableBalanceMinor = 0;

  for (const e of entries) {
    if (e.entryType === 'SALE_CREDIT') grossRevenueMinor += e.amountMinor;
    if (e.entryType === 'COMMISSION_DEBIT') platformCommissionMinor += Math.abs(e.amountMinor);
    if (e.entryType === 'REFUND_REVERSAL') refundAdjustmentsMinor += Math.abs(e.amountMinor);

    if (e.escrowReleasesAt && e.escrowReleasesAt > now) {
      pendingEscrowMinor += e.amountMinor;
    } else {
      availableBalanceMinor += e.amountMinor;
    }
  }

  return {
    grossRevenueMinor,
    platformCommissionMinor,
    refundAdjustmentsMinor,
    netPayableMinor: pendingEscrowMinor + availableBalanceMinor,
    pendingEscrowMinor,
    availableBalanceMinor,
    entryCount: entries.length,
  };
}
