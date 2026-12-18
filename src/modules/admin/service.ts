import { Prisma } from '@prisma/client';
import type { AuthenticatedSession } from '@/lib/auth';
import { hasPlatformRole } from '@/lib/authz';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { computeWorkspaceEarnings } from './finance-calc';
import {
  createSupportCaseSchema,
  ledgerAdjustmentSchema,
  moderateCourseSchema,
  requestPayoutSchema,
  reviewPayoutSchema,
  reviewWorkspaceApplicationSchema,
  submitWorkspaceApplicationSchema,
  updateCommissionRateSchema,
  updateSupportCaseSchema,
  userStatusChangeSchema,
  workspaceGovernanceSchema,
  type CreateSupportCaseInput,
  type LedgerAdjustmentInput,
  type ModerateCourseInput,
  type RequestPayoutInput,
  type ReviewPayoutInput,
  type ReviewWorkspaceApplicationInput,
  type SubmitWorkspaceApplicationInput,
  type UpdateCommissionRateInput,
  type UpdateSupportCaseInput,
  type UserStatusChangeInput,
  type WorkspaceGovernanceInput,
} from './schemas';

const ANY_ADMIN_ROLES = [
  'SUPER_ADMIN',
  'COURSE_MODERATOR',
  'FINANCE_ADMIN',
  'SUPPORT_AGENT',
] as const;

function requirePlatformRoles(
  actor: AuthenticatedSession,
  allowed: readonly ('SUPER_ADMIN' | 'COURSE_MODERATOR' | 'FINANCE_ADMIN' | 'SUPPORT_AGENT')[],
  message = 'You do not have platform-level permission for this operation.',
) {
  if (!hasPlatformRole(actor, allowed)) {
    throw new AppError('FORBIDDEN', message, 403);
  }
}

// ---------------------------------------------------------------------------
// 1. Platform Dashboard Metrics
// ---------------------------------------------------------------------------

export async function getPlatformDashboardMetrics(actor: AuthenticatedSession) {
  requirePlatformRoles(actor, ANY_ADMIN_ROLES, 'Platform admin access required.');

  const [
    totalUsers,
    activeStudents,
    instructors,
    academies,
    publishedCourses,
    activeOfferings,
    enrollments,
    capturedPayments,
    commissionDebits,
    outstandingPayouts,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({
      where: {
        status: 'ACTIVE',
        enrollments: { some: { status: { in: ['ACTIVE', 'COMPLETED'] } } },
      },
    }),
    db.instructorProfile.count(),
    db.workspace.count({ where: { type: 'ACADEMY', deletedAt: null } }),
    db.course.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
    db.courseOffering.count({ where: { status: { in: ['OPEN_FOR_ENROLLMENT', 'FULL'] } } }),
    db.enrollment.count({ where: { status: { in: ['ACTIVE', 'COMPLETED'] } } }),
    db.payment.aggregate({
      where: { status: { in: ['CAPTURED', 'PARTIALLY_REFUNDED'] } },
      _sum: { grossAmountMinor: true },
    }),
    db.ledgerEntry.aggregate({
      where: { entryType: 'COMMISSION_DEBIT' },
      _sum: { amountMinor: true },
    }),
    db.payout.aggregate({
      where: { status: { in: ['REQUESTED', 'APPROVED'] } },
      _sum: { amountMinor: true },
    }),
  ]);

  return {
    totalUsers,
    activeStudents,
    instructors,
    academies,
    publishedCourses,
    activeOfferings,
    enrollments,
    grossTransactionVolumeMinor: capturedPayments._sum.grossAmountMinor ?? 0,
    platformRevenueMinor: Math.abs(commissionDebits._sum.amountMinor ?? 0),
    outstandingPayoutsMinor: outstandingPayouts._sum.amountMinor ?? 0,
  };
}

// ---------------------------------------------------------------------------
// 2. User Administration & Audit History
// ---------------------------------------------------------------------------

