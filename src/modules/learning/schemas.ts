import { z } from 'zod';

export const updateLessonProgressSchema = z.object({
  enrollmentId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean().optional(),
  lastPositionSeconds: z.number().int().min(0).optional(),
});

export const lessonAccessSchema = z.object({
  lessonId: z.string().min(1),
  enrollmentId: z.string().min(1).optional().nullable(),
});

export const resourceAccessSchema = z.object({
  resourceId: z.string().min(1),
  enrollmentId: z.string().min(1),
});
