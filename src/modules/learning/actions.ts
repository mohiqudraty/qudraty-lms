'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentSession } from '@/lib/auth';
import { okResponse, toErrorResult, type ApiEnvelope } from '@/lib/errors';
import { updateLessonProgress } from './service';

export async function updateLessonProgressAction(input: unknown): Promise<
  ApiEnvelope<{
    completed: boolean;
    lastPositionSeconds: number;
    progressPercent: number;
  }>
> {
  try {
    const session = await getCurrentSession();
    const res = await updateLessonProgress(session, input);
    revalidatePath('/student');
    return okResponse({
      completed: res.progress.completed,
      lastPositionSeconds: res.progress.lastPositionSeconds,
      progressPercent: res.progressPercent,
    });
  } catch (err) {
    return toErrorResult(err).body;
  }
}