export async function searchPlatformUsers(
  actor: AuthenticatedSession,
  query?: { q?: string; status?: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED'; limit?: number },
) {
  requirePlatformRoles(actor, ['SUPER_ADMIN', 'SUPPORT_AGENT', 'COURSE_MODERATOR']);
  const q = query?.q?.trim();
  const take = Math.min(Math.max(query?.limit ?? 30, 1), 100);

  return db.user.findMany({
    where: {
      ...(query?.status ? { status: query.status } : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      status: true,
      emailVerified: true,
      createdAt: true,
      platformRoles: { select: { role: true } },
      _count: { select: { enrollments: true, ownedWorkspaces: true } },
    },
    orderBy: { createdAt: 'desc' },
    take,
  });
}

export async function updateUserAccountStatus(
  actor: AuthenticatedSession,
  rawInput: UserStatusChangeInput,
) {
  requirePlatformRoles(
    actor,
    ['SUPER_ADMIN'],
    'Only Super Administrators can suspend or reactivate user accounts.',
  );
  const input = userStatusChangeSchema.parse(rawInput);

  if (input.targetUserId === actor.userId && input.status === 'SUSPENDED') {
    throw new AppError('BAD_REQUEST', 'You cannot suspend your own administrator account.', 400);
  }

  const target = await db.user.findUnique({ where: { id: input.targetUserId } });
  if (!target) {
    throw new AppError('NOT_FOUND', 'Target user not found.', 404);
  }

  const [updated] = await db.$transaction([
    db.user.update({
      where: { id: input.targetUserId },
      data: { status: input.status },
      select: { id: true, email: true, fullName: true, status: true },
    }),
    ...(input.status === 'SUSPENDED'
      ? [
          db.authSession.updateMany({
            where: { userId: input.targetUserId, revokedAt: null },
            data: { revokedAt: new Date() },
          }),
        ]
      : []),
    db.auditLog.create({
      data: {
        actorId: actor.userId,
        action: input.status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
        entityType: 'User',
        entityId: input.targetUserId,
        metadata: { previousStatus: target.status, reason: input.reason } as Prisma.InputJsonValue,
      },
    }),
  ]);

  return updated;
}

export async function listAuditLogs(
  actor: AuthenticatedSession,
  options?: { entityType?: string; limit?: number },
) {
  requirePlatformRoles(actor, ANY_ADMIN_ROLES);
  const take = Math.min(Math.max(options?.limit ?? 50, 1), 200);
  return db.auditLog.findMany({
    where: options?.entityType ? { entityType: options.entityType } : undefined,
    include: { actor: { select: { id: true, fullName: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take,
  });
}

// ---------------------------------------------------------------------------
// 3. Instructor & Academy Verification Review
// ---------------------------------------------------------------------------

export async function submitWorkspaceApplication(
  actor: AuthenticatedSession,
  rawInput: SubmitWorkspaceApplicationInput,
) {
  const input = submitWorkspaceApplicationSchema.parse(rawInput);
  return db.workspaceApplication.create({
    data: {
      applicantId: actor.userId,
      type: input.type,
      proposedName: input.proposedName,
      credentials: input.credentials as Prisma.InputJsonValue,
      status: 'PENDING',
    },
  });
}

export async function reviewWorkspaceApplication(
  actor: AuthenticatedSession,
  rawInput: ReviewWorkspaceApplicationInput,
) {
  requirePlatformRoles(
    actor,
    ['SUPER_ADMIN', 'COURSE_MODERATOR'],
    'Only Super Administrators or Moderators can review instructor/academy verification applications.',
  );
  const input = reviewWorkspaceApplicationSchema.parse(rawInput);

  const app = await db.workspaceApplication.findUnique({ where: { id: input.applicationId } });
  if (!app) {
    throw new AppError('NOT_FOUND', 'Verification application not found.', 404);
  }
  if (app.status !== 'PENDING') {
    throw new AppError('INVALID_STATE', `Application is already ${app.status}.`, 409);
  }

  const updated = await db.$transaction(async (tx) => {
    const reviewed = await tx.workspaceApplication.update({
      where: { id: app.id },
      data: {
        status: input.decision,
        reviewedById: actor.userId,
        feedback: input.feedback,
      },
    });

    if (input.decision === 'APPROVED') {
      if (app.type === 'INDIVIDUAL') {
        await tx.instructorProfile.updateMany({
          where: { userId: app.applicantId },
          data: { isVerified: true },
        });
      }
      await tx.workspace.updateMany({
        where: { ownerId: app.applicantId, type: app.type },
        data: { isVerified: true },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action:
          input.decision === 'APPROVED'
            ? 'VERIFICATION_APPLICATION_APPROVED'
            : 'VERIFICATION_APPLICATION_REJECTED',
        entityType: 'WorkspaceApplication',
        entityId: app.id,
        metadata: {
          applicantId: app.applicantId,
          type: app.type,
          feedback: input.feedback,
        } as Prisma.InputJsonValue,
      },
    });

    return reviewed;
  });

  return updated;
}

export async function updateWorkspaceGovernance(
  actor: AuthenticatedSession,
  rawInput: WorkspaceGovernanceInput,
) {
  requirePlatformRoles(
    actor,
    ['SUPER_ADMIN', 'COURSE_MODERATOR'],
    'Only Super Administrators or Moderators can update workspace verification or suspension.',
  );
  const input = workspaceGovernanceSchema.parse(rawInput);

  const ws = await db.workspace.findUnique({ where: { id: input.workspaceId } });
  if (!ws) {
    throw new AppError('NOT_FOUND', 'Workspace not found.', 404);
  }

  const [updated] = await db.$transaction([
    db.workspace.update({
      where: { id: ws.id },
      data: {
        ...(input.isVerified !== undefined ? { isVerified: input.isVerified } : {}),
        ...(input.isSuspended !== undefined ? { isSuspended: input.isSuspended } : {}),
      },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.userId,
        workspaceId: ws.id,
        action: 'WORKSPACE_GOVERNANCE_UPDATED',
        entityType: 'Workspace',
        entityId: ws.id,
        metadata: {
          isVerified: input.isVerified,
          isSuspended: input.isSuspended,
          reason: input.reason,
        } as Prisma.InputJsonValue,
      },
    }),
  ]);

  return updated;
}

// ---------------------------------------------------------------------------
// 4. Course Moderation
// ---------------------------------------------------------------------------

export async function moderateCourse(
  actor: AuthenticatedSession,
  rawInput: ModerateCourseInput,
) {
  requirePlatformRoles(
    actor,
    ['SUPER_ADMIN', 'COURSE_MODERATOR'],
    'Only Course Moderators or Super Administrators can moderate courses.',
  );
  const input = moderateCourseSchema.parse(rawInput);

  const course = await db.course.findUnique({ where: { id: input.courseId } });
  if (!course || course.deletedAt) {
    throw new AppError('NOT_FOUND', 'Course not found.', 404);
  }

  let nextStatus: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED' | 'ARCHIVED';
  if (input.decision === 'UNPUBLISH') {
    if (course.status !== 'PUBLISHED') {
      throw new AppError('INVALID_STATE', 'Only PUBLISHED courses can be unpublished.', 409);
    }
    nextStatus = 'ARCHIVED';
  } else {
    if (course.status !== 'IN_REVIEW' && course.status !== 'DRAFT') {
      throw new AppError(
        'INVALID_STATE',
        `Course in status ${course.status} cannot be reviewed directly.`,
        409,
      );
    }
    nextStatus = input.decision;
  }

  const [updated] = await db.$transaction([
    db.course.update({
      where: { id: course.id },
      data: {
        status: nextStatus,
        reviewFeedback: input.feedback,
      },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.userId,
        workspaceId: course.workspaceId,
        action: `COURSE_MODERATION_${input.decision}`,
        entityType: 'Course',
        entityId: course.id,
        metadata: {
          previousStatus: course.status,
          nextStatus,
          feedback: input.feedback,
        } as Prisma.InputJsonValue,
      },
    }),
  ]);

  return updated;
}

// ---------------------------------------------------------------------------
// 5. Financial Management, Commissions, Payouts & Audited Adjustments
// ---------------------------------------------------------------------------

export async function updateCommissionRate(
  actor: AuthenticatedSession,
  rawInput: UpdateCommissionRateInput,
) {
  requirePlatformRoles(
    actor,
    ['SUPER_ADMIN', 'FINANCE_ADMIN'],
    'Only Finance Administrators or Super Administrators can modify commission rates.',
  );
  const input = updateCommissionRateSchema.parse(rawInput);

  if (input.workspaceId) {
    const ws = await db.workspace.findUnique({ where: { id: input.workspaceId } });
    if (!ws) throw new AppError('NOT_FOUND', 'Workspace not found.', 404);

    const [updated] = await db.$transaction([
      db.workspace.update({
        where: { id: ws.id },
        data: { commissionRateBps: input.commissionRateBps },
      }),
      db.auditLog.create({
        data: {
          actorId: actor.userId,
          workspaceId: ws.id,
          action: 'WORKSPACE_COMMISSION_UPDATED',
          entityType: 'Workspace',
          entityId: ws.id,
          metadata: {
            previousBps: ws.commissionRateBps,
            newBps: input.commissionRateBps,
            reason: input.reason,
          } as Prisma.InputJsonValue,
        },
      }),
    ]);
    return { scope: 'WORKSPACE' as const, workspaceId: updated.id, commissionRateBps: updated.commissionRateBps };
  }

  const [setting] = await db.$transaction([
    db.platformSetting.upsert({
      where: { key: 'default_commission_bps' },
      create: {
        key: 'default_commission_bps',
        value: String(input.commissionRateBps),
        updatedById: actor.userId,
      },
      update: {
        value: String(input.commissionRateBps),
        updatedById: actor.userId,
      },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.userId,
        action: 'PLATFORM_COMMISSION_UPDATED',
        entityType: 'PlatformSetting',
        entityId: 'default_commission_bps',
        metadata: { newBps: input.commissionRateBps, reason: input.reason } as Prisma.InputJsonValue,
      },
    }),
  ]);

  return { scope: 'PLATFORM' as const, commissionRateBps: Number(setting.value) };
}

export async function getWorkspaceEarningsStatement(
  actor: AuthenticatedSession,
  workspaceId: string,
) {
  const isFinance = hasPlatformRole(actor, ['SUPER_ADMIN', 'FINANCE_ADMIN']);
  if (!isFinance) {
    const membership = await db.workspaceMembership.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: actor.userId } },
      select: { status: true, role: true },
    });
    if (
      !membership ||
      membership.status !== 'ACTIVE' ||
      (membership.role !== 'ACADEMY_OWNER' && membership.role !== 'ACADEMY_ADMIN')
    ) {
      throw new AppError(
        'FORBIDDEN',
        'Only workspace owners/admins or Finance Administrators can view earning statements.',
        403,
      );
    }
  }

  const [workspace, entries, payouts] = await Promise.all([
    db.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true, type: true, commissionRateBps: true },
    }),
    db.ledgerEntry.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    }),
    db.payout.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  if (!workspace) {
    throw new AppError('NOT_FOUND', 'Workspace not found.', 404);
  }

  const summary = computeWorkspaceEarnings(entries, payouts);
  return { workspace, summary, entries, payouts };
}

