import { z } from 'zod';

export const createQuizSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  instructions: z.string().trim().max(1500).optional().nullable(),
  passingScorePct: z.number().int().min(1).max(100).default(70),
  maxAttempts: z.number().int().min(1).max(20).default(3),
  timeLimitMinutes: z.number().int().min(1).max(240).optional().nullable(),
  randomizeQuestions: z.boolean().default(false),
  questionSampleSize: z.number().int().min(1).optional().nullable(),
});

export const addQuestionSchema = z.object({
  quizId: z.string().min(1),
  type: z.enum(['MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'SHORT_ANSWER']),
  prompt: z.string().trim().min(3).max(1000),
  optionsJson: z.array(z.string()).optional().nullable(),
  correctAnswer: z.unknown(),
  points: z.number().int().min(1).max(100).default(1),
});

export const startQuizAttemptSchema = z.object({
  enrollmentId: z.string().min(1),
  quizId: z.string().min(1),
});

export const submitQuizAttemptSchema = z.object({
  attemptId: z.string().min(1),
  answers: z.record(z.string(), z.unknown()),
});

export const gradeQuizAttemptManuallySchema = z.object({
  attemptId: z.string().min(1),
  manualScoreBonus: z.number().int().min(0).max(100),
});

export const createAssignmentSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(2).max(160),
  instructions: z.string().trim().min(5).max(3000),
  resourceKey: z.string().trim().max(500).optional().nullable(),
  allowResubmission: z.boolean().default(false),
  maxScore: z.number().int().min(1).max(1000).default(100),
  dueAt: z.coerce.date().optional().nullable(),
});

export const submitAssignmentSchema = z
  .object({
    enrollmentId: z.string().min(1),
    assignmentId: z.string().min(1),
    contentText: z.string().trim().max(10_000).optional().nullable(),
    attachmentKey: z.string().trim().max(500).optional().nullable(),
  })
  .refine((v) => Boolean(v.contentText || v.attachmentKey), {
    message: 'Provide text content or a file attachment key.',
  });

export const gradeAssignmentSchema = z.object({
  submissionId: z.string().min(1),
  score: z.number().int().min(0),
  feedback: z.string().trim().max(2000).optional(),
  returnForResubmission: z.boolean().default(false),
});

export const issueCertificateSchema = z.object({
  enrollmentId: z.string().min(1),
  templateKey: z.string().trim().min(2).max(60).default('qudraty-classic'),
});
