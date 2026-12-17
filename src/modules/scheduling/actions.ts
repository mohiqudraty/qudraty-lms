'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentSession } from '@/lib/auth';
import { okResponse, toErrorResult, type ApiEnvelope } from '@/lib/errors';
import {
  bookOneToOneSlot,
  cancelSession,
  createInstructorAvailability,
  createOffering,
  createOneTimeSession,
  generateBookingSlots,
  generateRecurringSessions,
  joinOfferingWaitlist,
  rescheduleSession,
  reserveOfferingSeat,
  updateOfferingStatus,
} from './service';

export async function createOfferingAction(
  input: unknown
): Promise<ApiEnvelope<{ offeringId: string }>> {
  try {
    const session = await getCurrentSession();
    const offering = await createOffering(session, input);
    revalidatePath(`/courses/${offering.courseId}/offerings`);
    return okResponse({ offeringId: offering.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function updateOfferingStatusAction(
  input: unknown
): Promise<ApiEnvelope<{ status: string }>> {
  try {
    const session = await getCurrentSession();
    const updated = await updateOfferingStatus(session, input);
    revalidatePath(`/courses/${updated.courseId}/offerings`);
    return okResponse({ status: updated.status });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function createOneTimeSessionAction(
  input: unknown
): Promise<ApiEnvelope<{ sessionId: string }>> {
  try {
    const session = await getCurrentSession();
    const created = await createOneTimeSession(session, input);
    revalidatePath('/instructor/scheduling');
    return okResponse({ sessionId: created.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function generateRecurringSessionsAction(
  input: unknown
): Promise<ApiEnvelope<{ count: number }>> {
  try {
    const session = await getCurrentSession();
    const sessions = await generateRecurringSessions(session, input);
    revalidatePath('/instructor/scheduling');
    return okResponse({ count: sessions.length });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function rescheduleSessionAction(
  input: unknown
): Promise<ApiEnvelope<{ sessionId: string }>> {
  try {
    const session = await getCurrentSession();
    const updated = await rescheduleSession(session, input);
    revalidatePath('/instructor/scheduling');
    return okResponse({ sessionId: updated.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function cancelSessionAction(
  input: unknown
): Promise<ApiEnvelope<{ sessionId: string }>> {
  try {
    const session = await getCurrentSession();
    const cancelled = await cancelSession(session, input);
    revalidatePath('/instructor/scheduling');
    return okResponse({ sessionId: cancelled.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function createAvailabilityAction(
  input: unknown
): Promise<ApiEnvelope<{ availabilityId: string }>> {
  try {
    const session = await getCurrentSession();
    const created = await createInstructorAvailability(session, input);
    revalidatePath('/instructor/scheduling');
    return okResponse({ availabilityId: created.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function generateBookingSlotsAction(
  input: unknown
): Promise<ApiEnvelope<{ count: number }>> {
  try {
    const session = await getCurrentSession();
    const slots = await generateBookingSlots(session, input);
    revalidatePath('/instructor/scheduling');
    return okResponse({ count: slots.length });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function reserveSeatAction(
  input: unknown
): Promise<ApiEnvelope<{ enrollmentId: string; status: string }>> {
  try {
    const session = await getCurrentSession();
    const enrollment = await reserveOfferingSeat(session, input);
    revalidatePath('/student');
    return okResponse({ enrollmentId: enrollment.id, status: enrollment.status });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function bookOneToOneSlotAction(
  input: unknown
): Promise<ApiEnvelope<{ enrollmentId: string; sessionId: string }>> {
  try {
    const session = await getCurrentSession();
    const result = await bookOneToOneSlot(session, input);
    revalidatePath('/student');
    return okResponse({ enrollmentId: result.enrollment.id, sessionId: result.session.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function joinWaitlistAction(
  input: unknown
): Promise<ApiEnvelope<{ position: number }>> {
  try {
    const session = await getCurrentSession();
    const entry = await joinOfferingWaitlist(session, input);
    return okResponse({ position: entry.position });
  } catch (err) {
    return toErrorResult(err).body;
  }
}
