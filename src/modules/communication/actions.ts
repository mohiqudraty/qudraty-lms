'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentSession } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import {
  markAllNotificationsRead,
  markNotificationRead,
  postDiscussionMessage,
  replyToDirectMessageThread,
  reportDiscussionMessage,
} from './service';

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const actor = await getCurrentSession();
  if (!actor) throw new AppError('UNAUTHENTICATED', 'Authentication required.', 401);
  const notificationId = String(formData.get('notificationId') ?? '');
  if (!notificationId) return;
  await markNotificationRead(actor, notificationId);
  revalidatePath('/notifications');
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const actor = await getCurrentSession();
  if (!actor) throw new AppError('UNAUTHENTICATED', 'Authentication required.', 401);
  await markAllNotificationsRead(actor);
  revalidatePath('/notifications');
}

export async function replyDirectMessageAction(formData: FormData): Promise<void> {
  const actor = await getCurrentSession();
  if (!actor) throw new AppError('UNAUTHENTICATED', 'Authentication required.', 401);
  const threadId = String(formData.get('threadId') ?? '');
  const body = String(formData.get('body') ?? '');
  if (!threadId || !body.trim()) return;
  await replyToDirectMessageThread(actor, { threadId, body });
  revalidatePath('/messages');
}

export async function postDiscussionAction(formData: FormData): Promise<void> {
  const actor = await getCurrentSession();
  if (!actor) throw new AppError('UNAUTHENTICATED', 'Authentication required.', 401);
  const offeringId = String(formData.get('offeringId') ?? '');
  const lessonId = String(formData.get('lessonId') ?? '') || undefined;
  const kind = String(formData.get('kind') ?? 'DISCUSSION') as
    | 'ANNOUNCEMENT'
    | 'DISCUSSION'
    | 'REPLY';
  const parentId = String(formData.get('parentId') ?? '') || undefined;
  const body = String(formData.get('body') ?? '');
  if (!offeringId || !body.trim()) return;
  await postDiscussionMessage(actor, { offeringId, lessonId, kind, parentId, body });
  revalidatePath('/student');
}

export async function reportDiscussionAction(formData: FormData): Promise<void> {
  const actor = await getCurrentSession();
  if (!actor) throw new AppError('UNAUTHENTICATED', 'Authentication required.', 401);
  const messageId = String(formData.get('messageId') ?? '');
  const reason = String(formData.get('reason') ?? '');
  if (!messageId || !reason.trim()) return;
  await reportDiscussionMessage(actor, { messageId, reason });
}
