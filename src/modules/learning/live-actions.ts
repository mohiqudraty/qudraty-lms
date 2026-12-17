'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentSession } from '@/lib/auth';
import { okResponse, toErrorResult, type ApiEnvelope } from '@/lib/errors';
import {
  markSessionAttendance,
  publishSessionAnnouncement,
  transitionSessionStatus,
  updateLiveSession,
} from './live-service';

export async function updateLiveSessionAction(
  input: unknown
): Promise<ApiEnvelope<{ sessionId: string }>> {
  try {
    const session = await getCurrentSession();
    const updated = await updateLiveSession(session, input);
    revalidatePath(`/instructor/sessions/${updated.id}`);
    return okResponse({ sessionId: updated.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function transitionSessionStatusAction(
  input: unknown
): Promise<ApiEnvelope<{ status: string }>> {
  try {
    const session = await getCurrentSession();
    const updated = await transitionSessionStatus(session, input);
    revalidatePath(`/instructor/sessions/${updated.id}`);
    return okResponse({ status: updated.status });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function publishSessionAnnouncementAction(
  input: unknown
): Promise<ApiEnvelope<{ notifiedCount: number }>> {
  try {
    const session = await getCurrentSession();
    const res = await publishSessionAnnouncement(session, input);
    return okResponse({ notifiedCount: res.notifiedCount });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function markSessionAttendanceAction(
  input: unknown
): Promise<ApiEnvelope<{ count: number }>> {
  try {
    const session = await getCurrentSession();
    const rows = await markSessionAttendance(session, input);
    return okResponse({ count: rows.length });
  } catch (err) {
    return toErrorResult(err).body;
  }
}
