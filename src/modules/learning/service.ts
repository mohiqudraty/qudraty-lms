import { db } from '@/lib/db';
import type { AuthenticatedSession } from '@/lib/auth';
import { requireAuth } from '@/lib/authz';
import { AppError } from '@/lib/errors';
import { parseOrThrow } from '@/lib/validation';
import {
  getStorageProvider,
  getVideoProvider,
} from '@/integrations/media/signed-media-adapter';
import {
  lessonAccessSchema,
  resourceAccessSchema,
  updateLessonProgressSchema,
} from './schemas';

const VIDEO_URL_TTL_SECONDS = 600; // 10 minutes
const RESOURCE_URL_TTL_SECONDS = 300; // 5 minutes

export function isSectionUnlockedForOffering(input: {
  deliveryMode: string;
  unlockAfterDays: number | null;
  cohortStartsAt: Date | null;
  now?: Date;
}): { unlocked: boolean; unlocksAt: Date | null } {
  if (input.deliveryMode !== 'COHORT' || input.unlockAfterDays === null || !input.cohortStartsAt) {
    return { unlocked: true, unlocksAt: null };
  }
  const now = input.now ?? new Date();
  const unlocksAt = new Date(
    input.cohortStartsAt.getTime() + input.unlockAfterDays * 24 * 60 * 60 * 1000
  );
  return { unlocked: now >= unlocksAt, unlocksAt };
}

/**
 * Verifies lesson access across:
 * 1. Free preview on PUBLISHED course
 * 2. Active/Completed student enrollment + cohort schedule unlock rules
 */
export async function assertCanAccessLesson(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(lessonAccessSchema, rawInput);

  const lesson = await db.lesson.findFirst({
    where: { id: input.lessonId, deletedAt: null },
    include: {
      section: {
        include: { course: true },
      },
    },
  });

  if (!lesson || lesson.section.deletedAt !== null || lesson.section.course.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Lesson not found.', 404);
  }

  const course = lesson.section.course;

  // Free preview lessons on published courses are accessible without enrollment
  if (lesson.isFreePreview && course.status === 'PUBLISHED' && !input.enrollmentId) {
    return { lesson, enrollment: null };
  }

  const authed = requireAuth(session);

  if (course.status !== 'PUBLISHED' && course.status !== 'ARCHIVED') {
    throw new AppError('FORBIDDEN', 'Course content is not currently accessible.', 403);
  }

  const enrollment = await db.enrollment.findFirst({
    where: {
      ...(input.enrollmentId ? { id: input.enrollmentId } : {}),
      studentId: authed.userId,
      status: { in: ['ACTIVE', 'COMPLETED'] },
      offering: {
        courseId: course.id,
        status: { notIn: ['CANCELLED', 'DRAFT'] },
      },
    },
    include: {
      offering: {
        include: { cohort: true },
      },
    },
  });

  if (!enrollment) {
    throw new AppError(
      'FORBIDDEN',
      'Active enrollment in this course is required to access this lesson.',
      403
    );
  }

  const unlock = isSectionUnlockedForOffering({
    deliveryMode: enrollment.offering.deliveryMode,
    unlockAfterDays: lesson.section.unlockAfterDays,
    cohortStartsAt: enrollment.offering.cohort?.startsAt ?? enrollment.offering.startsAt,
  });

  if (!unlock.unlocked) {
    throw new AppError(
      'FORBIDDEN',
      `This cohort section unlocks on ${unlock.unlocksAt?.toISOString().slice(0, 10)}.`,
      403
    );
  }

  return { lesson, enrollment };
}

export async function getProtectedVideoPlayback(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const { lesson, enrollment } = await assertCanAccessLesson(session, rawInput);
  if (!lesson.videoAssetId) {
    throw new AppError('NOT_FOUND', 'No video asset attached to this lesson.', 404);
  }

  const videoProvider = getVideoProvider();
  const signed = await videoProvider.getSignedPlaybackUrl({
    assetId: lesson.videoAssetId,
    ttlSeconds: VIDEO_URL_TTL_SECONDS,
  });

  if (enrollment) {
    await db.lessonProgress.upsert({
      where: {
        enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId: lesson.id },
      },
      update: { lastAccessedAt: new Date() },
      create: {
        enrollmentId: enrollment.id,
        lessonId: lesson.id,
        lastAccessedAt: new Date(),
      },
    });
  }

  return {
    lessonId: lesson.id,
    provider: videoProvider.name,
    playbackUrl: signed.playbackUrl,
    expiresAt: signed.expiresAt,
  };
}

