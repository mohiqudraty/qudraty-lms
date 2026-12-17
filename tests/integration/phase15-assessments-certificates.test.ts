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
  createOffering,
  reserveOfferingSeat,
  updateOfferingStatus,
} from '@/modules/scheduling/service';
import { updateLessonProgress } from '@/modules/learning/service';
import {
  addQuestionToQuiz,
  createAssignment,
  createQuiz,
  gradeAssignmentSubmission,
  issueCertificateIfEligible,
  startQuizAttempt,
  submitAssignment,
  submitQuizAttempt,
  verifyCertificateByCode,
} from '@/modules/assessment/service';

try {
  process.loadEnvFile?.('.env');
} catch {
  // .env optional
}

const runId = `p15-${Date.now()}`;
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
        await db.certificate.deleteMany({ where: { enrollmentId: { in: enrIds } } });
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

describe('Phase 15 Integration — Quizzes, Assignments, Grading Permissions & Verifiable Certificates', () => {
  it('verifies quiz attempt limits, server timer, answer stripping, assignment deadline/resubmission, grading RBAC, certificate eligibility & public verification', async () => {
    const categories = await ensureDefaultCategories();
    const rootCat = categories.find((c) => c.parentId === null)!;

    const instReg = await registerUser({
      fullName: 'Exam Instructor',
      email: `exm-inst-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const modReg = await registerUser({
      fullName: 'Exam Mod',
      email: `exm-mod-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    const stReg = await registerUser({
      fullName: 'Amina Graduate',
      email: `exm-st-${runId}@qudraty.test`,
      password: 'Password123!',
    });
    createdUserIds.push(instReg.user.id, modReg.user.id, stReg.user.id);
    await db.userPlatformRole.create({
      data: { userId: modReg.user.id, role: 'COURSE_MODERATOR' },
    });

    let instSession = await resolveSessionByRawToken(instReg.session.rawToken);
    const modSession = await resolveSessionByRawToken(modReg.session.rawToken);
    const stSession = await resolveSessionByRawToken(stReg.session.rawToken);

    const ws = await createWorkspace(instSession, {
      type: 'INDIVIDUAL',
      name: `Certification Studio ${runId}`,
      slug: `cert-studio-${runId}`,
    });
    createdWorkspaceIds.push(ws.id);
    instSession = await resolveSessionByRawToken(instReg.session.rawToken);

    const course = await createCourse(instSession, {
      workspaceId: ws.id,
      title: `Certified Speaking Track ${runId}`,
      description: 'Includes graded quiz, assignment, and verifiable completion certificate.',
      categoryId: rootCat.id,
    });
    createdCourseIds.push(course.id);
    const sec = await createSection(instSession, { courseId: course.id, title: 'Module 1' });
    const les = await createLesson(instSession, {
      sectionId: sec.id,
      title: 'Core Lesson',
      type: 'TEXT',
      contentMarkdown: 'Study material',
    });

    await submitCourseForReview(instSession, { courseId: course.id });
    await moderateCourse(modSession, { courseId: course.id, decision: 'APPROVED' });
    await publishApprovedCourse(instSession, { courseId: course.id });

    const offering = await createOffering(instSession, {
      courseId: course.id,
      label: 'Self-Paced Track',
      deliveryMode: 'SELF_PACED',
      priceMinor: 0,
      currency: 'USD',
    });
    await updateOfferingStatus(instSession, {
      offeringId: offering.id,
      status: 'OPEN_FOR_ENROLLMENT',
    });

    const enrollment = await reserveOfferingSeat(stSession, {
      offeringId: offering.id,
      confirmImmediately: true,
    });

    // 1. Create Quiz (maxAttempts = 2, timeLimitMinutes = 15, passingScorePct = 70) + Questions
    const quiz = await createQuiz(instSession, {
      courseId: course.id,
      title: 'Final Checkpoint Quiz',
      passingScorePct: 70,
      maxAttempts: 2,
      timeLimitMinutes: 15,
    });
    const q1 = await addQuestionToQuiz(instSession, {
      quizId: quiz.id,
      type: 'MCQ_SINGLE',
      prompt: 'Capital of Bangladesh?',
      optionsJson: ['Dhaka', 'Chittagong'],
      correctAnswer: 'Dhaka',
      points: 1,
    });
    const q2 = await addQuestionToQuiz(instSession, {
      quizId: quiz.id,
      type: 'TRUE_FALSE',
      prompt: 'Qudraty separates Course and Offering.',
      correctAnswer: true,
      points: 1,
    });

    // Attempt 1: verify answers stripped & simulate server-side timeout expiration!
    const att1 = await startQuizAttempt(stSession, { enrollmentId: enrollment.id, quizId: quiz.id });
    expect('correctAnswer' in att1.questions[0]!).toBe(false);

    await db.quizAttempt.update({
      where: { id: att1.attemptId },
      data: { expiresAt: new Date(Date.now() - 5_000) },
    });
    await expect(
      submitQuizAttempt(stSession, { attemptId: att1.attemptId, answers: { [q1.id]: 'Dhaka', [q2.id]: true } })
    ).rejects.toThrow(/time limit has expired/i);

    // Attempt 2: passes with 100%
    const att2 = await startQuizAttempt(stSession, { enrollmentId: enrollment.id, quizId: quiz.id });
    const sub2 = await submitQuizAttempt(stSession, {
      attemptId: att2.attemptId,
      answers: { [q1.id]: 'Dhaka', [q2.id]: true },
    });
    expect(sub2.evaluation.scorePct).toBe(100);
    expect(sub2.attempt.passed).toBe(true);

    // Attempt 3: blocked by maxAttempts = 2!
    await expect(
      startQuizAttempt(stSession, { enrollmentId: enrollment.id, quizId: quiz.id })
    ).rejects.toThrow(/Maximum quiz attempts/i);

    // 2. Assignment deadline enforcement (past dueAt rejected!)
    const expiredAsg = await createAssignment(instSession, {
      courseId: course.id,
      title: 'Expired Essay',
      instructions: 'Past due assignment for deadline test.',
      dueAt: new Date(Date.now() - 60_000),
    });
    await expect(
      submitAssignment(stSession, {
        enrollmentId: enrollment.id,
        assignmentId: expiredAsg.id,
        contentText: 'Late submission',
      })
    ).rejects.toThrow(/deadline has passed/i);
    // Clean up expired assignment so it doesn't block certificate eligibility below
    await db.assignment.delete({ where: { id: expiredAsg.id } });

    // 3. Active assignment: submit -> unauthorized student grading blocked -> instructor returns for resubmission -> student resubmits -> instructor grades!
    const activeAsg = await createAssignment(instSession, {
      courseId: course.id,
      title: 'Speaking Reflection Essay',
      instructions: 'Write a 200-word reflection on your fluency progress.',
      maxScore: 100,
      dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const firstSub = await submitAssignment(stSession, {
      enrollmentId: enrollment.id,
      assignmentId: activeAsg.id,
      contentText: 'First draft submission.',
    });

    // Student cannot grade their own submission (403 FORBIDDEN)
    await expect(
      gradeAssignmentSubmission(stSession, {
        submissionId: firstSub.id,
        score: 100,
        feedback: 'Self-graded!',
      })
    ).rejects.toThrow(AppError);

    // Instructor returns work for resubmission
    const returned = await gradeAssignmentSubmission(instSession, {
      submissionId: firstSub.id,
      score: 60,
      feedback: 'Please expand your examples and resubmit.',
      returnForResubmission: true,
    });
    expect(returned.status).toBe('RETURNED_FOR_RESUBMISSION');

    // Certificate STILL blocked (lessons incomplete & assignment not GRADED yet)
    await expect(
      issueCertificateIfEligible(stSession, { enrollmentId: enrollment.id })
    ).rejects.toThrow(/All course lessons must be completed/i);

    // Complete lesson -> still blocked because assignment is not GRADED yet
    await updateLessonProgress(stSession, {
      enrollmentId: enrollment.id,
      lessonId: les.id,
      completed: true,
    });
    await expect(
      issueCertificateIfEligible(stSession, { enrollmentId: enrollment.id })
    ).rejects.toThrow(/not been graded yet/i);

    // Student resubmits -> instructor grades as GRADED
    const secondSub = await submitAssignment(stSession, {
      enrollmentId: enrollment.id,
      assignmentId: activeAsg.id,
      contentText: 'Expanded final reflection with concrete examples.',
    });
    const graded = await gradeAssignmentSubmission(instSession, {
      submissionId: secondSub.id,
      score: 95,
      feedback: 'Outstanding improvement!',
      returnForResubmission: false,
    });
    expect(graded.status).toBe('GRADED');

    // 4. All completion criteria met -> Certificate issued & publicly verified!
    const cert = await issueCertificateIfEligible(stSession, {
      enrollmentId: enrollment.id,
      templateKey: 'qudraty-classic',
    });
    expect(cert.verificationCode).toMatch(/^QDR-\d{4}-[A-F0-9]{8}$/);

    const verified = await verifyCertificateByCode(cert.verificationCode);
    expect(verified?.studentNameSnapshot).toBe('Amina Graduate');
    expect(verified?.courseTitleSnapshot).toContain('Certified Speaking Track');
    expect(await verifyCertificateByCode('QDR-0000-INVALID')).toBeNull();
  });
});