export async function requestWorkspacePayout(
  actor: AuthenticatedSession,
  rawInput: RequestPayoutInput,
) {
  const input = requestPayoutSchema.parse(rawInput);

  const isSuperAdmin = hasPlatformRole(actor, ['SUPER_ADMIN']);
  if (!isSuperAdmin) {
    const membership = await db.workspaceMembership.findUnique({
      where: { workspaceId_userId: { workspaceId: input.workspaceId, userId: actor.userId } },
      select: { status: true, role: true },
    });
    if (!membership || membership.status !== 'ACTIVE' || membership.role !== 'ACADEMY_OWNER') {
      throw new AppError('FORBIDDEN', 'Only the workspace owner can request payouts.', 403);
    }
  }

  return db.$transaction(async (tx) => {
    const [entries, payouts] = await Promise.all([
      tx.ledgerEntry.findMany({ where: { workspaceId: input.workspaceId } }),
      tx.payout.findMany({ where: { workspaceId: input.workspaceId } }),
    ]);

    const summary = computeWorkspaceEarnings(entries, payouts);
    if (input.amountMinor > summary.availableForPayoutMinor) {
      throw new AppError(
        'INVALID_STATE',
        `Requested payout (${input.amountMinor}) exceeds available balance (${summary.availableForPayoutMinor}).`,
        409,
      );
    }

    const payout = await tx.payout.create({
      data: {
        workspaceId: input.workspaceId,
        amountMinor: input.amountMinor,
        currency: input.currency.toUpperCase(),
        status: 'REQUESTED',
        requestedById: actor.userId,
        referenceNote: input.referenceNote ?? null,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        workspaceId: input.workspaceId,
        action: 'PAYOUT_REQUESTED',
        entityType: 'Payout',
        entityId: payout.id,
        metadata: { amountMinor: payout.amountMinor, currency: payout.currency } as Prisma.InputJsonValue,
      },
    });

    return payout;
  });
}