export async function getProtectedResourceDownload(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const authed = requireAuth(session);
  const input = parseOrThrow(resourceAccessSchema, rawInput);

  const resource = await db.courseResource.findFirst({
    where: { id: input.resourceId, deletedAt: null },
  });
  if (!resource) {
    throw new AppError('NOT_FOUND', 'Learning resource not found.', 404);
  }

  const enrollment = await db.enrollment.findFirst({
    where: {
      id: input.enrollmentId,
      studentId: authed.userId,
      status: { in: ['ACTIVE', 'COMPLETED'] },
      offering: { courseId: resource.courseId, status: { notIn: ['CANCELLED', 'DRAFT'] } },
    },
  });

  if (!enrollment) {
    throw new AppError(
      'FORBIDDEN',
      'Active enrollment is required to download this course resource.',
      403
    );
  }

  const storage = getStorageProvider();
  const signed = await storage.getSignedDownloadUrl({
    key: resource.storageKey,
    ttlSeconds: RESOURCE_URL_TTL_SECONDS,
  });

  return {
    resourceId: resource.id,
    title: resource.title,
    downloadUrl: signed.downloadUrl,
    expiresAt: signed.expiresAt,
  };
}

export async function updateLessonProgress(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(updateLessonProgressSchema, rawInput);
  const { lesson, enrollment } = await assertCanAccessLesson(session, {
    enrollmentId: input.enrollmentId,
    lessonId: input.lessonId,
  });

  if (!enrollment) {
    throw new AppError('FORBIDDEN', 'Enrollment required to persist lesson progress.', 403);
  }

  const now = new Date();
  return db.$transaction(async (tx) => {
    const progress = await tx.lessonProgress.upsert({
      where: {
        enrollmentId_lessonId: {
          enrollmentId: enrollment.id,
          lessonId: lesson.id,
        },
      },
      update: {
        ...(input.completed !== undefined
          ? { completed: input.completed, completedAt: input.completed ? now : null }
          : {}),
        ...(input.lastPositionSeconds !== undefined
          ? { lastPositionSeconds: input.lastPositionSeconds }
          : {}),
        lastAccessedAt: now,
      },
      create: {
        enrollmentId: enrollment.id,
        lessonId: lesson.id,
        completed: input.completed ?? false,
        completedAt: input.completed ? now : null,
        lastPositionSeconds: input.lastPositionSeconds ?? 0,
        lastAccessedAt: now,
      },
    });

    const [totalLessons, completedLessons] = await Promise.all([
      tx.lesson.count({
        where: {
          deletedAt: null,
          section: { courseId: enrollment.offering.courseId, deletedAt: null },
        },
      }),
      tx.lessonProgress.count({
        where: { enrollmentId: enrollment.id, completed: true },
      }),
    ]);

    const progressPercent =
      totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;

    await tx.enrollment.update({
      where: { id: enrollment.id },
      data: {
        progressPercent,
        ...(progressPercent === 100 && enrollment.status === 'ACTIVE'
          ? { completedAt: now }
          : {}),
      },
    });

    return { progress, progressPercent };
  });
}

