import { Prisma } from '@prisma/client';
import type { EmailProvider } from '@/integrations';
import { getEmailProvider } from '@/integrations/email/console-adapter';
import {
  renderNotificationEmail,
  type NotificationType,
} from '@/integrations/email/templates';
import type { AuthenticatedSession } from '@/lib/auth';
import { hasPlatformRole } from '@/lib/authz';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import {
  bulkOfferingNotificationSchema,
  createNotificationSchema,
  moderateDiscussionSchema,
  postDiscussionSchema,
  replyDirectMessageSchema,
  reportDiscussionSchema,
  startDirectMessageSchema,
  type BulkOfferingNotificationInput,
  type CreateNotificationInput,
  type ModerateDiscussionInput,
  type PostDiscussionInput,
  type ReplyDirectMessageInput,
  type ReportDiscussionInput,
  type StartDirectMessageInput,
} from './schemas';

const WORKSPACE_STAFF_ROLES = new Set([
  'ACADEMY_OWNER',
  'ACADEMY_ADMIN',
  'ACADEMY_INSTRUCTOR',
  'ACADEMY_STAFF',
]);

async function isOfferingInstructorOrStaff(userId: string, offeringId: string): Promise<{
  allowed: boolean;
  workspaceId: string;
  courseId: string;
}> {
  const offering = await db.courseOffering.findUnique({
    where: { id: offeringId },
    include: { course: { select: { id: true, workspaceId: true } } },
  });
  if (!offering) {
    throw new AppError('NOT_FOUND', 'Course offering not found.', 404);
  }
  if (offering.instructorId === userId) {
    return { allowed: true, workspaceId: offering.course.workspaceId, courseId: offering.course.id };
  }
  const membership = await db.workspaceMembership.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: offering.course.workspaceId,
        userId,
      },
    },
  });
  const allowed = Boolean(
    membership && membership.status === 'ACTIVE' && WORKSPACE_STAFF_ROLES.has(membership.role),
  );
  return { allowed, workspaceId: offering.course.workspaceId, courseId: offering.course.id };
}

async function isEnrolledInOffering(userId: string, offeringId: string): Promise<boolean> {
  const enrollment = await db.enrollment.findFirst({
    where: {
      studentId: userId,
      offeringId,
      status: { in: ['ACTIVE', 'COMPLETED'] },
    },
    select: { id: true },
  });
  return Boolean(enrollment);
}

async function isWorkspaceMember(userId: string, workspaceId: string): Promise<boolean> {
  const membership = await db.workspaceMembership.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    select: { status: true, role: true },
  });
  return Boolean(
    membership && membership.status === 'ACTIVE' && WORKSPACE_STAFF_ROLES.has(membership.role),
  );
}

async function isEnrolledInWorkspace(userId: string, workspaceId: string): Promise<boolean> {
  const enrollment = await db.enrollment.findFirst({
    where: {
      studentId: userId,
      status: { in: ['ACTIVE', 'COMPLETED'] },
      offering: { course: { workspaceId } },
    },
    select: { id: true },
  });
  return Boolean(enrollment);
}

async function userHasSupportRole(userId: string): Promise<boolean> {
  const role = await db.userPlatformRole.findFirst({
    where: {
      userId,
      role: { in: ['SUPPORT_AGENT', 'SUPER_ADMIN'] },
    },
    select: { id: true },
  });
  return Boolean(role);
}

// ---------------------------------------------------------------------------
// Notifications & Deduplication
// ---------------------------------------------------------------------------

