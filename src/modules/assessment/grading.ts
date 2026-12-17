import { randomBytes } from 'crypto';
import type { QuestionType } from '@prisma/client';

export interface EvaluatableQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  optionsJson: unknown;
  correctAnswer: unknown;
  points: number;
}

export interface StudentSafeQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  optionsJson: unknown;
  points: number;
}

/**
 * Strips correctAnswer before sending quiz questions to students (secure answer handling).
 */
export function stripCorrectAnswers(questions: EvaluatableQuestion[]): StudentSafeQuestion[] {
  return questions.map((q) => ({
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    optionsJson: q.optionsJson,
    points: q.points,
  }));
}

export function selectQuizQuestions<T>(
  pool: readonly T[],
  randomize: boolean,
  sampleSize?: number | null
): T[] {
  const copy = [...pool];
  if (randomize) {
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i]!;
      copy[i] = copy[j]!;
      copy[j] = tmp;
    }
  }
  if (sampleSize && sampleSize > 0 && sampleSize < copy.length) {
    return copy.slice(0, sampleSize);
  }
  return copy;
}

export interface EvaluationResult {
  earnedPoints: number;
  totalPoints: number;
  scorePct: number;
  needsManualGrading: boolean;
}

export function evaluateQuizAnswers(
  questions: readonly EvaluatableQuestion[],
  answers: Record<string, unknown>
): EvaluationResult {
  let earnedPoints = 0;
  let totalPoints = 0;
  let needsManualGrading = false;

  for (const q of questions) {
    totalPoints += q.points;
    const submitted = answers[q.id];

    if (q.type === 'SHORT_ANSWER') {
      needsManualGrading = true;
      continue;
    }

    if (q.type === 'MCQ_SINGLE') {
      if (
        typeof submitted === 'string' &&
        typeof q.correctAnswer === 'string' &&
        submitted.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()
      ) {
        earnedPoints += q.points;
      }
      continue;
    }

    if (q.type === 'TRUE_FALSE') {
      const normSub =
        typeof submitted === 'boolean'
          ? submitted
          : typeof submitted === 'string'
            ? submitted.toLowerCase() === 'true'
            : null;
      const normExp =
        typeof q.correctAnswer === 'boolean'
          ? q.correctAnswer
          : typeof q.correctAnswer === 'string'
            ? q.correctAnswer.toLowerCase() === 'true'
            : null;
      if (normSub !== null && normExp !== null && normSub === normExp) {
        earnedPoints += q.points;
      }
      continue;
    }

    if (q.type === 'MCQ_MULTI') {
      if (Array.isArray(submitted) && Array.isArray(q.correctAnswer)) {
        const subSet = new Set(submitted.map((v) => String(v).trim().toLowerCase()));
        const expSet = new Set(q.correctAnswer.map((v) => String(v).trim().toLowerCase()));
        if (subSet.size === expSet.size && [...expSet].every((v) => subSet.has(v))) {
          earnedPoints += q.points;
        }
      }
    }
  }

  const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  return { earnedPoints, totalPoints, scorePct, needsManualGrading };
}

export function generateCertificateCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = randomBytes(4).toString('hex').toUpperCase();
  return `QDR-${year}-${suffix}`;
}
