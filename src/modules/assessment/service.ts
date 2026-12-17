import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import type { AuthenticatedSession } from '@/lib/auth';
import { requireAuth, requireWorkspacePermission } from '@/lib/authz';
import { AppError } from '@/lib/errors';
import { parseOrThrow } from '@/lib/validation';
import {
  evaluateQuizAnswers,
  generateCertificateCode,
  selectQuizQuestions,
  stripCorrectAnswers,
} from './grading';
import {
  addQuestionSchema,
  createAssignmentSchema,
  createQuizSchema,
  gradeAssignmentSchema,
  gradeQuizAttemptManuallySchema,
  issueCertificateSchema,
  startQuizAttemptSchema,
  submitAssignmentSchema,
  submitQuizAttemptSchema,
} from './schemas';

export async function createQuiz(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(createQuizSchema, rawInput);
  const course = await db.course.findFirst({ where: { id: input.courseId, deletedAt: null } });
  if (!course) throw new AppError('NOT_FOUND', 'Course not found.', 404);
  requireWorkspacePermission(session, course.workspaceId, 'course:manage');

  return db.quiz.create({
    data: {
      courseId: course.id,
      title: input.title,
      instructions: input.instructions ?? null,
      passingScorePct: input.passingScorePct,
      maxAttempts: input.maxAttempts,
      timeLimitMinutes: input.timeLimitMinutes ?? null,
      randomizeQuestions: input.randomizeQuestions,
      questionSampleSize: input.questionSampleSize ?? null,
    },
  });
}

export async function addQuestionToQuiz(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(addQuestionSchema, rawInput);
  const quiz = await db.quiz.findUnique({
    where: { id: input.quizId },
    include: { course: true },
  });
  if (!quiz) throw new AppError('NOT_FOUND', 'Quiz not found.', 404);
  requireWorkspacePermission(session, quiz.course.workspaceId, 'course:manage');

  const count = await db.question.count({ where: { quizId: quiz.id } });
  return db.question.create({
    data: {
      quizId: quiz.id,
      type: input.type,
      prompt: input.prompt,
      optionsJson: (input.optionsJson ?? undefined) as Prisma.InputJsonValue | undefined,
      correctAnswer: (input.correctAnswer ?? '') as Prisma.InputJsonValue,
      points: input.points,
      position: count,
    },
  });
}

export async function startQuizAttempt(session: AuthenticatedSession | null, rawInput: unknown) {
  const authed = requireAuth(session);
  const input = parseOrThrow(startQuizAttemptSchema, rawInput);

  const [enrollment, quiz] = await Promise.all([
    db.enrollment.findFirst({
      where: {
        id: input.enrollmentId,
        studentId: authed.userId,
        status: { in: ['ACTIVE', 'COMPLETED'] },
      },
      include: { offering: true },
    }),
    db.quiz.findUnique({
      where: { id: input.quizId },
      include: { questions: { orderBy: { position: 'asc' } } },
    }),
  ]);

  if (!enrollment || !quiz || enrollment.offering.courseId !== quiz.courseId) {
    throw new AppError('FORBIDDEN', 'Active enrollment in this quiz course is required.', 403);
  }
  if (quiz.questions.length === 0) {
    throw new AppError('INVALID_STATE', 'This quiz has no questions yet.', 409);
  }

  const priorCount = await db.quizAttempt.count({
    where: { quizId: quiz.id, enrollmentId: enrollment.id },
  });
  if (priorCount >= quiz.maxAttempts) {
    throw new AppError(
      'INVALID_STATE',
      `Maximum quiz attempts (${quiz.maxAttempts}) reached.`,
      409
    );
  }

  const selected = selectQuizQuestions(
    quiz.questions,
    quiz.randomizeQuestions,
    quiz.questionSampleSize
  );
  const now = new Date();
  const expiresAt = quiz.timeLimitMinutes
    ? new Date(now.getTime() + quiz.timeLimitMinutes * 60_000)
    : null;

  const attempt = await db.quizAttempt.create({
    data: {
      quizId: quiz.id,
      enrollmentId: enrollment.id,
      questionIds: selected.map((q) => q.id),
      answersJson: {},
      startedAt: now,
      expiresAt,
    },
  });

  return {
    attemptId: attempt.id,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    questions: stripCorrectAnswers(selected),
  };
}