export async function createNotification(rawInput: CreateNotificationInput) {
  const input = createNotificationSchema.parse(rawInput);

  if (input.eventKey) {
    const existing = await db.notification.findUnique({
      where: {
        userId_eventKey: {
          userId: input.userId,
          eventKey: input.eventKey,
        },
      },
    });
    if (existing) {
      return { notification: existing, deduplicated: true, emailJobEnqueued: false };
    }
  }

  let notification;
  try {
    notification = await db.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        channel: input.channel,
        eventKey: input.eventKey ?? null,
        title: input.title,
        body: input.body,
        actionUrl: input.actionUrl ?? null,
        metadata: input.metadata
          ? (input.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002' &&
      input.eventKey
    ) {
      const existing = await db.notification.findUniqueOrThrow({
        where: {
          userId_eventKey: { userId: input.userId, eventKey: input.eventKey },
        },
      });
      return { notification: existing, deduplicated: true, emailJobEnqueued: false };
    }
    throw err;
  }

  let emailJobEnqueued = false;
  if (input.sendEmail) {
    const emailKey = `email:${input.userId}:${input.eventKey ?? notification.id}`;
    try {
      await db.backgroundJob.create({
        data: {
          jobType: 'SEND_EMAIL',
          idempotencyKey: emailKey,
          payload: {
            userId: input.userId,
            notificationId: notification.id,
            type: input.type,
            title: input.title,
            body: input.body,
            actionUrl: input.actionUrl ?? null,
          } as Prisma.InputJsonValue,
        },
      });
      emailJobEnqueued = true;
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) {
        throw err;
      }
    }
  }

  return { notification, deduplicated: false, emailJobEnqueued };
}

