import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import type { AuthenticatedSession } from '@/lib/auth';
import { requireAuth } from '@/lib/authz';
import { AppError } from '@/lib/errors';
import { parseOrThrow } from '@/lib/validation';
import { marketplaceSearchSchema, upsertReviewSchema } from './marketplace-schemas';

const PUBLIC_OFFERING_STATUSES = ['OPEN_FOR_ENROLLMENT', 'FULL', 'SCHEDULED'] as const;

export async function searchMarketplaceCourses(rawInput: unknown) {
  const input = parseOrThrow(marketplaceSearchSchema, rawInput);

  const offeringFilter: Prisma.CourseOfferingWhereInput = {
    status: input.availableOnly ? 'OPEN_FOR_ENROLLMENT' : { in: [...PUBLIC_OFFERING_STATUSES] },
    ...(input.deliveryMode ? { deliveryMode: input.deliveryMode } : {}),
    ...(input.instructorId ? { instructorId: input.instructorId } : {}),
    ...(input.minPriceMinor !== undefined || input.maxPriceMinor !== undefined
      ? {
          priceMinor: {
            ...(input.minPriceMinor !== undefined ? { gte: input.minPriceMinor } : {}),
            ...(input.maxPriceMinor !== undefined ? { lte: input.maxPriceMinor } : {}),
          },
        }
      : {}),
    ...(input.startAfter || input.startBefore
      ? {
          startsAt: {
            ...(input.startAfter ? { gte: input.startAfter } : {}),
            ...(input.startBefore ? { lte: input.startBefore } : {}),
          },
        }
      : {}),
  };

  const hasOfferingConstraint = Boolean(
    input.deliveryMode ||
      input.instructorId ||
      input.minPriceMinor !== undefined ||
      input.maxPriceMinor !== undefined ||
      input.availableOnly ||
      input.startAfter ||
      input.startBefore
  );

  const where: Prisma.CourseWhereInput = {
    status: 'PUBLISHED',
    deletedAt: null,
    workspace: {
      deletedAt: null,
      ...(input.academySlug ? { slug: input.academySlug, type: 'ACADEMY' } : {}),
    },
    ...(input.q
      ? {
          OR: [
            { title: { contains: input.q, mode: 'insensitive' } },
            { subtitle: { contains: input.q, mode: 'insensitive' } },
            { description: { contains: input.q, mode: 'insensitive' } },
            { workspace: { name: { contains: input.q, mode: 'insensitive' } } },
          ],
        }
      : {}),
    ...(input.category ? { category: { slug: input.category } } : {}),
    ...(input.subcategory ? { subcategory: { slug: input.subcategory } } : {}),
    ...(input.level ? { level: input.level } : {}),
    ...(input.language ? { language: input.language } : {}),
    ...(input.minRating !== undefined ? { avgRating: { gte: input.minRating } } : {}),
    // Require at least one public offering when filtering by offering attributes (or always show active public offerings)
    ...(hasOfferingConstraint ? { offerings: { some: offeringFilter } } : {}),
  };

  const orderBy: Prisma.CourseOrderByWithRelationInput[] =
    input.sort === 'rating_desc'
      ? [{ avgRating: 'desc' }, { createdAt: 'desc' }]
      : [{ createdAt: 'desc' }];

  const [total, rawCourses] = await Promise.all([
    db.course.count({ where }),
    db.course.findMany({
      where,
      orderBy,
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      select: {
        id: true,
        title: true,
        slug: true,
        subtitle: true,
        level: true,
        language: true,
        thumbnailKey: true,
        avgRating: true,
        reviewCount: true,
        createdAt: true,
        category: { select: { id: true, name: true, slug: true } },
        subcategory: { select: { id: true, name: true, slug: true } },
        workspace: { select: { id: true, name: true, slug: true, type: true, isVerified: true } },
        offerings: {
          where: { status: { in: [...PUBLIC_OFFERING_STATUSES] } },
          select: {
            id: true,
            label: true,
            deliveryMode: true,
            priceMinor: true,
            currency: true,
            maxCapacity: true,
            status: true,
            startsAt: true,
            instructor: {
              select: {
                id: true,
                fullName: true,
                instructorProfile: { select: { handle: true, isVerified: true } },
              },
            },
            _count: {
              select: {
                enrollments: { where: { status: { in: ['ACTIVE', 'PENDING_PAYMENT'] } } },
              },
            },
          },
          orderBy: { priceMinor: 'asc' },
        },
      },
    }),
  ]);

  const items = rawCourses.map((c) => {
    const prices = c.offerings.map((o) => o.priceMinor);
    const minPriceMinor = prices.length > 0 ? Math.min(...prices) : null;
    const deliveryModes = Array.from(new Set(c.offerings.map((o) => o.deliveryMode)));
    const hasOpenSeats = c.offerings.some(
      (o) =>
        o.status === 'OPEN_FOR_ENROLLMENT' &&
        (o.maxCapacity === null || o._count.enrollments < o.maxCapacity)
    );
    return {
      ...c,
      minPriceMinor,
      deliveryModes,
      hasOpenSeats,
      offeringCount: c.offerings.length,
    };
  });

  if (input.sort === 'price_asc') {
    items.sort((a, b) => (a.minPriceMinor ?? Number.MAX_SAFE_INTEGER) - (b.minPriceMinor ?? Number.MAX_SAFE_INTEGER));
  } else if (input.sort === 'price_desc') {
    items.sort((a, b) => (b.minPriceMinor ?? -1) - (a.minPriceMinor ?? -1));
  }

  const totalPages = Math.max(1, Math.ceil(total / input.pageSize));

  return {
    items,
    meta: {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages,
      hasNextPage: input.page < totalPages,
    },
  };
}

