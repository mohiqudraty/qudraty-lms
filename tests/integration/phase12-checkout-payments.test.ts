import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { resolveSessionByRawToken } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { signWebhookPayload } from '@/integrations/payment/sandbox-adapter';
import { registerUser } from '@/modules/identity/service';
import { createWorkspace } from '@/modules/workspace/service';
import {
  createCourse,
  createLesson,
  createSection,
  ensureDefaultCategories,
  moderateCourse,
  publishApprovedCourse,
  submitCourseForReview,
} from '@/modules/catalog/service';
import {
  createInstructorAvailability,
  createOffering,
  generateBookingSlots,
  joinOfferingWaitlist,
  updateOfferingStatus,
} from '@/modules/scheduling/service';
import {
  createCoupon,
  executeRefund,
  getWorkspaceFinancialSummary,
  handlePaymentWebhook,
  initiateCheckout,
  requestRefund,
} from '@/modules/billing/service';

try {
  process.loadEnvFile?.('.env');
} catch {
  // .env optional
}

const runId = `p12-${Date.now()}`;
const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];
const createdCourseIds: string[] = [];
const createdCouponIds: string[] = [];
const createdWebhookIds: string[] = [];

afterAll(async () => {
  if (createdWebhookIds.length > 0) {
    await db.webhookEvent.deleteMany({ where: { externalEventId: { in: createdWebhookIds } } });
  }
  if (createdCourseIds.length > 0) {
    const offerings = await db.courseOffering.findMany({
      where: { courseId: { in: createdCourseIds } },
      select: { id: true },
    });
    const offIds = offerings.map((o) => o.id);
    if (offIds.length > 0) {
      const enrollments = await db.enrollment.findMany({
        where: { offeringId: { in: offIds } },
        select: { id: true },
      });
      const enrIds = enrollments.map((e) => e.id);
      if (enrIds.length > 0) {
        const payments = await db.payment.findMany({
          where: { enrollmentId: { in: enrIds } },
          select: { id: true },
        });
        const payIds = payments.map((p) => p.id);
        if (payIds.length > 0) {
          await db.refund.deleteMany({ where: { paymentId: { in: payIds } } });
          await db.commission.deleteMany({ where: { paymentId: { in: payIds } } });
          await db.payment.deleteMany({ where: { id: { in: payIds } } });
        }
        await db.enrollment.deleteMany({ where: { id: { in: enrIds } } });
      }
      await db.courseOffering.deleteMany({ where: { id: { in: offIds } } });
    }
    await db.course.deleteMany({ where: { id: { in: createdCourseIds } } });
  }
  if (createdCouponIds.length > 0) {
    await db.coupon.deleteMany({ where: { id: { in: createdCouponIds } } });
  }
  if (createdWorkspaceIds.length > 0) {
    await db.ledgerEntry.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
    await db.workspace.deleteMany({ where: { id: { in: createdWorkspaceIds } } });
  }
  if (createdUserIds.length > 0) {
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await db.$disconnect();
});

async function sendSignedWebhook(payload: {
  externalEventId: string;
  eventType: 'payment.succeeded' | 'payment.failed';
  providerPaymentId: string;
  gatewayFeeMinor?: number;
}) {
  createdWebhookIds.push(payload.externalEventId);
  const rawBody = JSON.stringify(payload);
  const sig = signWebhookPayload(rawBody);
  return handlePaymentWebhook({ provider: 'sandbox', rawBody, signatureHeader: sig });
}

describe('Phase 12 Integration — Checkout, Webhooks, Commissions, Immutable Ledger & Refunds', () => {
  it('verifies checkout, idempotency, invalid/duplicate webhooks, failed payment + waitlist promotion, late-payment auto-refund, refunds, concurrent checkout & 1-on-1 paid booking', async () => {
    const categories = await ensureDefaultCategories();
    const rootCat = categories.find((c) => c.parentId === null)!;

    const ownerReg = await registerUser({
      fullName: 'Billing Instructor',
      email: `bill-inst-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const finReg = await registerUser({
      fullName: 'Finance & Mod Admin',
      email: `bill-fin-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const st1Reg = await registerUser({
      fullName: 'Student One',
      email: `bill-st1-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const st2Reg = await registerUser({
      fullName: 'Student Two',
      email: `bill-st2-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const st3Reg = await registerUser({
      fullName: 'Student Three',
      email: `bill-st3-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    createdUserIds.push(ownerReg.user.id, finReg.user.id, st1Reg.user.id, st2Reg.user.id, st3Reg.user.id);

    await db.userPlatformRole.createMany({
      data: [
        { userId: finReg.user.id, role: 'COURSE_MODERATOR' },
        { userId: finReg.user.id, role: 'FINANCE_ADMIN' },
      ],
    });

    let ownerSession = await resolveSessionByRawToken(ownerReg.session.rawToken);
    const finSession = await resolveSessionByRawToken(finReg.session.rawToken);
    const st1 = await resolveSessionByRawToken(st1Reg.session.rawToken);
    const st2 = await resolveSessionByRawToken(st2Reg.session.rawToken);
    const st3 = await resolveSessionByRawToken(st3Reg.session.rawToken);

    const ws = await createWorkspace(ownerSession, {
      type: 'ACADEMY',
      name: `Qudraty Finance Academy ${runId}`,
      slug: `fin-acad-${runId}`,
    });
    createdWorkspaceIds.push(ws.id);
    ownerSession = await resolveSessionByRawToken(ownerReg.session.rawToken);

    const course = await createCourse(ownerSession, {
      workspaceId: ws.id,
      title: `Financial Engineering LMS ${runId}`,
      description: 'Testing full checkout, commissions, webhooks, and refunds.',
      categoryId: rootCat.id,
    });
    createdCourseIds.push(course.id);
    const sec = await createSection(ownerSession, { courseId: course.id, title: 'Sec 1' });
    await createLesson(ownerSession, { sectionId: sec.id, title: 'L1', type: 'VIDEO' });
    await submitCourseForReview(ownerSession, { courseId: course.id });
    await moderateCourse(finSession, { courseId: course.id, decision: 'APPROVED' });
    await publishApprovedCourse(ownerSession, { courseId: course.id });

    // Create 2-seat Group Live offering + 1-on-1 offering + 20% workspace coupon
    const group2 = await createOffering(ownerSession, {
      courseId: course.id,
      label: 'VIP Micro Group (Max 2)',
      deliveryMode: 'GROUP_LIVE',
      priceMinor: 10_000, // $100
      currency: 'USD',
      maxCapacity: 2,
      waitlistEnabled: true,
      startsAt: new Date('2027-03-01T00:00:00Z'),
      endsAt: new Date('2027-04-01T00:00:00Z'),
    });
    await updateOfferingStatus(ownerSession, { offeringId: group2.id, status: 'OPEN_FOR_ENROLLMENT' });

    const coupon = await createCoupon(ownerSession, {
      workspaceId: ws.id,
      code: `SAVE20${runId.slice(-4).toUpperCase()}`,
      discountType: 'PERCENT',
      discountValue: 20,
    });
    createdCouponIds.push(coupon.id);

    // 1. Successful checkout initiation + Duplicate payment request idempotency
    const idemKey1 = `idem-st1-${runId}`;
    const chk1 = await initiateCheckout(st1, {
      offeringId: group2.id,
      couponCode: coupon.code,
      idempotencyKey: idemKey1,
    });
    expect(chk1.enrollmentStatus).toBe('PENDING_PAYMENT');
    expect(chk1.totals.grossAmountMinor).toBe(8_000); // $100 - 20% = $80

    const chk1Dup = await initiateCheckout(st1, {
      offeringId: group2.id,
      couponCode: coupon.code,
      idempotencyKey: idemKey1,
    });
    expect(chk1Dup.reusedIdempotent).toBe(true);
    expect(chk1Dup.paymentId).toBe(chk1.paymentId);

    // 2. Invalid webhook signature rejected -> enrollment remains PENDING_PAYMENT
    await expect(
      handlePaymentWebhook({
        provider: 'sandbox',
        rawBody: JSON.stringify({
          externalEventId: `evt-bad-${runId}`,
          eventType: 'payment.succeeded',
          providerPaymentId: chk1.providerPaymentId!,
        }),
        signatureHeader: 'forged_bad_signature',
      })
    ).rejects.toThrow(AppError);

    // 3. Valid signed webhook confirms enrollment + creates Commission & LedgerEntry
    const evt1 = `evt-ok-1-${runId}`;
    const wh1 = await sendSignedWebhook({
      externalEventId: evt1,
      eventType: 'payment.succeeded',
      providerPaymentId: chk1.providerPaymentId!,
    });
    expect(wh1.status).toBe('ENROLLED_ACTIVE');

    // 4. Duplicate webhook ignored idempotently -> zero duplicate ledger entries!
    const wh1Dup = await sendSignedWebhook({
      externalEventId: evt1,
      eventType: 'payment.succeeded',
      providerPaymentId: chk1.providerPaymentId!,
    });
    expect(wh1Dup.duplicate).toBe(true);

    const summaryAfterSale = await getWorkspaceFinancialSummary(ownerSession, ws.id);
    expect(summaryAfterSale.grossRevenueMinor).toBe(8_000);
    expect(summaryAfterSale.platformCommissionMinor).toBe(1_200); // 15% of $80
    expect(summaryAfterSale.netPayableMinor).toBe(6_800);

    // 5. Concurrent checkout race for seat #2 between st2 and st3 -> strictly 1 wins!
    const race = await Promise.allSettled([
      initiateCheckout(st2, { offeringId: group2.id, idempotencyKey: `idem-st2-${runId}` }),
      initiateCheckout(st3, { offeringId: group2.id, idempotencyKey: `idem-st3-${runId}` }),
    ]);
    const winnerRes = race.find((r) => r.status === 'fulfilled') as PromiseFulfilledResult<
      Awaited<ReturnType<typeof initiateCheckout>>
    >;
    expect(race.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(race.filter((r) => r.status === 'rejected')).toHaveLength(1);

    // Loser joins Waitlist on FULL offering
    const loserSession = race[0]!.status === 'rejected' ? st2 : st3;
    const wlEntry = await joinOfferingWaitlist(loserSession, { offeringId: group2.id });
    expect(wlEntry.position).toBe(1);

    // 6. Failed payment on winner -> expires seat & promotes Waitlist entry to OFFERED!
    const whFail = await sendSignedWebhook({
      externalEventId: `evt-fail-${runId}`,
      eventType: 'payment.failed',
      providerPaymentId: winnerRes.value.providerPaymentId!,
    });
    expect(whFail.status).toBe('PAYMENT_FAILED');
    const promotedWl = await db.waitlistEntry.findUnique({ where: { id: wlEntry.id } });
    expect(promotedWl?.status).toBe('OFFERED');

    // 7. Expired seat reservation + late payment when offering became FULL -> AUTO-REFUNDED!
    await db.courseOffering.update({
      where: { id: group2.id },
      data: { status: 'OPEN_FOR_ENROLLMENT' },
    });
    const lateCheckout = await initiateCheckout(loserSession, {
      offeringId: group2.id,
      idempotencyKey: `idem-late-${runId}`,
    });
    // Simulate hold expired AND another student took the last seat
    await db.enrollment.update({
      where: { id: lateCheckout.enrollmentId },
      data: { holdExpiresAt: new Date(Date.now() - 10_000) },
    });
    const seatThief = loserSession === st2 ? st3 : st2;
    const thiefChk = await initiateCheckout(seatThief, {
      offeringId: group2.id,
      idempotencyKey: `idem-thief-${runId}`,
    });
    await sendSignedWebhook({
      externalEventId: `evt-thief-${runId}`,
      eventType: 'payment.succeeded',
      providerPaymentId: thiefChk.providerPaymentId!,
    });

    // Now lateCheckout's webhook arrives AFTER expiry while offering is FULL -> auto-refund!
    const whLate = await sendSignedWebhook({
      externalEventId: `evt-late-${runId}`,
      eventType: 'payment.succeeded',
      providerPaymentId: lateCheckout.providerPaymentId!,
    });
    expect(whLate.status).toBe('AUTO_REFUNDED_CAPACITY_FULL');

    // 8. Student refund request + Finance Admin full refund -> immutable REFUND_REVERSAL & Enrollment REFUNDED
    await requestRefund(st1, { enrollmentId: chk1.enrollmentId, reason: 'Schedule conflict' });
    const refunded = await executeRefund(finSession, {
      paymentId: chk1.paymentId,
      amountMinor: 8_000,
      reason: 'Approved within 48h window',
      idempotencyKey: `ref-st1-${runId}`,
    });
    expect(refunded.isFullRefund).toBe(true);
    expect(refunded.adjustment.workspaceReversalMinor).toBe(6_800);

    const enr1After = await db.enrollment.findUnique({ where: { id: chk1.enrollmentId } });
    expect(enr1After?.status).toBe('REFUNDED');

    // 9. Paid One-to-One slot checkout + signed webhook -> creates Session & marks BookingSlot BOOKED
    const oneToOne = await createOffering(ownerSession, {
      courseId: course.id,
      label: 'Paid 1-on-1 Coaching',
      deliveryMode: 'ONE_TO_ONE',
      priceMinor: 3_500,
      currency: 'USD',
      maxCapacity: 1,
    });
    await updateOfferingStatus(ownerSession, {
      offeringId: oneToOne.id,
      status: 'OPEN_FOR_ENROLLMENT',
    });
    const avail = await createInstructorAvailability(ownerSession, {
      dayOfWeek: 3, // Wed
      startTimeLocal: '16:00',
      endTimeLocal: '17:00',
      timezone: 'Asia/Dhaka',
    });
    const slots = await generateBookingSlots(ownerSession, {
      availabilityId: avail.id,
      fromDateIso: '2027-03-10',
      daysAhead: 7,
      slotDurationMinutes: 60,
    });
    const slot = slots[0]!;

    const oneChk = await initiateCheckout(st1, {
      offeringId: oneToOne.id,
      bookingSlotId: slot.id,
      idempotencyKey: `idem-1on1-${runId}`,
    });
    expect(oneChk.enrollmentStatus).toBe('PENDING_PAYMENT');

    const wh1on1 = await sendSignedWebhook({
      externalEventId: `evt-1on1-${runId}`,
      eventType: 'payment.succeeded',
      providerPaymentId: oneChk.providerPaymentId!,
    });
    expect(wh1on1.status).toBe('ENROLLED_ACTIVE');

    const bookedSlot = await db.bookingSlot.findUnique({
      where: { id: slot.id },
      include: { session: true },
    });
    expect(bookedSlot?.status).toBe('BOOKED');
    expect(bookedSlot?.session?.status).toBe('SCHEDULED');
  });
});
