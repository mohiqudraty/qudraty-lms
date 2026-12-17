import { Prisma, type CourseOffering } from '@prisma/client';
import { db } from '@/lib/db';
import type { AuthenticatedSession } from '@/lib/auth';
import { requireAuth, requireWorkspacePermission } from '@/lib/authz';
import { AppError } from '@/lib/errors';
import {
  generateRecurringSessionWindows,
  localWallTimeToUtc,
} from '@/lib/scheduling-time';
import { parseOrThrow } from '@/lib/validation';
import {
  bookOneToOneSlotSchema,
  cancelSessionSchema,
  createAvailabilitySchema,
  createOfferingSchema,
  createOneTimeSessionSchema,
  generateRecurringSessionsSchema,
  generateSlotsSchema,
  joinWaitlistSchema,
  rescheduleSessionSchema,
  reserveSeatSchema,
  updateOfferingStatusSchema,
} from './schemas';

function translatePgConflict(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      throw new AppError(
        'DUPLICATE_ENROLLMENT',
        'A duplicate active record or enrollment already exists.',
        409
      );
    }
    if (err.code === 'P2004' || err.message.includes('no_overlapping_instructor_sessions')) {
      throw new AppError(
        'SCHEDULE_CONFLICT',
        'Instructor scheduling conflict: an overlapping session already exists.',
        409
      );
    }
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('no_overlapping_instructor_sessions') || msg.includes('23P01')) {
    throw new AppError(
      'SCHEDULE_CONFLICT',
      'Instructor scheduling conflict: an overlapping session already exists across workspaces.',
      409
    );
  }
  if (msg.includes('uniq_student_active_offering_enrollment') || msg.includes('23505')) {
    throw new AppError(
      'DUPLICATE_ENROLLMENT',
      'You already have an active or pending enrollment in this offering.',
      409
    );
  }
  throw err;
}

async function assertCanManageOffering(
  session: AuthenticatedSession | null,
  offeringId: string
): Promise<{ session: AuthenticatedSession; offering: CourseOffering }> {
  const offering = await db.courseOffering.findUnique({ where: { id: offeringId } });
  if (!offering) {
    throw new AppError('NOT_FOUND', 'Course offering not found.', 404);
  }
  const { session: authed } = requireWorkspacePermission(
    session,
    offering.workspaceId,
    'schedule:manage'
  );
  return { session: authed, offering };
}

export async function createOffering(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(createOfferingSchema, rawInput);

  const course = await db.course.findFirst({
    where: { id: input.courseId, deletedAt: null },
  });
  if (!course) {
    throw new AppError('NOT_FOUND', 'Parent course not found.', 404);
  }

  const { session: authed } = requireWorkspacePermission(
    session,
    course.workspaceId,
    'course:manage'
  );

  const assignedInstructorId = input.instructorId ?? authed.userId;
  const effectiveMaxCapacity =
    input.deliveryMode === 'ONE_TO_ONE'
      ? 1
      : input.deliveryMode === 'SELF_PACED'
        ? (input.maxCapacity ?? null)
        : (input.maxCapacity ?? 8);

  const needsCohort =
    input.deliveryMode === 'COHORT' ||
    input.deliveryMode === 'GROUP_LIVE' ||
    input.deliveryMode === 'HYBRID';

  const offering = await db.$transaction(async (tx) => {
    const created = await tx.courseOffering.create({
      data: {
        courseId: course.id,
        workspaceId: course.workspaceId,
        instructorId: assignedInstructorId,
        label: input.label,
        description: input.description ?? null,
        deliveryMode: input.deliveryMode,
        priceMinor: input.priceMinor,
        currency: input.currency,
        maxCapacity: effectiveMaxCapacity,
        minEnrollment: input.minEnrollment ?? null,
        waitlistEnabled: input.waitlistEnabled,
        timezone: input.timezone,
        refundPolicy: input.refundPolicy ?? 'Standard Qudraty refund policy',
        enrollmentOpensAt: input.enrollmentOpensAt ?? null,
        enrollmentClosesAt: input.enrollmentClosesAt ?? null,
        startsAt: input.startsAt ?? null,
        endsAt: input.endsAt ?? null,
        status: 'DRAFT',
        ...(needsCohort && input.startsAt && input.endsAt
          ? {
              cohort: {
                create: {
                  batchName: input.batchName ?? input.label,
                  startsAt: input.startsAt,
                  endsAt: input.endsAt,
                  minEnrollment: input.minEnrollment ?? null,
                  recurrenceRule: input.recurrenceRule ?? null,
                },
              },
            }
          : {}),
      },
      include: { cohort: true },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: course.workspaceId,
        action: 'OFFERING_CREATED',
        entityType: 'COURSE_OFFERING',
        entityId: created.id,
        metadata: {
          deliveryMode: created.deliveryMode,
          maxCapacity: created.maxCapacity,
        },
      },
    });

    return created;
  });

  return offering;
}

