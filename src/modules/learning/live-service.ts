import type { SessionStatus } from '@prisma/client';
import { db } from '@/lib/db';
import type { AuthenticatedSession } from '@/lib/auth';
import { requireAuth, requireWorkspacePermission } from '@/lib/authz';
import { AppError } from '@/lib/errors';
import { parseOrThrow } from '@/lib/validation';
import {
  getLiveMeetingProvider,
  isValidSecureMeetingUrl,
} from '@/integrations/meeting/external-link-adapter';
import {
  markAttendanceSchema,
  publishSessionAnnouncementSchema,
  transitionSessionStatusSchema,
  updateLiveSessionSchema,
} from './live-schemas';

const VALID_SESSION_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  SCHEDULED: ['CONFIRMED', 'RESCHEDULED', 'LIVE', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED: ['RESCHEDULED', 'LIVE', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
  RESCHEDULED: ['CONFIRMED', 'LIVE', 'COMPLETED', 'CANCELLED', 'NO_SHOW'],
  LIVE: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export async function updateLiveSession(session: AuthenticatedSession | null, rawInput: unknown) {
  const input = parseOrThrow(updateLiveSessionSchema, rawInput);
  const existing = await db.session.findUnique({
    where: { id: input.sessionId },
    include: { offering: true },
  });
  if (!existing) throw new AppError('NOT_FOUND', 'Live session not found.', 404);

  const { session: authed } = requireWorkspacePermission(
    session,
    existing.offering.workspaceId,
    'schedule:manage'
  );

  if (input.meetingJoinUrl && !isValidSecureMeetingUrl(input.meetingJoinUrl)) {
    throw new AppError('VALIDATION_ERROR', 'Meeting join URL must use HTTPS.', 422);
  }

  let joinUrl = input.meetingJoinUrl;
  let externalId = existing.externalMeetingId;
  let providerName = input.meetingProvider ?? existing.meetingProvider;

  if (!joinUrl && !existing.meetingJoinUrl && input.meetingProvider === 'external-link') {
    const provider = getLiveMeetingProvider();
    const durationMin = Math.max(
      15,
      Math.round((existing.endsAt.getTime() - existing.startsAt.getTime()) / 60_000)
    );
    const created = await provider.createMeeting({
      title: input.title ?? existing.title,
      startsAtIso: existing.startsAt.toISOString(),
      durationMinutes: durationMin,
    });
    joinUrl = created.joinUrl;
    externalId = created.externalId;
    providerName = provider.name;
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.session.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(providerName !== undefined ? { meetingProvider: providerName } : {}),
        ...(externalId !== undefined ? { externalMeetingId: externalId } : {}),
        ...(joinUrl !== undefined ? { meetingJoinUrl: joinUrl } : {}),
        ...(input.recordingUrl !== undefined ? { recordingUrl: input.recordingUrl } : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: existing.offering.workspaceId,
        action: 'LIVE_SESSION_UPDATED',
        entityType: 'SESSION',
        entityId: existing.id,
      },
    });

    return updated;
  });
}

export async function transitionSessionStatus(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(transitionSessionStatusSchema, rawInput);
  const existing = await db.session.findUnique({
    where: { id: input.sessionId },
    include: { offering: true },
  });
  if (!existing) throw new AppError('NOT_FOUND', 'Session not found.', 404);

  const { session: authed } = requireWorkspacePermission(
    session,
    existing.offering.workspaceId,
    'schedule:manage'
  );

  const allowed = VALID_SESSION_TRANSITIONS[existing.status];
  if (!allowed.includes(input.status)) {
    throw new AppError(
      'INVALID_STATE',
      `Cannot transition session from ${existing.status} to ${input.status}.`,
      409
    );
  }

  return db.$transaction(async (tx) => {
    const updated = await tx.session.update({
      where: { id: existing.id },
      data: { status: input.status },
    });

    if (input.status === 'CANCELLED' && existing.bookingSlotId) {
      await tx.bookingSlot.update({
        where: { id: existing.bookingSlotId },
        data: { status: 'OPEN', holdExpiresAt: null },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: existing.offering.workspaceId,
        action: `SESSION_STATUS_${input.status}`,
        entityType: 'SESSION',
        entityId: existing.id,
        metadata: { previousStatus: existing.status, nextStatus: input.status },
      },
    });

    return updated;
  });
}

