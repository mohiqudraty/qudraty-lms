import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { resolveSessionByRawToken } from '@/lib/auth';
import { AppError } from '@/lib/errors';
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
  bookOneToOneSlot,
  cancelSession,
  createInstructorAvailability,
  createOffering,
  createOneTimeSession,
  expireStaleSeatReservations,
  generateBookingSlots,
  generateRecurringSessions,
  joinOfferingWaitlist,
  rescheduleSession,
  reserveOfferingSeat,
  updateOfferingStatus,
} from '@/modules/scheduling/service';

try {
  process.loadEnvFile?.('.env');
} catch {
  // .env optional
}

const runId = `p10-${Date.now()}`;
const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];
const createdCourseIds: string[] = [];

afterAll(async () => {
  if (createdCourseIds.length > 0) {
    // Delete enrollments & offerings first due to FKs
    const offerings = await db.courseOffering.findMany({
      where: { courseId: { in: createdCourseIds } },
      select: { id: true },
    });
    const offIds = offerings.map((o) => o.id);
    if (offIds.length > 0) {
      await db.enrollment.deleteMany({ where: { offeringId: { in: offIds } } });
      await db.courseOffering.deleteMany({ where: { id: { in: offIds } } });
    }
    await db.course.deleteMany({ where: { id: { in: createdCourseIds } } });
  }
  if (createdWorkspaceIds.length > 0) {
    await db.workspace.deleteMany({ where: { id: { in: createdWorkspaceIds } } });
  }
  if (createdUserIds.length > 0) {
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await db.$disconnect();
});

async function createStudentSession(label: string) {
  const reg = await registerUser({
    fullName: `Student ${label}`,
    email: `st-${label}-${runId}@qudraty.test`,
    password: 'Password123!',
  });
  createdUserIds.push(reg.user.id);
  return resolveSessionByRawToken(reg.session.rawToken);
}

describe('Phase 10 Integration — Offerings, Cohorts, Capacity, Concurrency, 1-on-1 & Scheduling', () => {
  it('verifies 8-person & 50-person groups, full rejection, waitlist, duplicate block, concurrent last-seat booking, 1-on-1, conflicts, reschedule & cancel', async () => {
    const categories = await ensureDefaultCategories();
    const rootCat = categories.find((c) => c.parentId === null)!;

    // Setup Instructor + Moderator + Published Course
    const instReg = await registerUser({
      fullName: 'Tariq Lead',
      email: `inst-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const modReg = await registerUser({
      fullName: 'Mod Reviewer',
      email: `mod-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    createdUserIds.push(instReg.user.id, modReg.user.id);
    await db.userPlatformRole.create({
      data: { userId: modReg.user.id, role: 'COURSE_MODERATOR' },
    });

    let instSession = await resolveSessionByRawToken(instReg.session.rawToken);
    const modSession = await resolveSessionByRawToken(modReg.session.rawToken);

    const ws = await createWorkspace(instSession, {
      type: 'INDIVIDUAL',
      name: 'Tariq Live Studio',
      slug: `tariq-live-${runId}`,
    });
    createdWorkspaceIds.push(ws.id);
    instSession = await resolveSessionByRawToken(instReg.session.rawToken);

    const course = await createCourse(instSession, {
      workspaceId: ws.id,
      title: 'English Speaking Masterclass',
      description: 'Reusable speaking curriculum launched across 8-seat, 50-seat, 1-on-1 & self-paced offerings.',
      categoryId: rootCat.id,
    });
    createdCourseIds.push(course.id);

    const sec = await createSection(instSession, { courseId: course.id, title: 'Module 1' });
    await createLesson(instSession, {
      sectionId: sec.id,
      title: 'Orientation',
      type: 'VIDEO',
      videoAssetId: 'vid_orient',
    });

    // Offering created while course is DRAFT cannot open for enrollment (BR-08)
    const group8 = await createOffering(instSession, {
      courseId: course.id,
      label: 'Small Group Batch (Max 8)',
      deliveryMode: 'GROUP_LIVE',
      priceMinor: 12000,
      currency: 'USD',
      maxCapacity: 8,
      waitlistEnabled: true,
      timezone: 'Asia/Dhaka',
      startsAt: new Date('2027-02-01T00:00:00Z'),
      endsAt: new Date('2027-03-31T00:00:00Z'),
    });
    await expect(
      updateOfferingStatus(instSession, { offeringId: group8.id, status: 'OPEN_FOR_ENROLLMENT' })
    ).rejects.toThrow(/PUBLISHED/i);

    // Publish parent course
    await submitCourseForReview(instSession, { courseId: course.id });
    await moderateCourse(modSession, { courseId: course.id, decision: 'APPROVED' });
    await publishApprovedCourse(instSession, { courseId: course.id });

    // Open 8-person group offering & create 50-person group + 1-on-1 offerings from the SAME course
    await updateOfferingStatus(instSession, { offeringId: group8.id, status: 'OPEN_FOR_ENROLLMENT' });

    const group50 = await createOffering(instSession, {
      courseId: course.id,
      label: 'Large Group Batch (Max 50)',
      deliveryMode: 'GROUP_LIVE',
      priceMinor: 4900,
      currency: 'USD',
      maxCapacity: 50,
      timezone: 'Asia/Dhaka',
      startsAt: new Date('2027-02-01T00:00:00Z'),
      endsAt: new Date('2027-03-31T00:00:00Z'),
    });
    expect(group50.maxCapacity).toBe(50);

    const oneToOne = await createOffering(instSession, {
      courseId: course.id,
      label: 'Private 1-on-1 Coaching',
      deliveryMode: 'ONE_TO_ONE',
      priceMinor: 3500,
      currency: 'USD',
      maxCapacity: 1,
      timezone: 'Asia/Dhaka',
    });
    await updateOfferingStatus(instSession, { offeringId: oneToOne.id, status: 'OPEN_FOR_ENROLLMENT' });

    // Create 10 student sessions to test 8-person capacity, duplicate protection, concurrent last seat, and waitlist
    const students = await Promise.all(
      Array.from({ length: 10 }, (_, i) => createStudentSession(`s${i + 1}`))
    );

    // Fill first 7 seats of the 8-person group
    for (let i = 0; i < 7; i++) {
      await reserveOfferingSeat(students[i]!, {
        offeringId: group8.id,
        confirmImmediately: true,
      });
    }

    // Duplicate enrollment check for student 0 -> rejected
    await expect(
      reserveOfferingSeat(students[0]!, { offeringId: group8.id, confirmImmediately: true })
    ).rejects.toThrow(/already have an active or reserved seat/i);

    // CONCURRENT LAST SEAT RACE: Students 7, 8, and 9 race simultaneously for seat #8!
    const raceResults = await Promise.allSettled([
      reserveOfferingSeat(students[7]!, { offeringId: group8.id, confirmImmediately: true }),
      reserveOfferingSeat(students[8]!, { offeringId: group8.id, confirmImmediately: true }),
      reserveOfferingSeat(students[9]!, { offeringId: group8.id, confirmImmediately: true }),
    ]);
    const winners = raceResults.filter((r) => r.status === 'fulfilled');
    const losers = raceResults.filter((r) => r.status === 'rejected');
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(2);

    // Verify offering is now FULL and a losing student can join Waitlist at position #1
    const fullCheck = await db.courseOffering.findUnique({ where: { id: group8.id } });
    expect(fullCheck?.status).toBe('FULL');
    const loserStudent =
      raceResults[0]!.status === 'rejected'
        ? students[7]!
        : raceResults[1]!.status === 'rejected'
          ? students[8]!
          : students[9]!;
    const wl = await joinOfferingWaitlist(loserStudent, { offeringId: group8.id });
    expect(wl.position).toBe(1);

    // Test temporary seat reservation expiry on group50
    await updateOfferingStatus(instSession, { offeringId: group50.id, status: 'OPEN_FOR_ENROLLMENT' });
    const tempHold = await reserveOfferingSeat(students[0]!, {
      offeringId: group50.id,
      holdMinutes: 1,
      confirmImmediately: false,
    });
    expect(tempHold.status).toBe('PENDING_PAYMENT');
    await db.enrollment.update({
      where: { id: tempHold.id },
      data: { holdExpiresAt: new Date(Date.now() - 5_000) },
    });
    const sweep = await expireStaleSeatReservations(group50.id);
    expect(sweep.expiredCount).toBe(1);

    // Recurring weekly sessions with break date exclusion on group8
    const recurring = await generateRecurringSessions(instSession, {
      offeringId: group8.id,
      titlePrefix: 'Speaking Live',
      startDateIso: '2027-02-02',
      daysOfWeek: [2, 4],
      startTimeLocal: '19:00',
      durationMinutes: 60,
      timezone: 'Asia/Dhaka',
      occurrencesCount: 3,
      breakDatesIso: ['2027-02-04'],
    });
    expect(recurring).toHaveLength(3);
    const firstSession = recurring[0]!; // 2027-02-02 13:00–14:00 UTC

    // INSTRUCTOR CONFLICT DETECTION: Overlapping session on group50 rejected by PostgreSQL btree_gist!
    await expect(
      createOneTimeSession(instSession, {
        offeringId: group50.id,
        title: 'Conflicting Large Batch',
        startsAt: new Date('2027-02-02T13:30:00.000Z'),
        endsAt: new Date('2027-02-02T14:30:00.000Z'),
      })
    ).rejects.toThrow(/scheduling conflict/i);

    // Reschedule first session cleanly to non-overlapping time
    const rescheduled = await rescheduleSession(instSession, {
      sessionId: firstSession.id,
      startsAt: new Date('2027-02-03T13:00:00.000Z'),
      endsAt: new Date('2027-02-03T14:00:00.000Z'),
    });
    expect(rescheduled.status).toBe('RESCHEDULED');

    // Cancel rescheduled session -> frees instructor time
    const cancelled = await cancelSession(instSession, { sessionId: firstSession.id });
    expect(cancelled.status).toBe('CANCELLED');

    // ONE-TO-ONE AVAILABILITY, SLOT GENERATION & CONCURRENT BOOKING
    const avail = await createInstructorAvailability(instSession, {
      dayOfWeek: 1, // Monday
      startTimeLocal: '18:00',
      endTimeLocal: '19:00',
      timezone: 'Asia/Dhaka',
    });
    const slots = await generateBookingSlots(instSession, {
      availabilityId: avail.id,
      fromDateIso: '2027-02-08', // Monday
      daysAhead: 7,
      slotDurationMinutes: 60,
    });
    expect(slots.length).toBeGreaterThanOrEqual(1);
    const targetSlot = slots[0]!;

    // Two students race concurrently to book the SAME 1-on-1 slot -> strictly 1 succeeds!
    const slotRace = await Promise.allSettled([
      bookOneToOneSlot(students[0]!, { offeringId: oneToOne.id, bookingSlotId: targetSlot.id }),
      bookOneToOneSlot(students[1]!, { offeringId: oneToOne.id, bookingSlotId: targetSlot.id }),
    ]);
    expect(slotRace.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(slotRace.filter((r) => r.status === 'rejected')).toHaveLength(1);

    // Offering cancellation cancels remaining scheduled sessions atomically
    await updateOfferingStatus(instSession, { offeringId: group8.id, status: 'CANCELLED' });
    const remainingActive = await db.session.count({
      where: { offeringId: group8.id, status: { in: ['SCHEDULED', 'RESCHEDULED'] } },
    });
    expect(remainingActive).toBe(0);
  });
});