export async function reviewPayoutRequest(
  actor: AuthenticatedSession,
  rawInput: ReviewPayoutInput,
) {
  requirePlatformRoles(
    actor,
    ['SUPER_ADMIN', 'FINANCE_ADMIN'],
    'Only Finance Administrators or Super Administrators can approve, settle, or reject payouts.',
  );
  const input = reviewPayoutSchema.parse(rawInput);

  return db.$transaction(async (tx) => {
    const payout = await tx.payout.findUnique({ where: { id: input.payoutId } });
    if (!payout) {
      throw new AppError('NOT_FOUND', 'Payout request not found.', 404);
    }

    const validTransition =
      (payout.status === 'REQUESTED' && (input.decision === 'APPROVED' || input.decision === 'REJECTED')) ||
      (payout.status === 'APPROVED' && (input.decision === 'SETTLED' || input.decision === 'REJECTED'));

    if (!validTransition) {
      throw new AppError(
        'INVALID_STATE',
        `Cannot transition payout from ${payout.status} to ${input.decision}.`,
        409,
      );
    }

    const updated = await tx.payout.update({
      where: { id: payout.id },
      data: {
        status: input.decision,
        approvedById: actor.userId,
        settledAt: input.decision === 'SETTLED' ? new Date() : null,
        referenceNote: input.referenceNote,
      },
    });

    if (input.decision === 'SETTLED') {
      await tx.ledgerEntry.create({
        data: {
          workspaceId: payout.workspaceId,
          entryType: 'PAYOUT_DEBIT',
          amountMinor: -payout.amountMinor,
          currency: payout.currency,
          referenceType: 'Payout',
          referenceId: payout.id,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        workspaceId: payout.workspaceId,
        action: `PAYOUT_${input.decision}`,
        entityType: 'Payout',
        entityId: payout.id,
        metadata: {
          previousStatus: payout.status,
          amountMinor: payout.amountMinor,
          referenceNote: input.referenceNote,
        } as Prisma.InputJsonValue,
      },
    });

    return updated;
  });
}

/**
 * Historical Payment and LedgerEntry records are immutable.
 * Any administrative financial correction MUST append a new ADJUSTMENT ledger entry + AuditLog.
 */
export async function createAuditedLedgerAdjustment(
  actor: AuthenticatedSession,
  rawInput: LedgerAdjustmentInput,
) {
  requirePlatformRoles(
    actor,
    ['SUPER_ADMIN', 'FINANCE_ADMIN'],
    'Only Finance Administrators or Super Administrators can record audited ledger adjustments.',
  );
  const input = ledgerAdjustmentSchema.parse(rawInput);

  const ws = await db.workspace.findUnique({ where: { id: input.workspaceId } });
  if (!ws) {
    throw new AppError('NOT_FOUND', 'Workspace not found.', 404);
  }

  const [entry] = await db.$transaction([
    db.ledgerEntry.create({
      data: {
        workspaceId: input.workspaceId,
        entryType: 'ADJUSTMENT',
        amountMinor: input.amountMinor,
        currency: input.currency.toUpperCase(),
        referenceType: 'AuditedAdjustment',
        referenceId: input.referenceId,
      },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.userId,
        workspaceId: input.workspaceId,
        action: 'LEDGER_ADJUSTMENT_CREATED',
        entityType: 'LedgerEntry',
        entityId: input.referenceId,
        metadata: {
          amountMinor: input.amountMinor,
          currency: input.currency.toUpperCase(),
          reason: input.reason,
        } as Prisma.InputJsonValue,
      },
    }),
  ]);

  return entry;
}