export async function publishSessionAnnouncement(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(publishSessionAnnouncementSchema, rawInput);
  const existing = await db.session.findUnique({
    where: { id: input.sessionId },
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
  if (!existing) throw new AppError('NOT_FOUND', 'Session not found.', 404);

  const { session: authed } = requireWorkspacePermission(
    session,
    existing.offering.workspaceId,
    'announcement:post'
  );

  return db.$transaction(async (tx) => {
    const message = await tx.message.create({
      data: {
        offeringId: existing.offeringId,
        authorId: authed.userId,
        kind: 'ANNOUNCEMENT',
        body: `[${existing.title}] ${input.body}`,
      },
    });

    if (existing.offering.enrollments.length > 0) {
      await tx.notification.createMany({
        data: existing.offering.enrollments.map((e) => ({
          userId: e.studentId,
          type: 'SESSION_ANNOUNCEMENT',
          title: `Update for ${existing.title}`,
          body: input.body,
          actionUrl: '/student/classes',
        })),
      });
    }

    return {
      messageId: message.id,
      notifiedCount: existing.offering.enrollments.length,
    };
  });
}

/**
 * Verifies meeting join authorization:
 * - Authorized workspace member (instructor/staff) OR
 * - Student with ACTIVE enrollment in the offering (and matching bookingSlotId for 1-on-1).
 */
export async function getAuthorizedMeetingAccess(
  session: AuthenticatedSession | null,
  sessionId: string
) {
  const authed = requireAuth(session);

  const liveSession = await db.session.findUnique({
    where: { id: sessionId },
    include: { offering: true },
  });
  if (!liveSession) throw new AppError('NOT_FOUND', 'Live session not found.', 404);
  if (liveSession.status === 'CANCELLED') {
    throw new AppError('INVALID_STATE', 'This live session has been cancelled.', 409);
  }

  const isWorkspaceMember = authed.memberships.some(
    (m) => m.workspaceId === liveSession.offering.workspaceId
  );

  if (!isWorkspaceMember) {
    const enrollment = await db.enrollment.findFirst({
      where: {
        studentId: authed.userId,
        offeringId: liveSession.offeringId,
        status: 'ACTIVE',
        ...(liveSession.bookingSlotId ? { bookingSlotId: liveSession.bookingSlotId } : {}),
      },
    });
    if (!enrollment) {
      throw new AppError(
        'FORBIDDEN',
        'You are not authorized to access the meeting link for this live session.',
        403
      );
    }
  }

  return {
    sessionId: liveSession.id,
    title: liveSession.title,
    status: liveSession.status,
    meetingProvider: liveSession.meetingProvider ?? 'external-link',
    meetingJoinUrl: liveSession.meetingJoinUrl,
    startsAt: liveSession.startsAt,
    endsAt: liveSession.endsAt,
  };
}

/**
 * Attendance marking with duplicate-submission protection and audited correction flow.
 */
export async function markSessionAttendance(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(markAttendanceSchema, rawInput);
  const liveSession = await db.session.findUnique({
    where: { id: input.sessionId },
    include: { offering: true },
  });
  if (!liveSession) throw new AppError('NOT_FOUND', 'Session not found.', 404);

  const { session: authed } = requireWorkspacePermission(
    session,
    liveSession.offering.workspaceId,
    'roster:manage'
  );

  if (input.allowCorrection && (!input.correctionReason || input.correctionReason.length < 3)) {
    throw new AppError(
      'VALIDATION_ERROR',
      'A correction reason is required when modifying existing attendance.',
      422
    );
  }

  return db.$transaction(async (tx) => {
    const results = [];
    for (const rec of input.records) {
      // Ensure enrollment belongs to this offering
      const enr = await tx.enrollment.findFirst({
        where: { id: rec.enrollmentId, offeringId: liveSession.offeringId },
      });
      if (!enr) {
        throw new AppError(
          'BAD_REQUEST',
          `Enrollment ${rec.enrollmentId} does not belong to this offering.`,
          400
        );
      }

      const existing = await tx.attendance.findUnique({
        where: {
          sessionId_enrollmentId: {
            sessionId: liveSession.id,
            enrollmentId: rec.enrollmentId,
          },
        },
      });

      if (existing && !input.allowCorrection) {
        throw new AppError(
          'INVALID_STATE',
          `Duplicate attendance submission for enrollment ${rec.enrollmentId}. Use correction mode with an audit reason.`,
          409
        );
      }

      if (existing) {
        const updated = await tx.attendance.update({
          where: { id: existing.id },
          data: {
            status: rec.status,
            joinedAt: rec.joinedAt ?? existing.joinedAt,
            markedById: authed.userId,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: authed.userId,
            workspaceId: liveSession.offering.workspaceId,
            action: 'ATTENDANCE_CORRECTED',
            entityType: 'ATTENDANCE',
            entityId: updated.id,
            metadata: {
              sessionId: liveSession.id,
              enrollmentId: rec.enrollmentId,
              previousStatus: existing.status,
              nextStatus: rec.status,
              reason: input.correctionReason,
            },
          },
        });
        results.push(updated);
      } else {
        const created = await tx.attendance.create({
          data: {
            sessionId: liveSession.id,
            enrollmentId: rec.enrollmentId,
            status: rec.status,
            joinedAt: rec.joinedAt ?? (rec.status === 'PRESENT' || rec.status === 'LATE' ? new Date() : null),
            markedById: authed.userId,
          },
        });
        results.push(created);
      }
    }
    return results;
  });
}

export async function exportSessionAttendanceCsv(
  session: AuthenticatedSession | null,
  sessionId: string
): Promise<string> {
  const liveSession = await db.session.findUnique({
    where: { id: sessionId },
    include: {
      offering: true,
      attendances: {
        include: {
          enrollment: {
            include: { student: { select: { fullName: true, email: true } } },
          },
        },
        orderBy: { updatedAt: 'asc' },
      },
    },
  });
  if (!liveSession) throw new AppError('NOT_FOUND', 'Session not found.', 404);

  requireWorkspacePermission(session, liveSession.offering.workspaceId, 'roster:manage');

  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const header = 'Session,Student Name,Email,Status,Joined At (UTC),Updated At (UTC)';
  const rows = liveSession.attendances.map((a) =>
    [
      escapeCsv(liveSession.title),
      escapeCsv(a.enrollment.student.fullName),
      escapeCsv(a.enrollment.student.email),
      escapeCsv(a.status),
      escapeCsv(a.joinedAt ? a.joinedAt.toISOString() : ''),
      escapeCsv(a.updatedAt.toISOString()),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export async function getStudentLiveSessions(session: AuthenticatedSession | null) {
  const authed = requireAuth(session);
  const now = new Date();

  const enrollments = await db.enrollment.findMany({
    where: { studentId: authed.userId, status: { in: ['ACTIVE', 'COMPLETED'] } },
    include: {
      offering: {
        include: {
          sessions: {
            include: {
              attendances: { where: { enrollment: { studentId: authed.userId } } },
            },
            orderBy: { startsAt: 'asc' },
          },
        },
      },
    },
  });

  const allSessions = enrollments.flatMap((enr) =>
    enr.offering.sessions
      .filter((s) => !s.bookingSlotId || s.bookingSlotId === enr.bookingSlotId)
      .map((s) => ({
        sessionId: s.id,
        courseTitle: enr.courseTitleSnapshot,
        offeringLabel: enr.offeringLabelSnapshot,
        title: s.title,
        description: s.description,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        status: s.status,
        meetingJoinUrl: s.status !== 'CANCELLED' ? s.meetingJoinUrl : null,
        recordingUrl: s.recordingUrl,
        attendanceStatus: s.attendances[0]?.status ?? null,
      }))
  );

  return {
    upcoming: allSessions.filter(
      (s) => s.endsAt >= now && s.status !== 'CANCELLED' && s.status !== 'COMPLETED'
    ),
    past: allSessions.filter(
      (s) => s.endsAt < now || s.status === 'COMPLETED' || s.status === 'CANCELLED' || s.status === 'NO_SHOW'
    ),
  };
}
