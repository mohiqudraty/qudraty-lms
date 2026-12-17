import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { resolveSessionByRawToken } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { verifyMediaToken } from '@/integrations/media/signed-media-adapter';
import { registerUser } from '@/modules/identity/service';
import { createWorkspace } from '@/modules/workspace/service';
import {
  addCourseResource,
  createCourse,
  createLesson,
  createSection,
  ensureDefaultCategories,
  moderateCourse,
  publishApprovedCourse,
  submitCourseForReview,
} from '@/modules/catalog/service';
import {
  createOffering,
  reserveOfferingSeat,
  updateOfferingStatus,
} from '@/modules/scheduling/service';
import {
  getClassroomState,
  getProtectedResourceDownload,
  getProtectedVideoPlayback,
  getStudentDashboardData,
  updateLessonProgress,
} from '@/modules/learning/service';

try {
  process.loadEnvFile?.('.env');
} catch {
  // .env optional
}

const runId = `p13-${Date.now()}`;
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
      const enrollments = await db.enrollment.findMany({
        where: { offeringId: { in: offIds } },
        select: { id: true },
      });
      const enrIds = enrollments.map((e) => e.id);
      if (enrIds.length > 0) {
        await db.lessonProgress.deleteMany({ where: { enrollmentId: { in: enrIds } } });
        await db.enrollment.deleteMany({ where: { id: { in: enrIds } } });
      }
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