export async function getClassroomState(
  session: AuthenticatedSession | null,
  enrollmentId: string,
  requestedLessonId?: string
) {
  const authed = requireAuth(session);

  const enrollment = await db.enrollment.findFirst({
    where: {
      id: enrollmentId,
      studentId: authed.userId,
      status: { in: ['ACTIVE', 'COMPLETED'] },
    },
    include: {
      offering: {
        include: {
          cohort: true,
          course: {
            include: {
              sections: {
                where: { deletedAt: null },
                orderBy: { position: 'asc' },
                include: {
                  lessons: {
                    where: { deletedAt: null },
                    orderBy: { position: 'asc' },
                  },
                },
              },
              resources: { where: { deletedAt: null } },
            },
          },
        },
      },
    },
  });

  if (!enrollment) {
    throw new AppError('FORBIDDEN', 'Active enrollment not found for this classroom.', 403);
  }

  const progressRows = await db.lessonProgress.findMany({
    where: { enrollmentId: enrollment.id },
    orderBy: { lastAccessedAt: 'desc' },
  });
  const progressMap = new Map(progressRows.map((p) => [p.lessonId, p]));

  const sections = enrollment.offering.course.sections.map((sec) => {
    const unlock = isSectionUnlockedForOffering({
      deliveryMode: enrollment.offering.deliveryMode,
      unlockAfterDays: sec.unlockAfterDays,
      cohortStartsAt: enrollment.offering.cohort?.startsAt ?? enrollment.offering.startsAt,
    });
    return {
      id: sec.id,
      title: sec.title,
      unlocked: unlock.unlocked,
      unlocksAt: unlock.unlocksAt,
      lessons: sec.lessons.map((l) => {
        const prog = progressMap.get(l.id);
        return {
          id: l.id,
          title: l.title,
          description: l.description,
          type: l.type,
          durationSeconds: l.durationSeconds,
          videoAssetId: unlock.unlocked ? l.videoAssetId : null,
          contentMarkdown: unlock.unlocked ? l.contentMarkdown : null,
          completed: prog?.completed ?? false,
          lastPositionSeconds: prog?.lastPositionSeconds ?? 0,
          unlocked: unlock.unlocked,
        };
      }),
    };
  });

  const flatUnlockedLessons = sections.flatMap((s) => s.lessons).filter((l) => l.unlocked);

  // Resume Learning: explicit requestedLessonId -> most recently accessed unlocked -> first incomplete -> first lesson
  const recentProgress = progressRows.find((p) =>
    flatUnlockedLessons.some((l) => l.id === p.lessonId)
  );
  const activeLesson =
    (requestedLessonId
      ? flatUnlockedLessons.find((l) => l.id === requestedLessonId)
      : undefined) ??
    (recentProgress
      ? flatUnlockedLessons.find((l) => l.id === recentProgress.lessonId)
      : undefined) ??
    flatUnlockedLessons.find((l) => !l.completed) ??
    flatUnlockedLessons[0] ??
    null;

  const activeIdx = activeLesson
    ? flatUnlockedLessons.findIndex((l) => l.id === activeLesson.id)
    : -1;
  const prevLessonId = activeIdx > 0 ? (flatUnlockedLessons[activeIdx - 1]?.id ?? null) : null;
  const nextLessonId =
    activeIdx >= 0 && activeIdx < flatUnlockedLessons.length - 1
      ? (flatUnlockedLessons[activeIdx + 1]?.id ?? null)
      : null;

  let signedPlayback: { playbackUrl: string; expiresAt: string } | null = null;
  if (activeLesson?.videoAssetId) {
    const videoProvider = getVideoProvider();
    signedPlayback = await videoProvider.getSignedPlaybackUrl({
      assetId: activeLesson.videoAssetId,
      ttlSeconds: VIDEO_URL_TTL_SECONDS,
    });
  }

  return {
    enrollment: {
      id: enrollment.id,
      courseTitle: enrollment.courseTitleSnapshot,
      offeringLabel: enrollment.offeringLabelSnapshot,
      deliveryMode: enrollment.offering.deliveryMode,
      progressPercent: enrollment.progressPercent,
    },
    sections,
    resources: enrollment.offering.course.resources.map((r) => ({
      id: r.id,
      title: r.title,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
    })),
    activeLesson,
    signedPlayback,
    prevLessonId,
    nextLessonId,
  };
}

export async function getStudentDashboardData(session: AuthenticatedSession | null) {
  const authed = requireAuth(session);
  const now = new Date();

  const enrollments = await db.enrollment.findMany({
    where: { studentId: authed.userId },
    include: {
      offering: {
        include: {
          course: { select: { id: true, slug: true, title: true } },
          sessions: {
            where: { startsAt: { gt: now }, status: { in: ['SCHEDULED', 'RESCHEDULED'] } },
            orderBy: { startsAt: 'asc' },
            take: 3,
          },
        },
      },
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      certificate: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const activeEnrollments = enrollments.filter(
    (e) => e.status === 'ACTIVE' || e.status === 'COMPLETED'
  );
  const activeEnrollmentIds = activeEnrollments.map((e) => e.id);
  const activeCourseIds = Array.from(new Set(activeEnrollments.map((e) => e.offering.course.id)));

  const [recentProgress, assignments, notifications] = await Promise.all([
    activeEnrollmentIds.length > 0
      ? db.lessonProgress.findMany({
          where: { enrollmentId: { in: activeEnrollmentIds } },
          orderBy: { lastAccessedAt: 'desc' },
          take: 5,
        })
      : [],
    activeCourseIds.length > 0
      ? db.assignment.findMany({
          where: { courseId: { in: activeCourseIds } },
          include: {
            course: { select: { title: true } },
            submissions: { where: { enrollmentId: { in: activeEnrollmentIds } } },
          },
          orderBy: { dueAt: 'asc' },
          take: 5,
        })
      : [],
    db.notification.findMany({
      where: { userId: authed.userId },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
  ]);

  const upcomingClasses = activeEnrollments
    .flatMap((e) =>
      e.offering.sessions.map((s) => ({
        sessionId: s.id,
        enrollmentId: e.id,
        courseTitle: e.courseTitleSnapshot,
        title: s.title,
        startsAt: s.startsAt,
        meetingJoinUrl: s.meetingJoinUrl,
      }))
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .slice(0, 6);

  const activeCohorts = activeEnrollments.filter((e) =>
    ['COHORT', 'GROUP_LIVE', 'HYBRID'].includes(e.offering.deliveryMode)
  );
  const pendingAssignments = assignments.filter((a) => a.submissions.length === 0);
  const certificates = enrollments.map((e) => e.certificate).filter((c) => c !== null);

  return {
    enrollments,
    activeEnrollments,
    activeCohorts,
    upcomingClasses,
    recentProgress,
    pendingAssignments,
    notifications,
    certificates,
  };
}