export async function updateOfferingStatus(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(updateOfferingStatusSchema, rawInput);
  const { session: authed, offering } = await assertCanManageOffering(session, input.offeringId);

  if (input.status === 'OPEN_FOR_ENROLLMENT' || input.status === 'SCHEDULED') {
    const course = await db.course.findUnique({ where: { id: offering.courseId } });
    if (!course || course.status !== 'PUBLISHED') {
      throw new AppError(
        'INVALID_STATE',
        'Offering cannot open for enrollment until its parent Course is PUBLISHED (BR-08).',
        409
      );
    }
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.courseOffering.update({
      where: { id: offering.id },
      data: { status: input.status },
    });

    // Cancelling an offering cancels all future scheduled/rescheduled sessions
    if (input.status === 'CANCELLED') {
      await tx.session.updateMany({
        where: {
          offeringId: offering.id,
          status: { in: ['SCHEDULED', 'RESCHEDULED'] },
        },
        data: { status: 'CANCELLED' },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: offering.workspaceId,
        action: `OFFERING_STATUS_${input.status}`,
        entityType: 'COURSE_OFFERING',
        entityId: offering.id,
      },
    });

    return updated;
  });
}

export async function createOneTimeSession(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(createOneTimeSessionSchema, rawInput);
  const { offering } = await assertCanManageOffering(session, input.offeringId);

  try {
    return await db.session.create({
      data: {
        offeringId: offering.id,
        instructorId: offering.instructorId,
        title: input.title,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        meetingJoinUrl: input.meetingJoinUrl ?? null,
        status: 'SCHEDULED',
      },
    });
  } catch (err) {
    translatePgConflict(err);
  }
}

export async function generateRecurringSessions(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(generateRecurringSessionsSchema, rawInput);
  const { offering } = await assertCanManageOffering(session, input.offeringId);

  const windows = generateRecurringSessionWindows({
    startDateIso: input.startDateIso,
    daysOfWeek: input.daysOfWeek,
    startTimeLocal: input.startTimeLocal,
    durationMinutes: input.durationMinutes,
    timezone: input.timezone,
    occurrencesCount: input.occurrencesCount,
    breakDatesIso: input.breakDatesIso,
  });

  try {
    return await db.$transaction(async (tx) => {
      const created = [];
      for (let i = 0; i < windows.length; i++) {
        const w = windows[i]!;
        const s = await tx.session.create({
          data: {
            offeringId: offering.id,
            instructorId: offering.instructorId,
            title: `${input.titlePrefix} #${i + 1}`,
            startsAt: w.startsAt,
            endsAt: w.endsAt,
            status: 'SCHEDULED',
          },
        });
        created.push(s);
      }
      return created;
    });
  } catch (err) {
    translatePgConflict(err);
  }
}