describe('Phase 13 Integration — Student Learning, Signed Video/Resource Protection, Cohort Unlock & Progress', () => {
  it('verifies enrolled access, unenrolled rejection, signed URLs, cohort unlock rule, completion, resume learning, and resource protection', async () => {
    const categories = await ensureDefaultCategories();
    const rootCat = categories.find((c) => c.parentId === null)!;

    const instReg = await registerUser({
      fullName: 'Learning Instructor',
      email: `lrn-inst-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const modReg = await registerUser({
      fullName: 'Learning Mod',
      email: `lrn-mod-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const enrolledReg = await registerUser({
      fullName: 'Enrolled Learner',
      email: `lrn-st1-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const unenrolledReg = await registerUser({
      fullName: 'Unenrolled Stranger',
      email: `lrn-st2-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    createdUserIds.push(instReg.user.id, modReg.user.id, enrolledReg.user.id, unenrolledReg.user.id);

    await db.userPlatformRole.create({
      data: { userId: modReg.user.id, role: 'COURSE_MODERATOR' },
    });

    let instSession = await resolveSessionByRawToken(instReg.session.rawToken);
    const modSession = await resolveSessionByRawToken(modReg.session.rawToken);
    const enrolledSession = await resolveSessionByRawToken(enrolledReg.session.rawToken);
    const unenrolledSession = await resolveSessionByRawToken(unenrolledReg.session.rawToken);

    const ws = await createWorkspace(instSession, {
      type: 'INDIVIDUAL',
      name: `Learning Studio ${runId}`,
      slug: `lrn-studio-${runId}`,
    });
    createdWorkspaceIds.push(ws.id);
    instSession = await resolveSessionByRawToken(instReg.session.rawToken);

    const course = await createCourse(instSession, {
      workspaceId: ws.id,
      title: `Protected Cohort Course ${runId}`,
      description: 'Testing protected video URLs, cohort section release, and resume learning.',
      categoryId: rootCat.id,
    });
    createdCourseIds.push(course.id);

    // Section 1 (unlocked immediately) + Section 2 (unlocks 30 days after cohort start!)
    const sec1 = await createSection(instSession, { courseId: course.id, title: 'Week 1: Foundations' });
    const sec2 = await createSection(instSession, { courseId: course.id, title: 'Week 5: Advanced' });
    await db.courseSection.update({ where: { id: sec2.id }, data: { unlockAfterDays: 30 } });

    const previewLesson = await createLesson(instSession, {
      sectionId: sec1.id,
      title: 'Welcome Preview',
      type: 'VIDEO',
      videoAssetId: 'vid_welcome_preview',
      isFreePreview: true,
    });
    const paidLesson = await createLesson(instSession, {
      sectionId: sec1.id,
      title: 'Deep Dive Video',
      type: 'VIDEO',
      videoAssetId: 'vid_paid_deep_dive',
      isFreePreview: false,
    });
    const futureLockedLesson = await createLesson(instSession, {
      sectionId: sec2.id,
      title: 'Future Week 5 Lesson',
      type: 'VIDEO',
      videoAssetId: 'vid_week5_locked',
      isFreePreview: false,
    });

    const resource = await addCourseResource(instSession, {
      courseId: course.id,
      lessonId: paidLesson.id,
      title: 'Workbook PDF',
      storageKey: 'private/workbooks/week1.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
    });

    await submitCourseForReview(instSession, { courseId: course.id });
    await moderateCourse(modSession, { courseId: course.id, decision: 'APPROVED' });
    await publishApprovedCourse(instSession, { courseId: course.id });

    // Cohort that started yesterday (so Week 1 is unlocked, Week 5 +30d is still locked!)
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const inSixtyDays = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
    const cohortOff = await createOffering(instSession, {
      courseId: course.id,
      label: 'Active Cohort',
      deliveryMode: 'COHORT',
      priceMinor: 9900,
      currency: 'USD',
      maxCapacity: 20,
      startsAt: yesterday,
      endsAt: inSixtyDays,
    });
    await updateOfferingStatus(instSession, {
      offeringId: cohortOff.id,
      status: 'OPEN_FOR_ENROLLMENT',
    });

    // Enroll student 1
    const enrollment = await reserveOfferingSeat(enrolledSession, {
      offeringId: cohortOff.id,
      confirmImmediately: true,
    });

    // 1. Free preview lesson accessible without enrollment
    const previewAccess = await getProtectedVideoPlayback(null, { lessonId: previewLesson.id });
    expect(previewAccess.playbackUrl).toContain('sig=');

    // 2. Unenrolled student REJECTED on paid lesson & protected resource
    await expect(
      getProtectedVideoPlayback(unenrolledSession, { lessonId: paidLesson.id })
    ).rejects.toThrow(AppError);
    await expect(
      getProtectedResourceDownload(unenrolledSession, {
        resourceId: resource.id,
        enrollmentId: enrollment.id,
      })
    ).rejects.toThrow(AppError);
    await expect(getClassroomState(unenrolledSession, enrollment.id)).rejects.toThrow(AppError);

    // 3. Enrolled student gets valid HMAC-signed playback URL & signed resource download URL
    const paidAccess = await getProtectedVideoPlayback(enrolledSession, {
      lessonId: paidLesson.id,
      enrollmentId: enrollment.id,
    });
    const urlObj = new URL(paidAccess.playbackUrl);
    expect(
      verifyMediaToken(
        'vid_paid_deep_dive',
        Number(urlObj.searchParams.get('exp')),
        urlObj.searchParams.get('sig')!
      )
    ).toBe(true);

    const resDownload = await getProtectedResourceDownload(enrolledSession, {
      resourceId: resource.id,
      enrollmentId: enrollment.id,
    });
    expect(resDownload.downloadUrl).toContain('sig=');

    // 4. Scheduled cohort release rule blocks Week 5 locked lesson (+30d)
    await expect(
      getProtectedVideoPlayback(enrolledSession, {
        lessonId: futureLockedLesson.id,
        enrollmentId: enrollment.id,
      })
    ).rejects.toThrow(/unlocks on/i);

    // 5. Lesson completion & progress persistence + Resume Learning position
    const prog1 = await updateLessonProgress(enrolledSession, {
      enrollmentId: enrollment.id,
      lessonId: paidLesson.id,
      completed: true,
      lastPositionSeconds: 245,
    });
    expect(prog1.progress.completed).toBe(true);
    expect(prog1.progress.lastPositionSeconds).toBe(245);
    expect(prog1.progressPercent).toBe(33); // 1 of 3 total lessons

    // Classroom state resumes right at paidLesson with saved 245s position & prev/next links!
    const classroom = await getClassroomState(enrolledSession, enrollment.id);
    expect(classroom.activeLesson?.id).toBe(paidLesson.id);
    expect(classroom.activeLesson?.lastPositionSeconds).toBe(245);
    expect(classroom.prevLessonId).toBe(previewLesson.id);
    expect(classroom.sections[1]?.unlocked).toBe(false);

    // 6. Student Dashboard aggregates enrolled courses, active cohorts & recent progress
    const dash = await getStudentDashboardData(enrolledSession);
    expect(dash.activeEnrollments).toHaveLength(1);
    expect(dash.activeCohorts).toHaveLength(1);
    expect(dash.recentProgress).toHaveLength(1);
  });
});
