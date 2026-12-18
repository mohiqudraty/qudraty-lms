'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentSession } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import {
  moderateCourse,
  reviewPayoutRequest,
  reviewWorkspaceApplication,
  updateSupportCase,
  updateUserAccountStatus,
} from './service';

async function requireAdminActor() {
  const actor = await getCurrentSession();
  if (!actor) throw new AppError('UNAUTHENTICATED', 'Authentication required.', 401);
  return actor;
}

export async function moderateCourseAction(formData: FormData): Promise<void> {
  const actor = await requireAdminActor();
  const courseId = String(formData.get('courseId') ?? '');
  const decision = String(formData.get('decision') ?? '') as
    | 'APPROVED'
    | 'REJECTED'
    | 'CHANGES_REQUESTED'
    | 'UNPUBLISH';
  const feedback = String(formData.get('feedback') ?? 'Reviewed by platform moderator.');
  if (!courseId || !decision) return;
  await moderateCourse(actor, { courseId, decision, feedback });
  revalidatePath('/admin');
}

export async function reviewApplicationAction(formData: FormData): Promise<void> {
  const actor = await requireAdminActor();
  const applicationId = String(formData.get('applicationId') ?? '');
  const decision = String(formData.get('decision') ?? '') as 'APPROVED' | 'REJECTED';
  const feedback = String(formData.get('feedback') ?? 'Reviewed by Qudraty LMS.');
  if (!applicationId || !decision) return;
  await reviewWorkspaceApplication(actor, { applicationId, decision, feedback });
  revalidatePath('/admin');
}

export async function reviewPayoutAction(formData: FormData): Promise<void> {
  const actor = await requireAdminActor();
  const payoutId = String(formData.get('payoutId') ?? '');
  const decision = String(formData.get('decision') ?? '') as 'APPROVED' | 'SETTLED' | 'REJECTED';
  const referenceNote = String(formData.get('referenceNote') ?? 'Processed by Finance Admin.');
  if (!payoutId || !decision) return;
  await reviewPayoutRequest(actor, { payoutId, decision, referenceNote });
  revalidatePath('/admin');
}

export async function toggleUserStatusAction(formData: FormData): Promise<void> {
  const actor = await requireAdminActor();
  const targetUserId = String(formData.get('targetUserId') ?? '');
  const status = String(formData.get('status') ?? '') as 'ACTIVE' | 'SUSPENDED';
  const reason = String(formData.get('reason') ?? 'Administrative status update.');
  if (!targetUserId || !status) return;
  await updateUserAccountStatus(actor, { targetUserId, status, reason });
  revalidatePath('/admin');
}

export async function updateSupportCaseAction(formData: FormData): Promise<void> {
  const actor = await requireAdminActor();
  const caseId = String(formData.get('caseId') ?? '');
  const status = String(formData.get('status') ?? '') as
    | 'OPEN'
    | 'IN_PROGRESS'
    | 'RESOLVED'
    | 'CLOSED';
  const adminNotes = String(formData.get('adminNotes') ?? '');
  if (!caseId || !status) return;
  await updateSupportCase(actor, { caseId, status, adminNotes });
  revalidatePath('/admin');
}