export async function getPublicCategories() {
  return db.category.findMany({
    where: { parentId: null },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      _count: {
        select: {
          courses: { where: { status: 'PUBLISHED', deletedAt: null } },
        },
      },
      children: {
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          _count: {
            select: {
              subcatCourses: { where: { status: 'PUBLISHED', deletedAt: null } },
            },
          },
        },
      },
    },
  });
}

/**
 * Strictly enforces public/private boundary:
 * - Only PUBLISHED, non-deleted courses
 * - Only OPEN_FOR_ENROLLMENT / FULL / SCHEDULED offerings
 * - Private lesson media/markdown is stripped unless lesson.isFreePreview === true
 * - Private CourseResource storage keys are NEVER exposed publicly
 */
export async function getPublicCourseDetailsBySlug(slug: string) {
  const course = await db.course.findFirst({
    where: {
      slug,
      status: 'PUBLISHED',
      deletedAt: null,
      workspace: { deletedAt: null },
    },
    select: {
      id: true,
      title: true,
      slug: true,
      subtitle: true,
      description: true,
      level: true,
      language: true,
      thumbnailKey: true,
      learningObjectives: true,
      requirements: true,
      targetAudience: true,
      avgRating: true,
      reviewCount: true,
      category: { select: { id: true, name: true, slug: true } },
      subcategory: { select: { id: true, name: true, slug: true } },
      workspace: {
        select: {
          id: true,
          name: true,
          slug: true,
          type: true,
          description: true,
          isVerified: true,
        },
      },
      sections: {
        where: { deletedAt: null },
        orderBy: { position: 'asc' },
        select: {
          id: true,
          title: true,
          position: true,
          lessons: {
            where: { deletedAt: null },
            orderBy: { position: 'asc' },
            select: {
              id: true,
              title: true,
              description: true,
              type: true,
              durationSeconds: true,
              isFreePreview: true,
              // Selected conditionally below — stripped for non-preview lessons!
              videoAssetId: true,
              contentMarkdown: true,
            },
          },
        },
      },
      offerings: {
        where: { status: { in: [...PUBLIC_OFFERING_STATUSES] } },
        orderBy: { priceMinor: 'asc' },
        select: {
          id: true,
          label: true,
          description: true,
          deliveryMode: true,
          priceMinor: true,
          currency: true,
          maxCapacity: true,
          waitlistEnabled: true,
          timezone: true,
          refundPolicy: true,
          startsAt: true,
          endsAt: true,
          status: true,
          instructor: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              bio: true,
              instructorProfile: {
                select: { handle: true, headline: true, bio: true, isVerified: true },
              },
            },
          },
          cohort: {
            select: { batchName: true, startsAt: true, endsAt: true },
          },
          sessions: {
            where: { status: { in: ['SCHEDULED', 'RESCHEDULED'] } },
            orderBy: { startsAt: 'asc' },
            take: 6,
            select: { id: true, title: true, startsAt: true, endsAt: true },
          },
          _count: {
            select: {
              enrollments: { where: { status: { in: ['ACTIVE', 'PENDING_PAYMENT'] } } },
              waitlists: { where: { status: 'WAITING' } },
            },
          },
        },
      },
      reviews: {
        where: { isVisible: true },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          student: { select: { fullName: true } },
        },
      },
    },
  });

  if (!course) return null;

  // Strip private videoAssetId & contentMarkdown on all non-preview lessons
  const safeSections = course.sections.map((sec) => ({
    ...sec,
    lessons: sec.lessons.map((les) => ({
      id: les.id,
      title: les.title,
      description: les.description,
      type: les.type,
      durationSeconds: les.durationSeconds,
      isFreePreview: les.isFreePreview,
      previewVideoAssetId: les.isFreePreview ? les.videoAssetId : null,
      previewContentMarkdown: les.isFreePreview ? les.contentMarkdown : null,
    })),
  }));

  const oneToOneInstructorIds = Array.from(
    new Set(
      course.offerings.filter((o) => o.deliveryMode === 'ONE_TO_ONE').map((o) => o.instructor.id)
    )
  );
  const openSlots =
    oneToOneInstructorIds.length > 0
      ? await db.bookingSlot.findMany({
          where: {
            instructorId: { in: oneToOneInstructorIds },
            status: 'OPEN',
            startsAt: { gt: new Date() },
          },
          orderBy: { startsAt: 'asc' },
          take: 20,
          select: { id: true, instructorId: true, startsAt: true, endsAt: true },
        })
      : [];

  return {
    course: {
      ...course,
      sections: safeSections,
    },
    openSlots,
  };
}

