import { afterAll, describe, expect, it } from 'vitest';
import type { AuthenticatedSession } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  createAuditedLedgerAdjustment,
  createSupportCase,
  getPlatformDashboardMetrics,
  getPlatformFinancialReport,
  getWorkspaceEarningsStatement,
  listAuditLogs,
  moderateCourse,
  requestWorkspacePayout,
  reviewPayoutRequest,
  reviewWorkspaceApplication,
  submitWorkspaceApplication,
  updateCommissionRate,
  updateSupportCase,
  updateUserAccountStatus,
} from '@/modules/admin/service';

function makeSession(
  userId: string,
  email: string,
  fullName: string,
  platformRoles: AuthenticatedSession['platformRoles'],
): AuthenticatedSession {
  return {
    sessionId: `sess_${userId}`,
    userId,
    email,
    fullName,
    avatarUrl: null,
    timezone: 'UTC',
    status: 'ACTIVE',
    emailVerified: new Date(),
    activeWorkspaceId: null,
    platformRoles,
    memberships: [],
    expiresAt: new Date(Date.now() + 3600_000),
  };
}

describe('Phase 17: Platform Administration, Moderation, Verification, Finance & Support (Neon DB)', () => {
  const tag = `p17-${Date.now()}`;
  const createdUserIds: string[] = [];
  const createdWorkspaceIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdAppIds: string[] = [];
  const createdSupportCaseIds: string[] = [];

  afterAll(async () => {
    if (createdSupportCaseIds.length > 0) {
      await db.supportCase.deleteMany({ where: { id: { in: createdSupportCaseIds } } });
    }
    if (createdAppIds.length > 0) {
      await db.workspaceApplication.deleteMany({ where: { id: { in: createdAppIds } } });
    }
    if (createdWorkspaceIds.length > 0) {
      await db.payout.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await db.ledgerEntry.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await db.course.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await db.workspace.deleteMany({ where: { id: { in: createdWorkspaceIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await db.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    if (createdUserIds.length > 0) {
      await db.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  it('enforces platform RBAC, course approval, instructor verification, immutable ledger adjustments, payout authorization, support cases & audit logs', async () => {
    const [superAdmin, moderator, financeAdmin, supportAgent, instructor, student] =
      await Promise.all([
        db.user.create({
          data: {
            email: `sa-${tag}@qudraty.test`,
            fullName: 'Super Admin',
            emailVerified: new Date(),
            platformRoles: { create: { role: 'SUPER_ADMIN' } },
          },
        }),
        db.user.create({
          data: {
            email: `mod-${tag}@qudraty.test`,
            fullName: 'Course Moderator',
            emailVerified: new Date(),
            platformRoles: { create: { role: 'COURSE_MODERATOR' } },
          },
        }),
        db.user.create({
          data: {
            email: `fin-${tag}@qudraty.test`,
            fullName: 'Finance Admin',
            emailVerified: new Date(),
            platformRoles: { create: { role: 'FINANCE_ADMIN' } },
          },
        }),
        db.user.create({
          data: {
            email: `sup-${tag}@qudraty.test`,
            fullName: 'Support Agent',
            emailVerified: new Date(),
            platformRoles: { create: { role: 'SUPPORT_AGENT' } },
          },
        }),
        db.user.create({
          data: {
            email: `inst-${tag}@qudraty.test`,
            fullName: 'Instructor Layla',
            emailVerified: new Date(),
            instructorProfile: {
              create: {
                handle: `layla-${tag}`,
                headline: 'English Coach',
                bio: 'Certified educator',
                isVerified: false,
              },
            },
          },
        }),
        db.user.create({
          data: {
            email: `stu-${tag}@qudraty.test`,
            fullName: 'Student Bilal',
            emailVerified: new Date(),
          },
        }),
      ]);

    createdUserIds.push(
      superAdmin.id,
      moderator.id,
      financeAdmin.id,
      supportAgent.id,
      instructor.id,
      student.id,
    );

    const saActor = makeSession(superAdmin.id, superAdmin.email, superAdmin.fullName, ['SUPER_ADMIN']);
    const modActor = makeSession(moderator.id, moderator.email, moderator.fullName, ['COURSE_MODERATOR']);
    const finActor = makeSession(financeAdmin.id, financeAdmin.email, financeAdmin.fullName, ['FINANCE_ADMIN']);
    const supActor = makeSession(supportAgent.id, supportAgent.email, supportAgent.fullName, ['SUPPORT_AGENT']);
    const instActor = makeSession(instructor.id, instructor.email, instructor.fullName, ['STUDENT']);
    const stuActor = makeSession(student.id, student.email, student.fullName, ['STUDENT']);

    // 1. Platform-level access vs Unauthorized admin access
    await expect(getPlatformDashboardMetrics(stuActor)).rejects.toThrow(/admin access required/i);
    const metrics = await getPlatformDashboardMetrics(saActor);
    expect(metrics.totalUsers).toBeGreaterThanOrEqual(6);

    // 2. Setup workspace + submitted course
    const workspace = await db.workspace.create({
      data: {
        type: 'INDIVIDUAL',
        name: `Layla Studio ${tag}`,
        slug: `layla-studio-${tag}`,
        ownerId: instructor.id,
        memberships: {
          create: { userId: instructor.id, role: 'ACADEMY_OWNER', status: 'ACTIVE' },
        },
      },
    });
    createdWorkspaceIds.push(workspace.id);

    const category = await db.category.create({
      data: { name: `Admin Cat ${tag}`, slug: `admin-cat-${tag}` },
    });
    createdCategoryIds.push(category.id);

    const course = await db.course.create({
      data: {
        workspaceId: workspace.id,
        categoryId: category.id,
        createdById: instructor.id,
        title: `Moderation Course ${tag}`,
        slug: `mod-course-${tag}`,
        description: 'Awaiting moderator approval.',
        level: 'INTERMEDIATE',
        status: 'IN_REVIEW',
      },
    });

    // 3. Course Moderation RBAC (Finance Admin blocked, Course Moderator allowed)
    await expect(
      moderateCourse(finActor, { courseId: course.id, decision: 'APPROVED', feedback: 'Wrong role' }),
    ).rejects.toThrow(/Course Moderators/i);

    const approvedCourse = await moderateCourse(modActor, {
      courseId: course.id,
      decision: 'APPROVED',
      feedback: 'Curriculum looks great.',
    });
    expect(approvedCourse.status).toBe('APPROVED');

    // 4. Instructor Verification Application
    const app = await submitWorkspaceApplication(instActor, {
      type: 'INDIVIDUAL',
      proposedName: `Layla Studio ${tag}`,
      credentials: { certificateUrl: 'https://example.test/tesol.pdf' },
    });
    createdAppIds.push(app.id);

    await expect(
      reviewWorkspaceApplication(finActor, {
        applicationId: app.id,
        decision: 'APPROVED',
        feedback: 'Unauthorized role',
      }),
    ).rejects.toThrow(/Super Administrators or Moderators/i);

    const reviewedApp = await reviewWorkspaceApplication(modActor, {
      applicationId: app.id,
      decision: 'APPROVED',
      feedback: 'TESOL credentials verified.',
    });
    expect(reviewedApp.status).toBe('APPROVED');

    const verifiedProfile = await db.instructorProfile.findUniqueOrThrow({
      where: { userId: instructor.id },
    });
    expect(verifiedProfile.isVerified).toBe(true);

    // 5. Financial Management, Commissions, Immutable Ledger Adjustments & Payout Authorization
    // Moderator cannot update commissions
    await expect(
      updateCommissionRate(modActor, {
        workspaceId: workspace.id,
        commissionRateBps: 1500,
        reason: 'Unauthorized change',
      }),
    ).rejects.toThrow(/Finance Administrators/i);

    const comm = await updateCommissionRate(finActor, {
      workspaceId: workspace.id,
      commissionRateBps: 1500,
      reason: 'Verified partner tier',
    });
    expect(comm.commissionRateBps).toBe(1500);

    // Seed sale + commission ledger entries ($100 sale, $15 commission => $85 net)
    await db.ledgerEntry.createMany({
      data: [
        {
          workspaceId: workspace.id,
          entryType: 'SALE_CREDIT',
          amountMinor: 10000,
          currency: 'USD',
          referenceType: 'Payment',
          referenceId: `pay-${tag}`,
        },
        {
          workspaceId: workspace.id,
          entryType: 'COMMISSION_DEBIT',
          amountMinor: -1500,
          currency: 'USD',
          referenceType: 'Payment',
          referenceId: `pay-${tag}`,
        },
      ],
    });

    // Audited ledger adjustment (+$5 bonus credit)
    await createAuditedLedgerAdjustment(finActor, {
      workspaceId: workspace.id,
      amountMinor: 500,
      currency: 'USD',
      referenceId: `adj-${tag}`,
      reason: 'Promotional launch bonus credit',
    });

    const statementBefore = await getWorkspaceEarningsStatement(instActor, workspace.id);
    expect(statementBefore.summary.netEarnedMinor).toBe(9000);
    expect(statementBefore.summary.availableForPayoutMinor).toBe(9000);

    // Requesting more than available balance fails
    await expect(
      requestWorkspacePayout(instActor, {
        workspaceId: workspace.id,
        amountMinor: 9500,
        currency: 'USD',
      }),
    ).rejects.toThrow(/exceeds available balance/i);

    // Workspace owner requests valid $60 payout
    const payout = await requestWorkspacePayout(instActor, {
      workspaceId: workspace.id,
      amountMinor: 6000,
      currency: 'USD',
      referenceNote: 'Monthly payout',
    });
    expect(payout.status).toBe('REQUESTED');

    // Workspace owner CANNOT approve their own payout!
    await expect(
      reviewPayoutRequest(instActor, {
        payoutId: payout.id,
        decision: 'APPROVED',
        referenceNote: 'Self-approval attempt',
      }),
    ).rejects.toThrow(/Finance Administrators/i);

    // Finance Admin approves then settles payout -> appends immutable PAYOUT_DEBIT ledger entry
    const approvedPayout = await reviewPayoutRequest(finActor, {
      payoutId: payout.id,
      decision: 'APPROVED',
      referenceNote: 'Verified bank details',
    });
    expect(approvedPayout.status).toBe('APPROVED');

    const settledPayout = await reviewPayoutRequest(finActor, {
      payoutId: payout.id,
      decision: 'SETTLED',
      referenceNote: 'Wire transfer #991',
    });
    expect(settledPayout.status).toBe('SETTLED');
    expect(settledPayout.settledAt).toBeTruthy();

    const statementAfter = await getWorkspaceEarningsStatement(finActor, workspace.id);
    expect(statementAfter.summary.settledPayoutsMinor).toBe(6000);
    expect(statementAfter.summary.availableForPayoutMinor).toBe(3000);

    const report = await getPlatformFinancialReport(finActor);
    expect(report.commissionRevenueMinor).toBeGreaterThanOrEqual(1500);

    // 6. User Suspension + Support Operations + Audit Trail Verification
    const suspended = await updateUserAccountStatus(saActor, {
      targetUserId: student.id,
      status: 'SUSPENDED',
      reason: 'Chargeback abuse investigation',
    });
    expect(suspended.status).toBe('SUSPENDED');

    const supportCase = await createSupportCase(stuActor, {
      category: 'PAYMENT_DISPUTE',
      subject: `Dispute inquiry ${tag}`,
      description: 'Need clarification on invoice.',
    });
    createdSupportCaseIds.push(supportCase.id);

    const resolvedCase = await updateSupportCase(supActor, {
      caseId: supportCase.id,
      status: 'RESOLVED',
      adminNotes: 'Clarified invoice and resolved with user.',
    });
    expect(resolvedCase.status).toBe('RESOLVED');

    // Verify audit logs captured key governance & financial actions
    const logs = await listAuditLogs(saActor, { limit: 50 });
    const actions = new Set(logs.map((l) => l.action));
    expect(actions.has('COURSE_MODERATION_APPROVED')).toBe(true);
    expect(actions.has('VERIFICATION_APPLICATION_APPROVED')).toBe(true);
    expect(actions.has('LEDGER_ADJUSTMENT_CREATED')).toBe(true);
    expect(actions.has('PAYOUT_SETTLED')).toBe(true);
    expect(actions.has('USER_SUSPENDED')).toBe(true);
    expect(actions.has('SUPPORT_CASE_UPDATED')).toBe(true);
  });
});