export async function rescheduleSession(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(rescheduleSessionSchema, rawInput);
  const existing = await db.session.findUnique({
    where: { id: input.sessionId },
    include: { offering: true },
  });
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Session not found.', 404);
  }
  requireWorkspacePermission(session, existing.offering.workspaceId, 'schedule:manage');

  try {
    return await db.session.update({
      where: { id: existing.id },
      data: {
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        status: 'RESCHEDULED',
      },
    });
  } catch (err) {
    translatePgConflict(err);
  }
}

export async function cancelSession(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(cancelSessionSchema, rawInput);
  const existing = await db.session.findUnique({
    where: { id: input.sessionId },
    include: { offering: true },
  });
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Session not found.', 404);
  }
  requireWorkspacePermission(session, existing.offering.workspaceId, 'schedule:manage');

  return db.$transaction(async (tx) => {
    const cancelled = await tx.session.update({
      where: { id: existing.id },
      data: { status: 'CANCELLED' },
    });
    if (existing.bookingSlotId) {
      await tx.bookingSlot.update({
        where: { id: existing.bookingSlotId },
        data: { status: 'OPEN', holdExpiresAt: null },
      });
    }
    return cancelled;
  });
}

export async function createInstructorAvailability(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const authed = requireAuth(session);
  const input = parseOrThrow(createAvailabilitySchema, rawInput);

  if (input.endTimeLocal <= input.startTimeLocal) {
    throw new AppError('VALIDATION_ERROR', 'End time must be after start time.', 422);
  }

  return db.instructorAvailability.create({
    data: {
      instructorId: authed.userId,
      dayOfWeek: input.dayOfWeek,
      startTimeLocal: input.startTimeLocal,
      endTimeLocal: input.endTimeLocal,
      timezone: input.timezone,
      isActive: true,
    },
  });
}