export async function listUserNotifications(
  actor: AuthenticatedSession,
  options?: { unreadOnly?: boolean; limit?: number },
) {
  const limit = Math.min(Math.max(options?.limit ?? 30, 1), 100);
  const [items, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: {
        userId: actor.userId,
        ...(options?.unreadOnly ? { readAt: null } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
    db.notification.count({
      where: { userId: actor.userId, readAt: null },
    }),
  ]);
  return { items, unreadCount };
}

export async function markNotificationRead(actor: AuthenticatedSession, notificationId: string) {
  const existing = await db.notification.findUnique({ where: { id: notificationId } });
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Notification not found.', 404);
  }
  if (existing.userId !== actor.userId) {
    throw new AppError('FORBIDDEN', 'You can only update your own notifications.', 403);
  }
  if (existing.readAt) return existing;
  return db.notification.update({
    where: { id: notificationId },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(actor: AuthenticatedSession) {
  const result = await db.notification.updateMany({
    where: { userId: actor.userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updatedCount: result.count };
}

export async function enqueueBulkOfferingNotification(
  actor: AuthenticatedSession,
  rawInput: BulkOfferingNotificationInput,
) {
  const input = bulkOfferingNotificationSchema.parse(rawInput);
  const access = await isOfferingInstructorOrStaff(actor.userId, input.offeringId);
  if (!access.allowed && !hasPlatformRole(actor, ['SUPER_ADMIN'])) {
    throw new AppError('FORBIDDEN', 'Not authorized to send bulk notifications for this offering.', 403);
  }

  const idempotencyKey = `bulk:${input.offeringId}:${input.eventKeyPrefix}`;
  const existing = await db.backgroundJob.findUnique({ where: { idempotencyKey } });
  if (existing) {
    return { job: existing, deduplicated: true };
  }

  const job = await db.backgroundJob.create({
    data: {
      jobType: 'BULK_NOTIFICATION',
      idempotencyKey,
      payload: {
        offeringId: input.offeringId,
        type: input.type,
        eventKeyPrefix: input.eventKeyPrefix,
        title: input.title,
        body: input.body,
        actionUrl: input.actionUrl ?? null,
        sendEmail: input.sendEmail,
      } as Prisma.InputJsonValue,
    },
  });
  return { job, deduplicated: false };
}

export async function scheduleUpcomingClassReminders(
  actor: AuthenticatedSession,
  withinHours = 24,
) {
  if (!hasPlatformRole(actor, ['SUPER_ADMIN'])) {
    throw new AppError('FORBIDDEN', 'Only Super Administrators can trigger global class reminder sweeps.', 403);
  }

  const now = new Date();
  const horizon = new Date(now.getTime() + withinHours * 60 * 60 * 1000);
  const sessions = await db.session.findMany({
    where: {
      status: { in: ['SCHEDULED', 'CONFIRMED'] },
      startsAt: { gte: now, lte: horizon },
    },
    include: {
      offering: {
        include: {
          enrollments: {
            where: { status: 'ACTIVE' },
            select: { studentId: true },
          },
        },
      },
    },
  });

  let createdCount = 0;
  let deduplicatedCount = 0;
  for (const session of sessions) {
    const eventKey = `class_reminder:${session.id}:${withinHours}h`;
    for (const enrollment of session.offering.enrollments) {
      const res = await createNotification({
        userId: enrollment.studentId,
        type: 'CLASS_REMINDER',
        channel: 'IN_APP',
        eventKey,
        title: `Upcoming class: ${session.title}`,
        body: `Your live session "${session.title}" starts at ${session.startsAt.toISOString()}.`,
        actionUrl: `/student/classes`,
        sendEmail: true,
      });
      if (res.deduplicated) deduplicatedCount += 1;
      else createdCount += 1;
    }
  }

  return { sessionsScanned: sessions.length, createdCount, deduplicatedCount };
}

// ---------------------------------------------------------------------------
// Background Job Processor
// ---------------------------------------------------------------------------

export async function processPendingJobs(options?: {
  limit?: number;
  emailProvider?: EmailProvider;
}) {
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 100);
  const emailProvider = options?.emailProvider ?? getEmailProvider();
  const now = new Date();

  const jobs = await db.backgroundJob.findMany({
    where: {
      status: 'PENDING',
      runAt: { lte: now },
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
  });

  const results: Array<{ jobId: string; jobType: string; status: string; error?: string }> = [];

  for (const job of jobs) {
    const claimed = await db.backgroundJob.updateMany({
      where: { id: job.id, status: 'PENDING' },
      data: { status: 'PROCESSING', attempts: { increment: 1 } },
    });
    if (claimed.count === 0) continue;

    try {
      const payload = job.payload as Record<string, unknown>;

      if (job.jobType === 'SEND_EMAIL') {
        const userId = String(payload.userId);
        const user = await db.user.findUnique({
          where: { id: userId },
          select: { email: true, fullName: true },
        });
        if (!user) {
          throw new Error(`Recipient user ${userId} not found`);
        }
        const type = payload.type as NotificationType;
        const rendered = renderNotificationEmail(type, {
          recipientName: user.fullName,
          title: String(payload.title),
          body: String(payload.body),
          actionUrl: typeof payload.actionUrl === 'string' ? payload.actionUrl : null,
        });
        await emailProvider.sendTransactional({
          to: user.email,
          subject: rendered.subject,
          html: rendered.html,
        });
      } else if (job.jobType === 'BULK_NOTIFICATION') {
        const offeringId = String(payload.offeringId);
        const eventKeyPrefix = String(payload.eventKeyPrefix);
        const enrollments = await db.enrollment.findMany({
          where: { offeringId, status: { in: ['ACTIVE', 'COMPLETED'] } },
          select: { studentId: true },
        });
        for (const enrollment of enrollments) {
          await createNotification({
            userId: enrollment.studentId,
            type: payload.type as NotificationType,
            channel: 'IN_APP',
            eventKey: `${eventKeyPrefix}:${offeringId}`,
            title: String(payload.title),
            body: String(payload.body),
            actionUrl: typeof payload.actionUrl === 'string' ? payload.actionUrl : undefined,
            sendEmail: Boolean(payload.sendEmail),
          });
        }
      }

      await db.backgroundJob.update({
        where: { id: job.id },
        data: { status: 'COMPLETED', processedAt: new Date(), lastError: null },
      });
      results.push({ jobId: job.id, jobType: job.jobType, status: 'COMPLETED' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown job error';
      const nextStatus = job.attempts + 1 >= job.maxAttempts ? 'FAILED' : 'PENDING';
      await db.backgroundJob.update({
        where: { id: job.id },
        data: { status: nextStatus, lastError: message },
      });
      results.push({ jobId: job.id, jobType: job.jobType, status: nextStatus, error: message });
    }
  }

  return { processed: results.length, results };
}

// ---------------------------------------------------------------------------
// Direct Messaging (Instructor <-> Student, Academy Staff <-> Student, Support <-> User)
// ---------------------------------------------------------------------------

export async function startDirectMessageThread(
  actor: AuthenticatedSession,
  rawInput: StartDirectMessageInput,
) {
  const input = startDirectMessageSchema.parse(rawInput);

  if (input.recipientId === actor.userId) {
    throw new AppError('BAD_REQUEST', 'You cannot start a direct message thread with yourself.', 400);
  }

  const recipient = await db.user.findUnique({
    where: { id: input.recipientId },
    select: { id: true, fullName: true, status: true },
  });
  if (!recipient || recipient.status !== 'ACTIVE') {
    throw new AppError('NOT_FOUND', 'Recipient user not found or inactive.', 404);
  }

  let resolvedWorkspaceId = input.workspaceId ?? null;

  if (input.contextType === 'SUPPORT') {
    const actorIsSupport = hasPlatformRole(actor, ['SUPPORT_AGENT', 'SUPER_ADMIN']);
    const recipientIsSupport = await userHasSupportRole(recipient.id);
    if (!actorIsSupport && !recipientIsSupport) {
      throw new AppError(
        'FORBIDDEN',
        'Support threads require at least one participant to be authorized support staff.',
        403,
      );
    }
  } else if (input.contextType === 'OFFERING') {
    if (!input.offeringId) {
      throw new AppError('BAD_REQUEST', 'offeringId is required for offering-scoped messages.', 400);
    }
    const [actorStaff, recipientStaff, actorEnrolled, recipientEnrolled] = await Promise.all([
      isOfferingInstructorOrStaff(actor.userId, input.offeringId),
      isOfferingInstructorOrStaff(recipient.id, input.offeringId),
      isEnrolledInOffering(actor.userId, input.offeringId),
      isEnrolledInOffering(recipient.id, input.offeringId),
    ]);
    resolvedWorkspaceId = actorStaff.workspaceId;
    const validPair =
      (actorEnrolled && recipientStaff.allowed) || (actorStaff.allowed && recipientEnrolled);
    if (!validPair && !hasPlatformRole(actor, ['SUPER_ADMIN'])) {
      throw new AppError(
        'FORBIDDEN',
        'Offering messaging is only permitted between an enrolled student and the offering instructor or academy staff.',
        403,
      );
    }
  } else if (input.contextType === 'WORKSPACE') {
    if (!input.workspaceId) {
      throw new AppError('BAD_REQUEST', 'workspaceId is required for workspace-scoped messages.', 400);
    }
    const [actorStaff, recipientStaff, actorEnrolled, recipientEnrolled] = await Promise.all([
      isWorkspaceMember(actor.userId, input.workspaceId),
      isWorkspaceMember(recipient.id, input.workspaceId),
      isEnrolledInWorkspace(actor.userId, input.workspaceId),
      isEnrolledInWorkspace(recipient.id, input.workspaceId),
    ]);
    const validPair =
      (actorEnrolled && recipientStaff) || (actorStaff && recipientEnrolled);
    if (!validPair && !hasPlatformRole(actor, ['SUPER_ADMIN'])) {
      throw new AppError(
        'FORBIDDEN',
        'Workspace messaging is only permitted between an enrolled student and authorized academy staff.',
        403,
      );
    }
  }

  const thread = await db.directMessageThread.create({
    data: {
      contextType: input.contextType,
      workspaceId: resolvedWorkspaceId,
      offeringId: input.offeringId ?? null,
      subject: input.subject,
      participantAId: actor.userId,
      participantBId: recipient.id,
      messages: {
        create: {
          senderId: actor.userId,
          body: input.body,
        },
      },
    },
    include: {
      messages: { orderBy: { createdAt: 'asc' } },
      participantA: { select: { id: true, fullName: true } },
      participantB: { select: { id: true, fullName: true } },
    },
  });

  return thread;
}

export async function replyToDirectMessageThread(
  actor: AuthenticatedSession,
  rawInput: ReplyDirectMessageInput,
) {
  const input = replyDirectMessageSchema.parse(rawInput);
  const thread = await db.directMessageThread.findUnique({ where: { id: input.threadId } });
  if (!thread) {
    throw new AppError('NOT_FOUND', 'Message thread not found.', 404);
  }
  const isParticipant =
    thread.participantAId === actor.userId || thread.participantBId === actor.userId;
  if (!isParticipant && !hasPlatformRole(actor, ['SUPER_ADMIN'])) {
    throw new AppError('FORBIDDEN', 'You do not have access to this conversation.', 403);
  }

  const [message] = await db.$transaction([
    db.directMessage.create({
      data: {
        threadId: thread.id,
        senderId: actor.userId,
        body: input.body,
      },
    }),
    db.directMessageThread.update({
      where: { id: thread.id },
      data: { updatedAt: new Date() },
    }),
  ]);
  return message;
}

export async function getDirectMessageThread(actor: AuthenticatedSession, threadId: string) {
  const thread = await db.directMessageThread.findUnique({
    where: { id: threadId },
    include: {
      participantA: { select: { id: true, fullName: true } },
      participantB: { select: { id: true, fullName: true } },
      messages: {
        orderBy: { createdAt: 'asc' },
        include: { sender: { select: { id: true, fullName: true } } },
      },
    },
  });
  if (!thread) {
    throw new AppError('NOT_FOUND', 'Message thread not found.', 404);
  }
  const isParticipant =
    thread.participantAId === actor.userId || thread.participantBId === actor.userId;
  if (!isParticipant && !hasPlatformRole(actor, ['SUPER_ADMIN'])) {
    throw new AppError('FORBIDDEN', 'You are not authorized to view this conversation.', 403);
  }
  return thread;
}

export async function listUserDirectMessageThreads(actor: AuthenticatedSession) {
  return db.directMessageThread.findMany({
    where: {
      OR: [{ participantAId: actor.userId }, { participantBId: actor.userId }],
    },
    include: {
      participantA: { select: { id: true, fullName: true } },
      participantB: { select: { id: true, fullName: true } },
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { updatedAt: 'desc' },
    take: 50,
  });
}

// ---------------------------------------------------------------------------
// Course & Lesson Discussions + Announcements + Moderation
// ---------------------------------------------------------------------------

export async function postDiscussionMessage(
  actor: AuthenticatedSession,
  rawInput: PostDiscussionInput,
) {
  const input = postDiscussionSchema.parse(rawInput);
  const staffCheck = await isOfferingInstructorOrStaff(actor.userId, input.offeringId);
  const isStaffOrAdmin = staffCheck.allowed || hasPlatformRole(actor, ['SUPER_ADMIN']);

  if (input.kind === 'ANNOUNCEMENT' && !isStaffOrAdmin) {
    throw new AppError(
      'FORBIDDEN',
      'Only the offering instructor or authorized academy staff can post announcements.',
      403,
    );
  }

  if (!isStaffOrAdmin) {
    const enrolled = await isEnrolledInOffering(actor.userId, input.offeringId);
    if (!enrolled) {
      throw new AppError(
        'FORBIDDEN',
        'Only enrolled students and instructors can participate in course discussions.',
        403,
      );
    }
  }

  if (input.lessonId) {
    const lesson = await db.lesson.findFirst({
      where: {
        id: input.lessonId,
        section: { courseId: staffCheck.courseId },
      },
      select: { id: true },
    });
    if (!lesson) {
      throw new AppError('NOT_FOUND', 'Lesson does not belong to this course.', 404);
    }
  }

  if (input.parentId) {
    const parent = await db.message.findUnique({
      where: { id: input.parentId },
      select: { offeringId: true },
    });
    if (!parent || parent.offeringId !== input.offeringId) {
      throw new AppError('NOT_FOUND', 'Parent discussion post not found in this offering.', 404);
    }
  }

  const message = await db.message.create({
    data: {
      offeringId: input.offeringId,
      lessonId: input.lessonId ?? null,
      authorId: actor.userId,
      kind: input.kind,
      parentId: input.parentId ?? null,
      body: input.body,
    },
    include: {
      author: { select: { id: true, fullName: true } },
    },
  });

  if (input.kind === 'ANNOUNCEMENT') {
    await enqueueBulkOfferingNotification(actor, {
      offeringId: input.offeringId,
      type: 'COURSE_ANNOUNCEMENT',
      eventKeyPrefix: `announcement:${message.id}`,
      title: 'New Course Announcement',
      body: input.body.slice(0, 300),
      actionUrl: `/student`,
      sendEmail: true,
    });
  }

  return message;
}

export async function listDiscussionMessages(
  actor: AuthenticatedSession,
  params: { offeringId: string; lessonId?: string; includeHidden?: boolean },
) {
  const staffCheck = await isOfferingInstructorOrStaff(actor.userId, params.offeringId);
  const isModerator =
    staffCheck.allowed || hasPlatformRole(actor, ['COURSE_MODERATOR', 'SUPER_ADMIN']);

  if (!isModerator) {
    const enrolled = await isEnrolledInOffering(actor.userId, params.offeringId);
    if (!enrolled) {
      throw new AppError(
        'FORBIDDEN',
        'You must be enrolled in this offering to view course discussions.',
        403,
      );
    }
  }

  return db.message.findMany({
    where: {
      offeringId: params.offeringId,
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      ...(isModerator && params.includeHidden ? {} : { isHidden: false }),
    },
    include: {
      author: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: 'asc' },
    take: 100,
  });
}

export async function reportDiscussionMessage(
  actor: AuthenticatedSession,
  rawInput: ReportDiscussionInput,
) {
  const input = reportDiscussionSchema.parse(rawInput);
  const msg = await db.message.findUnique({ where: { id: input.messageId } });
  if (!msg) {
    throw new AppError('NOT_FOUND', 'Discussion message not found.', 404);
  }
  const staffCheck = await isOfferingInstructorOrStaff(actor.userId, msg.offeringId);
  const enrolled = await isEnrolledInOffering(actor.userId, msg.offeringId);
  if (!staffCheck.allowed && !enrolled && !hasPlatformRole(actor, ['SUPER_ADMIN'])) {
    throw new AppError('FORBIDDEN', 'Not authorized to report messages in this offering.', 403);
  }

  return db.message.update({
    where: { id: msg.id },
    data: {
      reportedCount: { increment: 1 },
      reportReason: input.reason,
    },
  });
}

export async function moderateDiscussionMessage(
  actor: AuthenticatedSession,
  rawInput: ModerateDiscussionInput,
) {
  const input = moderateDiscussionSchema.parse(rawInput);
  const msg = await db.message.findUnique({ where: { id: input.messageId } });
  if (!msg) {
    throw new AppError('NOT_FOUND', 'Discussion message not found.', 404);
  }
  const staffCheck = await isOfferingInstructorOrStaff(actor.userId, msg.offeringId);
  const canModerate =
    staffCheck.allowed || hasPlatformRole(actor, ['COURSE_MODERATOR', 'SUPER_ADMIN']);

  if (!canModerate) {
    throw new AppError('FORBIDDEN', 'Only instructors, academy admins, or moderators can moderate discussions.', 403);
  }

  const [updated] = await db.$transaction([
    db.message.update({
      where: { id: msg.id },
      data: { isHidden: input.hide },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.userId,
        workspaceId: staffCheck.workspaceId,
        action: 'DISCUSSION_MODERATED',
        entityType: 'Message',
        entityId: msg.id,
        metadata: {
          hide: input.hide,
          note: input.note ?? null,
        } as Prisma.InputJsonValue,
      },
    }),
  ]);

  return updated;
}