export async function submitQuizAttempt(session: AuthenticatedSession | null, rawInput: unknown) {
  const authed = requireAuth(session);
  const input = parseOrThrow(submitQuizAttemptSchema, rawInput);

  const attempt = await db.quizAttempt.findUnique({
    where: { id: input.attemptId },
    include: {
      enrollment: true,
      quiz: { include: { questions: true } },
    },
  });

  if (!attempt || attempt.enrollment.studentId !== authed.userId) {
    throw new AppError('FORBIDDEN', 'Quiz attempt not found or unauthorized.', 403);
  }
  if (attempt.submittedAt !== null) {
    throw new AppError('INVALID_STATE', 'This quiz attempt was already submitted.', 409);
  }

  const now = new Date();
  if (attempt.expiresAt && now > attempt.expiresAt) {
    throw new AppError('INVALID_STATE', 'Quiz time limit has expired on the server.', 409);
  }

  const idSet = new Set(attempt.questionIds);
  const targetQuestions =
    attempt.questionIds.length > 0
      ? attempt.quiz.questions.filter((q) => idSet.has(q.id))
      : attempt.quiz.questions;

  const evaluation = evaluateQuizAnswers(targetQuestions, input.answers);
  const passed = !evaluation.needsManualGrading && evaluation.scorePct >= attempt.quiz.passingScorePct;

  const updated = await db.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      answersJson: input.answers as Prisma.InputJsonValue,
      scorePct: evaluation.scorePct,
      needsManualGrading: evaluation.needsManualGrading,
      passed,
      submittedAt: now,
    },
  });

  return {
    attempt: updated,
    evaluation,
  };
}

export async function gradeQuizAttemptManually(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(gradeQuizAttemptManuallySchema, rawInput);
  const attempt = await db.quizAttempt.findUnique({
    where: { id: input.attemptId },
    include: { quiz: { include: { course: true } } },
  });
  if (!attempt) throw new AppError('NOT_FOUND', 'Quiz attempt not found.', 404);
  requireWorkspacePermission(session, attempt.quiz.course.workspaceId, 'roster:manage');

  const finalScore = Math.min(100, (attempt.scorePct ?? 0) + input.manualScoreBonus);
  return db.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      manualScoreBonus: input.manualScoreBonus,
      scorePct: finalScore,
      needsManualGrading: false,
      passed: finalScore >= attempt.quiz.passingScorePct,
    },
  });
}

export async function createAssignment(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(createAssignmentSchema, rawInput);
  const course = await db.course.findFirst({ where: { id: input.courseId, deletedAt: null } });
  if (!course) throw new AppError('NOT_FOUND', 'Course not found.', 404);
  requireWorkspacePermission(session, course.workspaceId, 'course:manage');

  return db.assignment.create({
    data: {
      courseId: course.id,
      title: input.title,
      instructions: input.instructions,
      resourceKey: input.resourceKey ?? null,
      allowResubmission: input.allowResubmission,
      maxScore: input.maxScore,
      dueAt: input.dueAt ?? null,
    },
  });
}

export async function submitAssignment(session: AuthenticatedSession | null, rawInput: unknown) {
  const authed = requireAuth(session);
  const input = parseOrThrow(submitAssignmentSchema, rawInput);

  const [enrollment, assignment] = await Promise.all([
    db.enrollment.findFirst({
      where: {
        id: input.enrollmentId,
        studentId: authed.userId,
        status: { in: ['ACTIVE', 'COMPLETED'] },
      },
      include: { offering: true },
    }),
    db.assignment.findUnique({ where: { id: input.assignmentId } }),
  ]);

  if (!enrollment || !assignment || enrollment.offering.courseId !== assignment.courseId) {
    throw new AppError('FORBIDDEN', 'Active enrollment in this assignment course is required.', 403);
  }

  const now = new Date();
  if (assignment.dueAt && now > assignment.dueAt) {
    throw new AppError('INVALID_STATE', 'Assignment submission deadline has passed.', 409);
  }

  const latest = await db.assignmentSubmission.findFirst({
    where: { assignmentId: assignment.id, enrollmentId: enrollment.id },
    orderBy: { submittedAt: 'desc' },
  });

  if (
    latest &&
    latest.status !== 'RETURNED_FOR_RESUBMISSION' &&
    !assignment.allowResubmission
  ) {
    throw new AppError(
      'INVALID_STATE',
      'Assignment already submitted and resubmission is not permitted.',
      409
    );
  }

  return db.assignmentSubmission.create({
    data: {
      assignmentId: assignment.id,
      enrollmentId: enrollment.id,
      status: 'SUBMITTED',
      contentText: input.contentText ?? null,
      attachmentKey: input.attachmentKey ?? null,
      submittedAt: now,
    },
  });
}

