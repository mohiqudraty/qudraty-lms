'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentSession } from '@/lib/auth';
import { okResponse, toErrorResult, type ApiEnvelope } from '@/lib/errors';
import {
  addCourseResource,
  archiveCourse,
  createCourse,
  createLesson,
  createSection,
  publishApprovedCourse,
  reorderLessons,
  submitCourseForReview,
  updateCourse,
  updateLesson,
  updateSection,
} from './service';

export async function createCourseAction(
  input: unknown
): Promise<ApiEnvelope<{ courseId: string; slug: string }>> {
  try {
    const session = await getCurrentSession();
    const course = await createCourse(session, input);
    revalidatePath('/instructor');
    revalidatePath('/academy');
    return okResponse({ courseId: course.id, slug: course.slug });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function updateCourseAction(
  input: unknown
): Promise<ApiEnvelope<{ courseId: string }>> {
  try {
    const session = await getCurrentSession();
    const course = await updateCourse(session, input);
    revalidatePath(`/courses/${course.id}`);
    revalidatePath('/instructor');
    return okResponse({ courseId: course.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function createSectionAction(
  input: unknown
): Promise<ApiEnvelope<{ sectionId: string }>> {
  try {
    const session = await getCurrentSession();
    const section = await createSection(session, input);
    revalidatePath(`/courses/${section.courseId}`);
    return okResponse({ sectionId: section.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function updateSectionAction(
  input: unknown
): Promise<ApiEnvelope<{ sectionId: string }>> {
  try {
    const session = await getCurrentSession();
    const section = await updateSection(session, input);
    revalidatePath(`/courses/${section.courseId}`);
    return okResponse({ sectionId: section.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function createLessonAction(
  input: unknown
): Promise<ApiEnvelope<{ lessonId: string }>> {
  try {
    const session = await getCurrentSession();
    const lesson = await createLesson(session, input);
    revalidatePath('/instructor');
    return okResponse({ lessonId: lesson.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function updateLessonAction(
  input: unknown
): Promise<ApiEnvelope<{ lessonId: string }>> {
  try {
    const session = await getCurrentSession();
    const lesson = await updateLesson(session, input);
    revalidatePath('/instructor');
    return okResponse({ lessonId: lesson.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function reorderLessonsAction(
  input: unknown
): Promise<ApiEnvelope<{ count: number }>> {
  try {
    const session = await getCurrentSession();
    const lessons = await reorderLessons(session, input);
    revalidatePath('/instructor');
    return okResponse({ count: lessons.length });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function addCourseResourceAction(
  input: unknown
): Promise<ApiEnvelope<{ resourceId: string }>> {
  try {
    const session = await getCurrentSession();
    const resource = await addCourseResource(session, input);
    revalidatePath(`/courses/${resource.courseId}`);
    return okResponse({ resourceId: resource.id });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function submitCourseForReviewAction(
  input: unknown
): Promise<ApiEnvelope<{ status: string }>> {
  try {
    const session = await getCurrentSession();
    const course = await submitCourseForReview(session, input);
    revalidatePath(`/courses/${course.id}`);
    revalidatePath('/instructor');
    return okResponse({ status: course.status });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function publishCourseAction(
  input: unknown
): Promise<ApiEnvelope<{ status: string }>> {
  try {
    const session = await getCurrentSession();
    const course = await publishApprovedCourse(session, input);
    revalidatePath(`/courses/${course.id}`);
    revalidatePath('/instructor');
    return okResponse({ status: course.status });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function archiveCourseAction(
  input: unknown
): Promise<ApiEnvelope<{ status: string }>> {
  try {
    const session = await getCurrentSession();
    const course = await archiveCourse(session, input);
    revalidatePath(`/courses/${course.id}`);
    revalidatePath('/instructor');
    return okResponse({ status: course.status });
  } catch (err) {
    return toErrorResult(err).body;
  }
}