export async function getPlatformFinancialReport(actor: AuthenticatedSession) {
  requirePlatformRoles(
    actor,
    ['SUPER_ADMIN', 'FINANCE_ADMIN'],
    'Only Finance Administrators or Super Administrators can view platform financial reports.',
  );

  const [paymentsCaptured, refundsCompleted, ledgerGroups, payouts] = await Promise.all([
    db.payment.aggregate({
      where: { status: { in: ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'] } },
      _sum: { grossAmountMinor: true },
      _count: { id: true },
    }),
    db.refund.aggregate({
      _sum: { amountMinor: true },
      _count: { id: true },
    }),
    db.ledgerEntry.groupBy({
      by: ['entryType'],
      _sum: { amountMinor: true },
    }),
    db.payout.findMany({
      include: { workspace: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
  ]);

  const byType = new Map(ledgerGroups.map((g) => [g.entryType, g._sum.amountMinor ?? 0]));
  const saleCreditsMinor = byType.get('SALE_CREDIT') ?? 0;
  const commissionRevenueMinor = Math.abs(byType.get('COMMISSION_DEBIT') ?? 0);
  const refundReversalsMinor = Math.abs(byType.get('REFUND_REVERSAL') ?? 0);
  const settledPayoutsMinor = Math.abs(byType.get('PAYOUT_DEBIT') ?? 0);
  const adjustmentsMinor = byType.get('ADJUSTMENT') ?? 0;
  const capturedPaymentsMinor = paymentsCaptured._sum.grossAmountMinor ?? 0;

  return {
    capturedPaymentsCount: paymentsCaptured._count.id,
    capturedPaymentsMinor,
    saleCreditsMinor,
    commissionRevenueMinor,
    refundsCompletedCount: refundsCompleted._count.id,
    refundsCompletedMinor: refundsCompleted._sum.amountMinor ?? 0,
    refundReversalsMinor,
    settledPayoutsMinor,
    adjustmentsMinor,
    reconciliationDeltaMinor: capturedPaymentsMinor - saleCreditsMinor,
    recentPayouts: payouts,
  };
}

// ---------------------------------------------------------------------------
// 6. Support Operations
// ---------------------------------------------------------------------------

export async function createSupportCase(
  actor: AuthenticatedSession,
  rawInput: CreateSupportCaseInput,
) {
  const input = createSupportCaseSchema.parse(rawInput);
  return db.supportCase.create({
    data: {
      category: input.category,
      reporterId: actor.userId,
      targetUserId: input.targetUserId ?? null,
      paymentId: input.paymentId ?? null,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      subject: input.subject,
      description: input.description,
    },
  });
}

export async function listSupportCases(
  actor: AuthenticatedSession,
  options?: { status?: string; category?: string },
) {
  requirePlatformRoles(actor, ANY_ADMIN_ROLES, 'Support or Admin access required.');
  return db.supportCase.findMany({
    where: {
      ...(options?.status ? { status: options.status } : {}),
      ...(options?.category ? { category: options.category } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export async function updateSupportCase(
  actor: AuthenticatedSession,
  rawInput: UpdateSupportCaseInput,
) {
  requirePlatformRoles(
    actor,
    ['SUPER_ADMIN', 'SUPPORT_AGENT', 'FINANCE_ADMIN', 'COURSE_MODERATOR'],
    'Authorized support or admin role required to update support cases.',
  );
  const input = updateSupportCaseSchema.parse(rawInput);

  const existing = await db.supportCase.findUnique({ where: { id: input.caseId } });
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Support case not found.', 404);
  }

  const [updated] = await db.$transaction([
    db.supportCase.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        adminNotes: input.adminNotes ?? existing.adminNotes,
        assignedToId: actor.userId,
        resolvedAt: input.status === 'RESOLVED' || input.status === 'CLOSED' ? new Date() : null,
      },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.userId,
        action: 'SUPPORT_CASE_UPDATED',
        entityType: 'SupportCase',
        entityId: existing.id,
        metadata: {
          previousStatus: existing.status,
          nextStatus: input.status,
          adminNotes: input.adminNotes ?? null,
        } as Prisma.InputJsonValue,
      },
    }),
  ]);

  return updated;
}