export async function getPublicInstructorProfile(handleOrId: string) {
  const user = await db.user.findFirst({
    where: {
      status: 'ACTIVE',
      OR: [{ id: handleOrId }, { instructorProfile: { handle: handleOrId } }],
    },
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      bio: true,
      instructorProfile: {
        select: { handle: true, headline: true, bio: true, isVerified: true },
      },
      taughtOfferings: {
        where: {
          status: { in: [...PUBLIC_OFFERING_STATUSES] },
          course: { status: 'PUBLISHED', deletedAt: null },
        },
        select: {
          id: true,
          label: true,
          deliveryMode: true,
          priceMinor: true,
          currency: true,
          maxCapacity: true,
          status: true,
          course: {
            select: { id: true, title: true, slug: true, avgRating: true, reviewCount: true },
          },
        },
      },
    },
  });

  return user;
}

export async function getPublicAcademyProfile(slug: string) {
  return db.workspace.findFirst({
    where: { slug, type: 'ACADEMY', deletedAt: null },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      logoUrl: true,
      isVerified: true,
      memberships: {
        where: { status: 'ACTIVE', role: { in: ['ACADEMY_OWNER', 'ACADEMY_INSTRUCTOR'] } },
        select: {
          role: true,
          user: {
            select: {
              id: true,
              fullName: true,
              bio: true,
              instructorProfile: { select: { handle: true, headline: true, isVerified: true } },
            },
          },
        },
      },
      courses: {
        where: { status: 'PUBLISHED', deletedAt: null },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          slug: true,
          subtitle: true,
          level: true,
          avgRating: true,
          reviewCount: true,
          offerings: {
            where: { status: { in: [...PUBLIC_OFFERING_STATUSES] } },
            select: { id: true, deliveryMode: true, priceMinor: true, currency: true, status: true },
          },
        },
      },
    },
  });
}

export async function upsertCourseReview(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const authed = requireAuth(session);
  const input = parseOrThrow(upsertReviewSchema, rawInput);

  // Only enrolled students (ACTIVE or COMPLETED in any offering of the course) may review
  const enrollment = await db.enrollment.findFirst({
    where: {
      studentId: authed.userId,
      status: { in: ['ACTIVE', 'COMPLETED'] },
      offering: { courseId: input.courseId },
    },
  });
  if (!enrollment) {
    throw new AppError(
      'FORBIDDEN',
      'Only enrolled students can submit a review for this course.',
      403
    );
  }

  return db.$transaction(async (tx) => {
    const review = await tx.courseReview.upsert({
      where: {
        courseId_studentId: { courseId: input.courseId, studentId: authed.userId },
      },
      update: {
        rating: input.rating,
        comment: input.comment ?? null,
      },
      create: {
        courseId: input.courseId,
        studentId: authed.userId,
        rating: input.rating,
        comment: input.comment ?? null,
      },
    });

    const agg = await tx.courseReview.aggregate({
      where: { courseId: input.courseId, isVisible: true },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await tx.course.update({
      where: { id: input.courseId },
      data: {
        avgRating: Number((agg._avg.rating ?? 0).toFixed(2)),
        reviewCount: agg._count.rating,
      },
    });

    return review;
  });
}
