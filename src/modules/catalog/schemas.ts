import { z } from 'zod';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createCourseSchema = z.object({
  workspaceId: z.string().min(1),
  title: z.string().trim().min(3, 'Course title must be at least 3 characters').max(160),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(slugRegex, 'Slug must be lowercase letters, numbers, and hyphens')
    .optional(),
  subtitle: z.string().trim().max(260).optional(),
  description: z.string().trim().min(10, 'Detailed description must be at least 10 characters'),
  categoryId: z.string().min(1, 'Category is required'),
  subcategoryId: z.string().optional().nullable(),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced', 'All Levels']).default('Beginner'),
  language: z.string().trim().min(2).max(16).default('en'),
  thumbnailKey: z.string().trim().max(500).optional().nullable(),
  learningObjectives: z.array(z.string().trim().min(1)).default([]),
  requirements: z.array(z.string().trim().min(1)).default([]),
  targetAudience: z.array(z.string().trim().min(1)).default([]),
});

export const updateCourseSchema = createCourseSchema
  .omit({ workspaceId: true, slug: true })
  .partial()
  .extend({
    courseId: z.string().min(1),
  });

export const createSectionSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(2, 'Section title must be at least 2 characters').max(160),
});

export const updateSectionSchema = z.object({
  sectionId: z.string().min(1),
  title: z.string().trim().min(2).max(160),
});

export const createLessonSchema = z.object({
  sectionId: z.string().min(1),
  title: z.string().trim().min(2, 'Lesson title must be at least 2 characters').max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  type: z.enum(['VIDEO', 'TEXT', 'RESOURCE', 'QUIZ_REF', 'ASSIGNMENT_REF']).default('VIDEO'),
  durationSeconds: z.coerce.number().int().min(0).optional().nullable(),
  videoAssetId: z.string().trim().max(500).optional().nullable(),
  contentMarkdown: z.string().optional().nullable(),
  isFreePreview: z.boolean().default(false),
});

export const updateLessonSchema = createLessonSchema.omit({ sectionId: true }).partial().extend({
  lessonId: z.string().min(1),
});

export const reorderLessonsSchema = z.object({
  sectionId: z.string().min(1),
  orderedLessonIds: z.array(z.string().min(1)).min(1),
});

export const addResourceSchema = z.object({
  courseId: z.string().min(1),
  lessonId: z.string().optional().nullable(),
  title: z.string().trim().min(2).max(160),
  storageKey: z.string().trim().min(2).max(500),
  mimeType: z.string().trim().min(3).max(120).default('application/pdf'),
  sizeBytes: z.coerce.number().int().min(1).default(1024),
});

export const courseIdSchema = z.object({
  courseId: z.string().min(1),
});

export const moderateCourseSchema = z.object({
  courseId: z.string().min(1),
  decision: z.enum(['APPROVED', 'CHANGES_REQUESTED', 'REJECTED']),
  feedback: z.string().trim().max(1000).optional(),
});