export async function generateBookingSlots(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const authed = requireAuth(session);
  const input = parseOrThrow(generateSlotsSchema, rawInput);

  const avail = await db.instructorAvailability.findFirst({
    where: { id: input.availabilityId, instructorId: authed.userId, isActive: true },
  });
  if (!avail) {
    throw new AppError('NOT_FOUND', 'Availability rule not found.', 404);
  }

  const [yStr, mStr, dStr] = input.fromDateIso.split('-');
  const cursor = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
  const createdSlots = [];

  for (let i = 0; i < input.daysAhead; i++) {
    if (cursor.getUTCDay() === avail.dayOfWeek) {
      const dateIso = cursor.toISOString().slice(0, 10);
      const windowStart = localWallTimeToUtc(dateIso, avail.startTimeLocal, avail.timezone);
      const windowEnd = localWallTimeToUtc(dateIso, avail.endTimeLocal, avail.timezone);

      let slotStart = windowStart;
      while (slotStart.getTime() + input.slotDurationMinutes * 60_000 <= windowEnd.getTime()) {
        const slotEnd = new Date(slotStart.getTime() + input.slotDurationMinutes * 60_000);
        const slot = await db.bookingSlot.upsert({
          where: {
            instructorId_startsAt_endsAt: {
              instructorId: authed.userId,
              startsAt: slotStart,
              endsAt: slotEnd,
            },
          },
          update: {},
          create: {
            availabilityId: avail.id,
            instructorId: authed.userId,
            startsAt: slotStart,
            endsAt: slotEnd,
            status: 'OPEN',
          },
        });
        createdSlots.push(slot);
        slotStart = slotEnd;
      }
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return createdSlots;
}

/**
 * Atomic seat reservation with PostgreSQL row lock (SELECT ... FOR UPDATE).
 * Prevents overbooking under concurrent requests and enforces duplicate enrollment protection.
 */
export async function reserveOfferingSeat(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const authed = requireAuth(session);
  const input = parseOrThrow(reserveSeatSchema, rawInput);

  try {
    return await db.$transaction(async (tx) => {
      // 1. Lock offering row atomically
      const lockedRows = await tx.$queryRaw<
        {
          id: string;
          course_id: string;
          instructor_id: string;
          label: string;
          delivery_mode: string;
          max_capacity: number | null;
          status: string;
          enrollment_opens_at: Date | null;
          enrollment_closes_at: Date | null;
        }[]
      >`
        SELECT id, course_id, instructor_id, label, delivery_mode, max_capacity, status,
               enrollment_opens_at, enrollment_closes_at
        FROM course_offerings
        WHERE id = ${input.offeringId}
        FOR UPDATE
      `;

      const offering = lockedRows[0];
      if (!offering) {
        throw new AppError('NOT_FOUND', 'Offering not found.', 404);
      }
      if (offering.delivery_mode === 'ONE_TO_ONE') {
        throw new AppError(
          'BAD_REQUEST',
          'Use 1-on-1 slot booking for ONE_TO_ONE offerings.',
          400
        );
      }
      if (offering.instructor_id === authed.userId) {
        throw new AppError('FORBIDDEN', 'Instructors cannot enroll in their own offering.', 403);
      }

      const now = new Date();
      if (offering.enrollment_opens_at && now < offering.enrollment_opens_at) {
        throw new AppError('INVALID_STATE', 'Enrollment has not opened yet.', 409);
      }
      if (offering.enrollment_closes_at && now > offering.enrollment_closes_at) {
        throw new AppError('INVALID_STATE', 'Enrollment deadline has passed.', 409);
      }

      // 2. Inline-expire stale holds on this offering
      await tx.enrollment.updateMany({
        where: {
          offeringId: offering.id,
          status: 'PENDING_PAYMENT',
          holdExpiresAt: { lte: now },
        },
        data: { status: 'EXPIRED' },
      });

      if (offering.status !== 'OPEN_FOR_ENROLLMENT' && offering.status !== 'FULL') {
        throw new AppError(
          'INVALID_STATE',
          `Offering is not open for enrollment (status: ${offering.status}).`,
          409
        );
      }

      // 3. Check duplicate active/pending enrollment
      const existing = await tx.enrollment.findFirst({
        where: {
          studentId: authed.userId,
          offeringId: offering.id,
          status: { in: ['ACTIVE', 'PENDING_PAYMENT'] },
        },
      });
      if (existing) {
        throw new AppError(
          'DUPLICATE_ENROLLMENT',
          'You already have an active or reserved seat in this offering.',
          409
        );
      }

      // 4. Atomic seat count check
      const occupiedCount = await tx.enrollment.count({
        where: {
          offeringId: offering.id,
          OR: [
            { status: 'ACTIVE' },
            { status: 'PENDING_PAYMENT', holdExpiresAt: { gt: now } },
          ],
        },
      });

      if (offering.max_capacity !== null && occupiedCount >= offering.max_capacity) {
        await tx.courseOffering.update({
          where: { id: offering.id },
          data: { status: 'FULL' },
        });
        throw new AppError(
          'CAPACITY_EXHAUSTED',
          'This offering is full. Join the waitlist if enabled.',
          409
        );
      }

      const course = await tx.course.findUnique({
        where: { id: offering.course_id },
        select: { title: true },
      });

      const holdExpiresAt = input.confirmImmediately
        ? null
        : new Date(now.getTime() + input.holdMinutes * 60_000);

      const enrollment = await tx.enrollment.create({
        data: {
          studentId: authed.userId,
          offeringId: offering.id,
          status: input.confirmImmediately ? 'ACTIVE' : 'PENDING_PAYMENT',
          holdExpiresAt,
          enrolledAt: input.confirmImmediately ? now : null,
          courseTitleSnapshot: course?.title ?? offering.label,
          offeringLabelSnapshot: offering.label,
        },
      });

      // 5. Update offering status to FULL if last seat was just taken
      if (offering.max_capacity !== null && occupiedCount + 1 >= offering.max_capacity) {
        await tx.courseOffering.update({
          where: { id: offering.id },
          data: { status: 'FULL' },
        });
      }

      return enrollment;
    });
  } catch (err) {
    translatePgConflict(err);
  }
}

/**
 * Atomic 1-on-1 slot booking with row lock on booking_slots + PG exclusion check on sessions.
 */
export async function bookOneToOneSlot(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const authed = requireAuth(session);
  const input = parseOrThrow(bookOneToOneSlotSchema, rawInput);

  try {
    return await db.$transaction(async (tx) => {
      const offering = await tx.courseOffering.findUnique({
        where: { id: input.offeringId },
        include: { course: { select: { title: true } } },
      });
      if (!offering || offering.deliveryMode !== 'ONE_TO_ONE') {
        throw new AppError('NOT_FOUND', 'One-to-One offering not found.', 404);
      }
      if (offering.status !== 'OPEN_FOR_ENROLLMENT') {
        throw new AppError('INVALID_STATE', 'Offering is not open for bookings.', 409);
      }
      if (offering.instructorId === authed.userId) {
        throw new AppError('FORBIDDEN', 'Instructor cannot book their own 1-on-1 slot.', 403);
      }

      // Lock the booking slot row atomically
      const lockedSlots = await tx.$queryRaw<
        { id: string; instructor_id: string; starts_at: Date; ends_at: Date; status: string }[]
      >`
        SELECT id, instructor_id, starts_at, ends_at, status
        FROM booking_slots
        WHERE id = ${input.bookingSlotId}
        FOR UPDATE
      `;
      const slot = lockedSlots[0];
      if (!slot || slot.instructor_id !== offering.instructorId) {
        throw new AppError('NOT_FOUND', 'Booking slot not found for this instructor.', 404);
      }
      if (slot.status !== 'OPEN') {
        throw new AppError('CAPACITY_EXHAUSTED', 'This 1-on-1 slot is already booked.', 409);
      }

      // Create the live Session (PostgreSQL no_overlapping_instructor_sessions protects globally!)
      const bookedSession = await tx.session.create({
        data: {
          offeringId: offering.id,
          instructorId: offering.instructorId,
          bookingSlotId: slot.id,
          title: `1-on-1: ${offering.label}`,
          startsAt: slot.starts_at,
          endsAt: slot.ends_at,
          status: 'SCHEDULED',
        },
      });

      await tx.bookingSlot.update({
        where: { id: slot.id },
        data: { status: 'BOOKED', holdExpiresAt: null },
      });

      const now = new Date();
      const enrollment = await tx.enrollment.create({
        data: {
          studentId: authed.userId,
          offeringId: offering.id,
          bookingSlotId: slot.id,
          status: input.confirmImmediately ? 'ACTIVE' : 'PENDING_PAYMENT',
          holdExpiresAt: input.confirmImmediately ? null : new Date(now.getTime() + 15 * 60_000),
          enrolledAt: input.confirmImmediately ? now : null,
          courseTitleSnapshot: offering.course.title,
          offeringLabelSnapshot: offering.label,
        },
      });

      return { enrollment, session: bookedSession };
    });
  } catch (err) {
    translatePgConflict(err);
  }
}

export async function joinOfferingWaitlist(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const authed = requireAuth(session);
  const input = parseOrThrow(joinWaitlistSchema, rawInput);

  const offering = await db.courseOffering.findUnique({ where: { id: input.offeringId } });
  if (!offering) {
    throw new AppError('NOT_FOUND', 'Offering not found.', 404);
  }
  if (!offering.waitlistEnabled) {
    throw new AppError('INVALID_STATE', 'Waitlist is not enabled for this offering.', 409);
  }
  if (offering.status !== 'FULL') {
    throw new AppError('INVALID_STATE', 'Waitlist is only available when the offering is FULL.', 409);
  }

  const existing = await db.waitlistEntry.findFirst({
    where: {
      offeringId: offering.id,
      studentId: authed.userId,
      status: { in: ['WAITING', 'OFFERED'] },
    },
  });
  if (existing) {
    return existing;
  }

  const count = await db.waitlistEntry.count({
    where: { offeringId: offering.id, status: { in: ['WAITING', 'OFFERED'] } },
  });

  return db.waitlistEntry.create({
    data: {
      offeringId: offering.id,
      studentId: authed.userId,
      position: count + 1,
      status: 'WAITING',
    },
  });
}

export async function expireStaleSeatReservations(offeringId?: string) {
  const now = new Date();
  const expired = await db.enrollment.updateMany({
    where: {
      ...(offeringId ? { offeringId } : {}),
      status: 'PENDING_PAYMENT',
      holdExpiresAt: { lte: now },
    },
    data: { status: 'EXPIRED' },
  });

  if (offeringId && expired.count > 0) {
    const offering = await db.courseOffering.findUnique({ where: { id: offeringId } });
    if (offering && offering.status === 'FULL') {
      const occupied = await db.enrollment.count({
        where: {
          offeringId,
          OR: [{ status: 'ACTIVE' }, { status: 'PENDING_PAYMENT', holdExpiresAt: { gt: now } }],
        },
      });
      if (offering.maxCapacity === null || occupied < offering.maxCapacity) {
        await db.courseOffering.update({
          where: { id: offeringId },
          data: { status: 'OPEN_FOR_ENROLLMENT' },
        });
      }
    }
  }

  return { expiredCount: expired.count };
}

export async function getCourseOfferingsForInstructor(
  session: AuthenticatedSession | null,
  courseId: string
) {
  const course = await db.course.findFirst({ where: { id: courseId, deletedAt: null } });
  if (!course) {
    throw new AppError('NOT_FOUND', 'Course not found.', 404);
  }
  requireWorkspacePermission(session, course.workspaceId, 'workspace:view');

  const offerings = await db.courseOffering.findMany({
    where: { courseId: course.id },
    include: {
      instructor: { select: { id: true, fullName: true } },
      cohort: true,
      sessions: { orderBy: { startsAt: 'asc' } },
      enrollments: {
        where: { status: { in: ['ACTIVE', 'PENDING_PAYMENT'] } },
        include: { student: { select: { id: true, fullName: true, email: true } } },
      },
      _count: { select: { waitlists: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return { course, offerings };
}

export async function getPublicCourseWithOfferings(slug: string) {
  const course = await db.course.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: {
      category: true,
      workspace: { select: { id: true, name: true, slug: true, type: true } },
      sections: {
        where: { deletedAt: null },
        orderBy: { position: 'asc' },
        include: {
          lessons: {
            where: { deletedAt: null },
            orderBy: { position: 'asc' },
            select: { id: true, title: true, type: true, durationSeconds: true, isFreePreview: true },
          },
        },
      },
      offerings: {
        where: { status: { in: ['OPEN_FOR_ENROLLMENT', 'FULL', 'SCHEDULED'] } },
        include: {
          instructor: { select: { id: true, fullName: true } },
          cohort: true,
          sessions: {
            where: { status: { in: ['SCHEDULED', 'RESCHEDULED'] } },
            orderBy: { startsAt: 'asc' },
            take: 6,
          },
          _count: {
            select: {
              enrollments: { where: { status: { in: ['ACTIVE', 'PENDING_PAYMENT'] } } },
              waitlists: { where: { status: 'WAITING' } },
            },
          },
        },
        orderBy: { priceMinor: 'asc' },
      },
    },
  });

  if (!course) return null;

  // Fetch open 1-on-1 booking slots for any 1-on-1 offerings on this course
  const oneToOneInstructorIds = Array.from(
    new Set(
      course.offerings.filter((o) => o.deliveryMode === 'ONE_TO_ONE').map((o) => o.instructorId)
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
        })
      : [];

  return { course, openSlots };
}