export async function gradeAssignmentSubmission(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(gradeAssignmentSchema, rawInput);

  const submission = await db.assignmentSubmission.findUnique({
    where: { id: input.submissionId },
    include: {
      enrollment: true,
      assignment: { include: { course: true } },
    },
  });
  if (!submission) throw new AppError('NOT_FOUND', 'Submission not found.', 404);

  const { session: authed } = requireWorkspacePermission(
    session,
    submission.assignment.course.workspaceId,
    'roster:manage'
  );

  if (input.score > submission.assignment.maxScore) {
    throw new AppError(
      'VALIDATION_ERROR',
      `Score cannot exceed maxScore (${submission.assignment.maxScore}).`,
      422
    );
  }

  const nextStatus = input.returnForResubmission ? 'RETURNED_FOR_RESUBMISSION' : 'GRADED';

  return db.$transaction(async (tx) => {
    const updated = await tx.assignmentSubmission.update({
      where: { id: submission.id },
      data: {
        status: nextStatus,
        score: input.score,
        feedback: input.feedback ?? null,
        gradedById: authed.userId,
        gradedAt: new Date(),
      },
    });

    await tx.notification.create({
      data: {
        userId: submission.enrollment.studentId,
        type: 'ASSIGNMENT_GRADED',
        title: `Assignment ${nextStatus === 'GRADED' ? 'Graded' : 'Returned'}: ${submission.assignment.title}`,
        body: input.feedback ?? `Score: ${input.score} / ${submission.assignment.maxScore}`,
        actionUrl: '/student/assessments',
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: submission.assignment.course.workspaceId,
        action: `ASSIGNMENT_${nextStatus}`,
        entityType: 'ASSIGNMENT_SUBMISSION',
        entityId: submission.id,
        metadata: { score: input.score },
      },
    });

    return updated;
  });
}

/**
 * Evaluates strict completion conditions before issuing an immutable Certificate:
 * 1. Enrollment is ACTIVE or COMPLETED
 * 2. Lesson progress >= 100%
 * 3. Every course Quiz has at least one passed attempt
 * 4. Every course Assignment has at least one GRADED submission
 */
export async function issueCertificateIfEligible(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const authed = requireAuth(session);
  const input = parseOrThrow(issueCertificateSchema, rawInput);

  const enrollment = await db.enrollment.findUnique({
    where: { id: input.enrollmentId },
    include: {
      student: { select: { id: true, fullName: true } },
      certificate: true,
      offering: {
        include: {
          workspace: { select: { id: true, name: true } },
          course: {
            include: {
              quizzes: { select: { id: true, title: true } },
              assignments: { select: { id: true, title: true } },
            },
          },
        },
      },
    },
  });

  if (!enrollment) throw new AppError('NOT_FOUND', 'Enrollment not found.', 404);
  const isOwnerStudent = enrollment.studentId === authed.userId;
  if (!isOwnerStudent) {
    requireWorkspacePermission(session, enrollment.offering.workspace.id, 'roster:manage');
  }

  if (enrollment.certificate) {
    return enrollment.certificate;
  }

  if (enrollment.status !== 'ACTIVE' && enrollment.status !== 'COMPLETED') {
    throw new AppError(
      'INVALID_STATE',
      `Cannot issue certificate for ${enrollment.status} enrollment.`,
      409
    );
  }

  if (enrollment.progressPercent < 100) {
    throw new AppError(
      'INVALID_STATE',
      `All course lessons must be completed before certificate issuance (current: ${enrollment.progressPercent}%).`,
      409
    );
  }

  // Verify every quiz passed
  for (const quiz of enrollment.offering.course.quizzes) {
    const passedAttempt = await db.quizAttempt.findFirst({
      where: { quizId: quiz.id, enrollmentId: enrollment.id, passed: true },
    });
    if (!passedAttempt) {
      throw new AppError(
        'INVALID_STATE',
        `Required quiz "${quiz.title}" has not been passed yet.`,
        409
      );
    }
  }

  // Verify every assignment graded
  for (const asg of enrollment.offering.course.assignments) {
    const graded = await db.assignmentSubmission.findFirst({
      where: { assignmentId: asg.id, enrollmentId: enrollment.id, status: 'GRADED' },
    });
    if (!graded) {
      throw new AppError(
        'INVALID_STATE',
        `Required assignment "${asg.title}" has not been graded yet.`,
        409
      );
    }
  }

  return db.$transaction(async (tx) => {
    const cert = await tx.certificate.create({
      data: {
        enrollmentId: enrollment.id,
        verificationCode: generateCertificateCode(),
        templateKey: input.templateKey,
        studentNameSnapshot: enrollment.student.fullName,
        courseTitleSnapshot: enrollment.courseTitleSnapshot,
        issuerNameSnapshot: enrollment.offering.workspace.name,
      },
    });

    await tx.enrollment.update({
      where: { id: enrollment.id },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: enrollment.offering.workspace.id,
        action: 'CERTIFICATE_ISSUED',
        entityType: 'CERTIFICATE',
        entityId: cert.id,
        metadata: { verificationCode: cert.verificationCode },
      },
    });

    return cert;
  });
}

export async function verifyCertificateByCode(verificationCode: string) {
  return db.certificate.findUnique({
    where: { verificationCode: verificationCode.trim().toUpperCase() },
    select: {
      id: true,
      verificationCode: true,
      templateKey: true,
      studentNameSnapshot: true,
      courseTitleSnapshot: true,
      issuerNameSnapshot: true,
      issuedAt: true,
    },
  });
}
