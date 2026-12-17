import type { Course, CourseStatus } from '@prisma/client';
import { db } from '@/lib/db';
import type { AuthenticatedSession } from '@/lib/auth';
import { requirePlatformRole, requireWorkspacePermission } from '@/lib/authz';
import { AppError } from '@/lib/errors';
import { parseOrThrow } from '@/lib/validation';
import {
  addResourceSchema,
  courseIdSchema,
  createCourseSchema,
  createLessonSchema,
  createSectionSchema,
  moderateCourseSchema,
  reorderLessonsSchema,
  updateCourseSchema,
  updateLessonSchema,
  updateSectionSchema,
} from './schemas';

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'course'}-${Date.now().toString(36)}`;
}

async function assertCanManageCourse(
  session: AuthenticatedSession | null,
  courseId: string
): Promise<{ session: AuthenticatedSession; course: Course }> {
  const course = await db.course.findFirst({
    where: { id: courseId, deletedAt: null },
  });
  if (!course) {
    throw new AppError('NOT_FOUND', 'Course not found.', 404);
  }

  const { session: authed, membership } = requireWorkspacePermission(
    session,
    course.workspaceId,
    'course:manage'
  );

  // Academy Instructors can only manage courses they authored (Owner/Admin/Course-Staff manage any)
  if (
    membership.role === 'ACADEMY_INSTRUCTOR' &&
    course.createdById &&
    course.createdById !== authed.userId
  ) {
    throw new AppError(
      'FORBIDDEN',
      'Academy Instructors can only manage courses they authored or are assigned to.',
      403
    );
  }

  return { session: authed, course };
}

export async function ensureDefaultCategories() {
  const existing = await db.category.findMany({
    include: { children: true },
    orderBy: { name: 'asc' },
  });
  if (existing.length > 0) {
    return existing;
  }

  const roots = [
    {
      name: 'Language & Communication',
      slug: 'language-communication',
      subs: [
        { name: 'Spoken English', slug: 'spoken-english' },
        { name: 'IELTS Preparation', slug: 'ielts-preparation' },
      ],
    },
    {
      name: 'Software Engineering',
      slug: 'software-engineering',
      subs: [
        { name: 'Full-Stack Web', slug: 'full-stack-web' },
        { name: 'Databases & PostgreSQL', slug: 'databases-postgresql' },
      ],
    },
    {
      name: 'Business & Leadership',
      slug: 'business-leadership',
      subs: [{ name: 'Product Management', slug: 'product-management' }],
    },
  ];

  for (const root of roots) {
    const parent = await db.category.upsert({
      where: { slug: root.slug },
      update: {},
      create: { name: root.name, slug: root.slug },
    });
    for (const sub of root.subs) {
      await db.category.upsert({
        where: { slug: sub.slug },
        update: {},
        create: { name: sub.name, slug: sub.slug, parentId: parent.id },
      });
    }
  }

  return db.category.findMany({
    include: { children: true },
    orderBy: { name: 'asc' },
  });
}

export async function createCourse(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(createCourseSchema, rawInput);
  const { session: authed } = requireWorkspacePermission(
    session,
    input.workspaceId,
    'course:manage'
  );

  const slug = input.slug ?? slugify(input.title);
  const existingSlug = await db.course.findUnique({ where: { slug } });
  if (existingSlug) {
    throw new AppError('INVALID_STATE', 'A course with this slug already exists.', 409);
  }

  const course = await db.$transaction(async (tx) => {
    const created = await tx.course.create({
      data: {
        workspaceId: input.workspaceId,
        categoryId: input.categoryId,
        subcategoryId: input.subcategoryId || null,
        createdById: authed.userId,
        title: input.title,
        slug,
        subtitle: input.subtitle || null,
        description: input.description,
        level: input.level,
        language: input.language,
        thumbnailKey: input.thumbnailKey || null,
        learningObjectives: input.learningObjectives,
        requirements: input.requirements,
        targetAudience: input.targetAudience,
        status: 'DRAFT',
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: input.workspaceId,
        action: 'COURSE_CREATED',
        entityType: 'COURSE',
        entityId: created.id,
        metadata: { title: created.title, slug: created.slug },
      },
    });

    return created;
  });

  return course;
}

export async function updateCourse(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(updateCourseSchema, rawInput);
  const { session: authed, course } = await assertCanManageCourse(session, input.courseId);

  const updated = await db.$transaction(async (tx) => {
    const next = await tx.course.update({
      where: { id: course.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.subtitle !== undefined ? { subtitle: input.subtitle } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.subcategoryId !== undefined ? { subcategoryId: input.subcategoryId || null } : {}),
        ...(input.level !== undefined ? { level: input.level } : {}),
        ...(input.language !== undefined ? { language: input.language } : {}),
        ...(input.thumbnailKey !== undefined ? { thumbnailKey: input.thumbnailKey || null } : {}),
        ...(input.learningObjectives !== undefined
          ? { learningObjectives: input.learningObjectives }
          : {}),
        ...(input.requirements !== undefined ? { requirements: input.requirements } : {}),
        ...(input.targetAudience !== undefined ? { targetAudience: input.targetAudience } : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: course.workspaceId,
        action: 'COURSE_UPDATED',
        entityType: 'COURSE',
        entityId: course.id,
      },
    });

    return next;
  });

  return updated;
}

export async function createSection(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(createSectionSchema, rawInput);
  const { course } = await assertCanManageCourse(session, input.courseId);

  const count = await db.courseSection.count({
    where: { courseId: course.id, deletedAt: null },
  });

  return db.courseSection.create({
    data: {
      courseId: course.id,
      title: input.title,
      position: count,
    },
  });
}

export async function updateSection(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(updateSectionSchema, rawInput);
  const section = await db.courseSection.findFirst({
    where: { id: input.sectionId, deletedAt: null },
  });
  if (!section) {
    throw new AppError('NOT_FOUND', 'Section not found.', 404);
  }
  await assertCanManageCourse(session, section.courseId);

  return db.courseSection.update({
    where: { id: section.id },
    data: { title: input.title },
  });
}

export async function createLesson(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(createLessonSchema, rawInput);
  const section = await db.courseSection.findFirst({
    where: { id: input.sectionId, deletedAt: null },
  });
  if (!section) {
    throw new AppError('NOT_FOUND', 'Section not found.', 404);
  }
  await assertCanManageCourse(session, section.courseId);

  const count = await db.lesson.count({
    where: { sectionId: section.id, deletedAt: null },
  });

  return db.lesson.create({
    data: {
      sectionId: section.id,
      title: input.title,
      description: input.description || null,
      type: input.type,
      position: count,
      durationSeconds: input.durationSeconds ?? null,
      videoAssetId: input.videoAssetId || null,
      contentMarkdown: input.contentMarkdown || null,
      isFreePreview: input.isFreePreview,
    },
  });
}

export async function updateLesson(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(updateLessonSchema, rawInput);
  const lesson = await db.lesson.findFirst({
    where: { id: input.lessonId, deletedAt: null },
    include: { section: true },
  });
  if (!lesson) {
    throw new AppError('NOT_FOUND', 'Lesson not found.', 404);
  }
  await assertCanManageCourse(session, lesson.section.courseId);

  return db.lesson.update({
    where: { id: lesson.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.durationSeconds !== undefined ? { durationSeconds: input.durationSeconds } : {}),
      ...(input.videoAssetId !== undefined ? { videoAssetId: input.videoAssetId } : {}),
      ...(input.contentMarkdown !== undefined ? { contentMarkdown: input.contentMarkdown } : {}),
      ...(input.isFreePreview !== undefined ? { isFreePreview: input.isFreePreview } : {}),
    },
  });
}

export async function reorderLessons(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(reorderLessonsSchema, rawInput);
  const section = await db.courseSection.findFirst({
    where: { id: input.sectionId, deletedAt: null },
  });
  if (!section) {
    throw new AppError('NOT_FOUND', 'Section not found.', 404);
  }
  await assertCanManageCourse(session, section.courseId);

  const existingLessons = await db.lesson.findMany({
    where: { sectionId: section.id, deletedAt: null },
    select: { id: true },
  });
  const existingSet = new Set(existingLessons.map((l) => l.id));

  if (
    input.orderedLessonIds.length !== existingLessons.length ||
    input.orderedLessonIds.some((id) => !existingSet.has(id))
  ) {
    throw new AppError(
      'BAD_REQUEST',
      'Ordered lesson list must contain all active lessons of the section.',
      400
    );
  }

  await db.$transaction(
    input.orderedLessonIds.map((lessonId, index) =>
      db.lesson.update({
        where: { id: lessonId },
        data: { position: index },
      })
    )
  );

  return db.lesson.findMany({
    where: { sectionId: section.id, deletedAt: null },
    orderBy: { position: 'asc' },
  });
}

export async function addCourseResource(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(addResourceSchema, rawInput);
  const { course } = await assertCanManageCourse(session, input.courseId);

  return db.courseResource.create({
    data: {
      courseId: course.id,
      lessonId: input.lessonId || null,
      title: input.title,
      storageKey: input.storageKey,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    },
  });
}

export async function submitCourseForReview(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(courseIdSchema, rawInput);
  const { session: authed, course } = await assertCanManageCourse(session, input.courseId);

  const allowedSourceStates: CourseStatus[] = ['DRAFT', 'CHANGES_REQUESTED', 'REJECTED'];
  if (!allowedSourceStates.includes(course.status)) {
    throw new AppError(
      'INVALID_STATE',
      `Cannot submit a course from ${course.status} state.`,
      409
    );
  }

  const lessonCount = await db.lesson.count({
    where: {
      deletedAt: null,
      section: { courseId: course.id, deletedAt: null },
    },
  });
  if (lessonCount < 1) {
    throw new AppError(
      'INVALID_STATE',
      'Course must contain at least one section and one lesson before submission (BR-08).',
      409
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.course.update({
      where: { id: course.id },
      data: { status: 'IN_REVIEW', reviewFeedback: null },
    });
    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: course.workspaceId,
        action: 'COURSE_SUBMITTED_FOR_REVIEW',
        entityType: 'COURSE',
        entityId: course.id,
      },
    });
    return updated;
  });
}

export async function moderateCourse(session: AuthenticatedSession | null, rawInput: unknown) {
  const moderator = requirePlatformRole(session, ['COURSE_MODERATOR', 'SUPER_ADMIN']);
  const input = parseOrThrow(moderateCourseSchema, rawInput);

  const course = await db.course.findFirst({ where: { id: input.courseId, deletedAt: null } });
  if (!course) {
    throw new AppError('NOT_FOUND', 'Course not found.', 404);
  }
  if (course.status !== 'IN_REVIEW') {
    throw new AppError(
      'INVALID_STATE',
      `Only courses in IN_REVIEW can be moderated (current: ${course.status}).`,
      409
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.course.update({
      where: { id: course.id },
      data: {
        status: input.decision,
        reviewFeedback: input.feedback ?? null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: moderator.userId,
        workspaceId: course.workspaceId,
        action: `COURSE_MODERATED_${input.decision}`,
        entityType: 'COURSE',
        entityId: course.id,
        metadata: { feedback: input.feedback ?? null },
      },
    });
    return updated;
  });
}

export async function publishApprovedCourse(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(courseIdSchema, rawInput);
  const { session: authed, course } = await assertCanManageCourse(session, input.courseId);

  if (course.status !== 'APPROVED') {
    throw new AppError(
      'INVALID_STATE',
      `Only APPROVED courses can be published (current: ${course.status}).`,
      409
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.course.update({
      where: { id: course.id },
      data: { status: 'PUBLISHED' },
    });
    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: course.workspaceId,
        action: 'COURSE_PUBLISHED',
        entityType: 'COURSE',
        entityId: course.id,
      },
    });
    return updated;
  });
}

export async function archiveCourse(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(courseIdSchema, rawInput);
  const { session: authed, course } = await assertCanManageCourse(session, input.courseId);

  if (course.status !== 'PUBLISHED' && course.status !== 'APPROVED') {
    throw new AppError(
      'INVALID_STATE',
      `Only PUBLISHED or APPROVED courses can be archived (current: ${course.status}).`,
      409
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.course.update({
      where: { id: course.id },
      data: { status: 'ARCHIVED' },
    });
    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: course.workspaceId,
        action: 'COURSE_ARCHIVED',
        entityType: 'COURSE',
        entityId: course.id,
      },
    });
    return updated;
  });
}

export async function getCourseForBuilder(
  session: AuthenticatedSession | null,
  courseId: string
) {
  const { course } = await assertCanManageCourse(session, courseId);

  return db.course.findUnique({
    where: { id: course.id },
    include: {
      category: true,
      subcategory: true,
      sections: {
        where: { deletedAt: null },
        orderBy: { position: 'asc' },
        include: {
          lessons: {
            where: { deletedAt: null },
            orderBy: { position: 'asc' },
            include: { resources: { where: { deletedAt: null } } },
          },
        },
      },
      resources: { where: { deletedAt: null } },
    },
  });
}

export async function getWorkspaceDashboardData(
  session: AuthenticatedSession | null,
  workspaceId: string
) {
  const { session: authed } = requireWorkspacePermission(session, workspaceId, 'workspace:view');

  const [courses, offeringCount, studentCount, ledgerSum, notifications, activities] =
    await Promise.all([
      db.course.findMany({
        where: { workspaceId, deletedAt: null },
        include: {
          category: true,
          _count: { select: { sections: true, offerings: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      db.courseOffering.count({ where: { workspaceId } }),
      db.enrollment.count({
        where: { offering: { workspaceId }, status: { in: ['ACTIVE', 'COMPLETED'] } },
      }),
      db.ledgerEntry.aggregate({
        where: { workspaceId },
        _sum: { amountMinor: true },
      }),
      db.notification.findMany({
        where: { userId: authed.userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      db.auditLog.findMany({
        where: { workspaceId },
        include: { actor: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

  return {
    courses,
    draftCourses: courses.filter((c) => c.status === 'DRAFT' || c.status === 'CHANGES_REQUESTED'),
    publishedCourses: courses.filter((c) => c.status === 'PUBLISHED'),
    offeringCount,
    studentCount,
    netLedgerMinor: ledgerSum._sum.amountMinor ?? 0,
    notifications,
    activities,
  };
}
