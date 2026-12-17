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
  createInstructorAvailability,
  createOffering,
  createOneTimeSession,
  generateBookingSlots,
  rescheduleSession,
  reserveOfferingSeat,
  updateOfferingStatus,
} from '@/modules/scheduling/service';
import {
  exportSessionAttendanceCsv,
  getAuthorizedMeetingAccess,
  getStudentLiveSessions,
  markSessionAttendance,
  publishSessionAnnouncement,
  transitionSessionStatus,
  updateLiveSession,
} from '@/modules/learning/live-service';

try {
  process.loadEnvFile?.('.env');
} catch {
  // .env optional
}

const runId = `p14-${Date.now()}`;
const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];
const createdCourseIds: string[] = [];

afterAll(async () => {
  if (createdCourseIds.length > 0) {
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

describe('Phase 14 Integration — Live Classroom, Meeting Access, Attendance, Audit Corrections & 1-on-1 Lifecycle', () => {
  it('verifies meeting authorization, instructor permissions, attendance, duplicate protection, audited correction, CSV export, conflicts, reschedule, cancel & 1-on-1 lifecycle', async () => {
    const categories = await ensureDefaultCategories();
    const rootCat = categories.find((c) => c.parentId === null)!;

    const instReg = await registerUser({
      fullName: 'Live Instructor',
      email: `live-inst-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const modReg = await registerUser({
      fullName: 'Live Mod',
      email: `live-mod-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const st1Reg = await registerUser({
      fullName: 'Enrolled Student',
      email: `live-st1-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const outsiderReg = await registerUser({
      fullName: 'Unauthorized Visitor',
      email: `live-out-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    createdUserIds.push(instReg.user.id, modReg.user.id, st1Reg.user.id, outsiderReg.user.id);
    await db.userPlatformRole.create({
      data: { userId: modReg.user.id, role: 'COURSE_MODERATOR' },
    });

    let instSession = await resolveSessionByRawToken(instReg.session.rawToken);
    const modSession = await resolveSessionByRawToken(modReg.session.rawToken);
    const st1Session = await resolveSessionByRawToken(st1Reg.session.rawToken);
    const outsiderSession = await resolveSessionByRawToken(outsiderReg.session.rawToken);

    const ws = await createWorkspace(instSession, {
      type: 'INDIVIDUAL',
      name: `Live Classroom Studio ${runId}`,
      slug: `live-studio-${runId}`,
    });
    createdWorkspaceIds.push(ws.id);
    instSession = await resolveSessionByRawToken(instReg.session.rawToken);

    const course = await createCourse(instSession, {
      workspaceId: ws.id,
      title: `Live Speaking Clinic ${runId}`,
      description: 'Live group classes and private 1-on-1 speaking clinics.',
      categoryId: rootCat.id,
    });
    createdCourseIds.push(course.id);
    const sec = await createSection(instSession, { courseId: course.id, title: 'Live Module' });
    await createLesson(instSession, { sectionId: sec.id, title: 'Prep', type: 'TEXT' });
    await submitCourseForReview(instSession, { courseId: course.id });
    await moderateCourse(modSession, { courseId: course.id, decision: 'APPROVED' });
    await publishApprovedCourse(instSession, { courseId: course.id });

    // Group Live offering + 1-on-1 offering
    const groupOff = await createOffering(instSession, {
      courseId: course.id,
      label: 'Group Live Clinic (Max 8)',
      deliveryMode: 'GROUP_LIVE',
      priceMinor: 8000,
      currency: 'USD',
      maxCapacity: 8,
      startsAt: new Date('2027-04-01T00:00:00Z'),
      endsAt: new Date('2027-05-01T00:00:00Z'),
    });
    await updateOfferingStatus(instSession, {
      offeringId: groupOff.id,
      status: 'OPEN_FOR_ENROLLMENT',
    });

    const enrollment = await reserveOfferingSeat(st1Session, {
      offeringId: groupOff.id,
      confirmImmediately: true,
    });

    // Create two live sessions
    const liveClass = await createOneTimeSession(instSession, {
      offeringId: groupOff.id,
      title: 'Live Clinic #1',
      startsAt: new Date('2027-04-05T14:00:00.000Z'),
      endsAt: new Date('2027-04-05T15:00:00.000Z'),
    });
    const secondClass = await createOneTimeSession(instSession, {
      offeringId: groupOff.id,
      title: 'Live Clinic #2',
      startsAt: new Date('2027-04-06T14:00:00.000Z'),
      endsAt: new Date('2027-04-06T15:00:00.000Z'),
    });

    // Instructor sets HTTPS meeting link & publishes announcement
    await updateLiveSession(instSession, {
      sessionId: liveClass.id,
      description: 'Pronunciation workshop',
      meetingProvider: 'zoom',
      meetingJoinUrl: 'https://zoom.us/j/123456789',
    });

    const announced = await publishSessionAnnouncement(instSession, {
      sessionId: liveClass.id,
      body: 'Join 5 minutes early for mic check.',
    });
    expect(announced.notifiedCount).toBe(1);

    // 1. Unauthorized meeting access REJECTED; enrolled student & instructor ALLOWED
    await expect(getAuthorizedMeetingAccess(outsiderSession, liveClass.id)).rejects.toThrow(
      AppError
    );
    const stAccess = await getAuthorizedMeetingAccess(st1Session, liveClass.id);
    expect(stAccess.meetingJoinUrl).toBe('https://zoom.us/j/123456789');

    // 2. Unauthorized user CANNOT mark attendance or update session
    await expect(
      markSessionAttendance(outsiderSession, {
        sessionId: liveClass.id,
        records: [{ enrollmentId: enrollment.id, status: 'PRESENT' }],
      })
    ).rejects.toThrow(AppError);

    // 3. Attendance marking + duplicate submission rejection + audited correction + CSV export
    await markSessionAttendance(instSession, {
      sessionId: liveClass.id,
      records: [{ enrollmentId: enrollment.id, status: 'ABSENT' }],
    });

    // Duplicate submission without correction flag -> 409 rejected!
    await expect(
      markSessionAttendance(instSession, {
        sessionId: liveClass.id,
        allowCorrection: false,
        records: [{ enrollmentId: enrollment.id, status: 'PRESENT' }],
      })
    ).rejects.toThrow(/Duplicate attendance submission/i);

    // Explicit audited correction -> succeeds and writes AuditLog!
    await markSessionAttendance(instSession, {
      sessionId: liveClass.id,
      allowCorrection: true,
      correctionReason: 'Student joined late after connectivity drop',
      records: [{ enrollmentId: enrollment.id, status: 'LATE' }],
    });

    const audit = await db.auditLog.findFirst({
      where: { workspaceId: ws.id, action: 'ATTENDANCE_CORRECTED' },
    });
    expect(audit).not.toBeNull();

    const csv = await exportSessionAttendanceCsv(instSession, liveClass.id);
    expect(csv).toContain('Enrolled Student');
    expect(csv).toContain('LATE');

    // 4. Booking conflict when rescheduling secondClass onto liveClass window
    await expect(
      rescheduleSession(instSession, {
        sessionId: secondClass.id,
        startsAt: new Date('2027-04-05T14:30:00.000Z'),
        endsAt: new Date('2027-04-05T15:30:00.000Z'),
      })
    ).rejects.toThrow(/scheduling conflict/i);

    // 5. Session status transitions: SCHEDULED -> CONFIRMED -> LIVE -> COMPLETED (and invalid COMPLETED -> LIVE blocked)
    await transitionSessionStatus(instSession, { sessionId: liveClass.id, status: 'CONFIRMED' });
    await transitionSessionStatus(instSession, { sessionId: liveClass.id, status: 'LIVE' });
    await transitionSessionStatus(instSession, { sessionId: liveClass.id, status: 'COMPLETED' });
    await expect(
      transitionSessionStatus(instSession, { sessionId: liveClass.id, status: 'LIVE' })
    ).rejects.toThrow(AppError);

    // 6. Cancellation blocks student meeting join
    await transitionSessionStatus(instSession, { sessionId: secondClass.id, status: 'CANCELLED' });
    await expect(getAuthorizedMeetingAccess(st1Session, secondClass.id)).rejects.toThrow(
      /cancelled/i
    );

    // 7. Student live classes list shows completed class + LATE attendance
    const stClasses = await getStudentLiveSessions(st1Session);
    const completedRow = stClasses.past.find((s) => s.sessionId === liveClass.id);
    expect(completedRow?.attendanceStatus).toBe('LATE');

    // 8. Private 1-on-1 session lifecycle (Booked -> Confirmed -> NO_SHOW)
    const oneOff = await createOffering(instSession, {
      courseId: course.id,
      label: 'Private 1-on-1',
      deliveryMode: 'ONE_TO_ONE',
      priceMinor: 3500,
      currency: 'USD',
      maxCapacity: 1,
    });
    await updateOfferingStatus(instSession, {
      offeringId: oneOff.id,
      status: 'OPEN_FOR_ENROLLMENT',
    });
    const avail = await createInstructorAvailability(instSession, {
      dayOfWeek: 4, // Thu
      startTimeLocal: '17:00',
      endTimeLocal: '18:00',
      timezone: 'Asia/Dhaka',
    });
    const slots = await generateBookingSlots(instSession, {
      availabilityId: avail.id,
      fromDateIso: '2027-04-08',
      daysAhead: 7,
      slotDurationMinutes: 60,
    });
    const booked = await bookOneToOneSlot(st1Session, {
      offeringId: oneOff.id,
      bookingSlotId: slots[0]!.id,
    });
    await transitionSessionStatus(instSession, {
      sessionId: booked.session.id,
      status: 'CONFIRMED',
    });
    const noShow = await transitionSessionStatus(instSession, {
      sessionId: booked.session.id,
      status: 'NO_SHOW',
    });
    expect(noShow.status).toBe('NO_SHOW');
  });
});
