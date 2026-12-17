'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentSession } from '@/lib/auth';
import { okResponse, toErrorResult, type ApiEnvelope } from '@/lib/errors';
import {
  gradeAssignmentSubmission,
  issueCertificateIfEligible,
  submitAssignment,
  submitQuizAttempt,
} from './service';

export async function submitQuizAttemptAction(
  input: unknown
): Promise<ApiEnvelope<{ scorePct: number; passed: boolean }>> {
  try {
    const session = await getCurrentSession();
    const res = await submitQuizAttempt(session, input);
    revalidatePath('/student/assessments');
    return okResponse({
      scorePct: res.evaluation.scorePct,
      passed: Boolean(res.attempt.passed),
    });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function submitAssignmentAction(
  input: unknown
): Promise<ApiEnvelope<{ submissionId: string }>> {
  try {
    const session = await getCurrentSession();
    const sub = await submitAssignment(session, input);
    revalidatePath('/student/assessments');
    return okResponse({ submissionId: sub.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function gradeAssignmentAction(
  input: unknown
): Promise<ApiEnvelope<{ status: string; score: number | null }>> {
  try {
    const session = await getCurrentSession();
    const graded = await gradeAssignmentSubmission(session, input);
    return okResponse({ status: graded.status, score: graded.score });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function issueCertificateAction(
  input: unknown
): Promise<ApiEnvelope<{ verificationCode: string }>> {
  try {
    const session = await getCurrentSession();
    const cert = await issueCertificateIfEligible(session, input);
    revalidatePath('/student/assessments');
    revalidatePath('/student');
    return okResponse({ verificationCode: cert.verificationCode });
  } catch (err) {
    return toErrorResult(err).body;
  }
}
