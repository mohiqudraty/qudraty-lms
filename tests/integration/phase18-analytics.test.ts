import { afterAll, describe, expect, it } from 'vitest';
import type { AuthenticatedSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { clearAnalyticsCache } from '@/modules/analytics/cache';
import {
  exportAnalyticsCsv,
  getAcademyAnalytics,
  getInstructorAnalytics,
  getPlatformAnalytics,
  getStudentAnalytics,
} from '@/modules/analytics/service';

function makeSession(
  userId: string,
  email: string,
  fullName: string,
  platformRoles: AuthenticatedSession['platformRoles'] = ['STUDENT'],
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

describe('Phase 18: Analytics & Reporting (Live Neon PostgreSQL)', () => {
  const tag = `p18-${Date.now()}`;
  const createdUserIds: string[] = [];
  const createdWorkspaceIds: string[] = [];
  const createdCategoryIds: string[] = [];

  afterAll(async () => {
    clearAnalyticsCache();
    if (createdWorkspaceIds.length > 0) {
      await db.ledgerEntry.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await db.enrollment.deleteMany({
        where: { offering: { workspaceId: { in: createdWorkspaceIds } } },
      });
      await db.courseOffering.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await db.course.deleteMany({ where: { workspaceId: { in: createdWorkspaceIds } } });
      await db.workspace.deleteMany({ where: { id: { in: createdWorkspaceIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await db.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    if (createdUserIds.length > 0) {
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  });

  it('validates date filtering, permission boundaries, aggregation accuracy, revenue calculations, empty data, pagination, and CSV export', async () => {
    const [owner, academyInstructor, student, outsider, financeAdmin] = await Promise.all([
      db.user.create({
        data: { email: `own-${tag}@qudraty.test`, fullName: 'Academy Owner', emailVerified: new Date() },
      }),
      db.user.create({
        data: { email: `inst-${tag}@qudraty.test`, fullName: 'Academy Instructor', emailVerified: new Date() },
      }),
      db.user.create({
        data: { email: `stu-${tag}@qudraty.test`, fullName: 'Active Student', emailVerified: new Date() },
      }),
      db.user.create({
        data: { email: `out-${tag}@qudraty.test`, fullName: 'Empty Outsider', emailVerified: new Date() },
      }),
      db.user.create({
        data: {
          email: `fin-${tag}@qudraty.test`,
          fullName: 'Finance Admin',
          emailVerified: new Date(),
          platformRoles: { create: { role: 'FINANCE_ADMIN' } },
        },
      }),
    ]);
    createdUserIds.push(owner.id, academyInstructor.id, student.id, outsider.id, financeAdmin.id);

    const ownerActor = makeSession(owner.id, owner.email, owner.fullName);
    const instActor = makeSession(academyInstructor.id, academyInstructor.email, academyInstructor.fullName);
    const stuActor = makeSession(student.id, student.email, student.fullName);
    const outActor = makeSession(outsider.id, outsider.email, outsider.fullName);
    const finActor = makeSession(financeAdmin.id, financeAdmin.email, financeAdmin.fullName, [
      'FINANCE_ADMIN',
    ]);

    const workspace = await db.workspace.create({
      data: {
        type: 'ACADEMY',
        name: `Analytics Academy ${tag}`,
        slug: `analytics-acad-${tag}`,
        ownerId: owner.id,
        memberships: {
          create: [
            { userId: owner.id, role: 'ACADEMY_OWNER', status: 'ACTIVE' },
            { userId: academyInstructor.id, role: 'ACADEMY_INSTRUCTOR', status: 'ACTIVE' },
          ],
        },
      },
    });
    createdWorkspaceIds.push(workspace.id);

    const category = await db.category.create({
      data: { name: `Analytics Cat ${tag}`, slug: `an-cat-${tag}` },
    });
    createdCategoryIds.push(category.id);

    // Create 3 courses to test pagination (pageSize = 2)
    const courses = await Promise.all(
      [1, 2, 3].map((idx) =>
        db.course.create({
          data: {
            workspaceId: workspace.id,
            categoryId: category.id,
            createdById: owner.id,
            title: `Analytics Course ${idx} ${tag}`,
            slug: `an-course-${idx}-${tag}`,
            description: 'Course for analytics verification.',
            level: 'BEGINNER',
            status: 'PUBLISHED',
          },
        }),
      ),
    );

    const offering = await db.courseOffering.create({
      data: {
        workspaceId: workspace.id,
        courseId: courses[0]!.id,
        instructorId: academyInstructor.id,
        label: 'Cohort 1',
        deliveryMode: 'COHORT',
        priceMinor: 10000,
        currency: 'USD',
        maxCapacity: 10,
        status: 'OPEN_FOR_ENROLLMENT',
      },
    });

    await db.enrollment.create({
      data: {
        studentId: student.id,
        offeringId: offering.id,
        status: 'COMPLETED',
        progressPercent: 100,
        courseTitleSnapshot: courses[0]!.title,
        offeringLabelSnapshot: offering.label,
      },
    });

    await db.ledgerEntry.createMany({
      data: [
        {
          workspaceId: workspace.id,
          entryType: 'SALE_CREDIT',
          amountMinor: 10000,
          currency: 'USD',
          referenceType: 'Payment',
          referenceId: `p-${tag}`,
        },
        {
          workspaceId: workspace.id,
          entryType: 'COMMISSION_DEBIT',
          amountMinor: -2000,
          currency: 'USD',
          referenceType: 'Payment',
          referenceId: `p-${tag}`,
        },
        {
          workspaceId: workspace.id,
          entryType: 'PAYOUT_DEBIT',
          amountMinor: -3000,
          currency: 'USD',
          referenceType: 'Payout',
          referenceId: `po-${tag}`,
        },
      ],
    });

    // 1. Empty data handling (outsider with 0 enrollments)
    const emptyStudent = await getStudentAnalytics(outActor, { noCache: true });
    expect(emptyStudent.summary.enrolledCourses).toBe(0);
    expect(emptyStudent.summary.avgProgressPercent).toBe(0);
    expect(emptyStudent.courses.items).toHaveLength(0);

    // 2. Student analytics accuracy
    const stuAnalytics = await getStudentAnalytics(stuActor, { noCache: true });
    expect(stuAnalytics.summary.enrolledCourses).toBe(1);
    expect(stuAnalytics.summary.completedCourses).toBe(1);
    expect(stuAnalytics.summary.avgProgressPercent).toBe(100);

    // 3. Permission boundaries
    await expect(getInstructorAnalytics(outActor, workspace.id, { noCache: true })).rejects.toThrow(
      /permission/i,
    );
    // Regular ACADEMY_INSTRUCTOR cannot view Academy-level analytics
    await expect(getAcademyAnalytics(instActor, workspace.id, { noCache: true })).rejects.toThrow(
      /permission/i,
    );
    // Non-admin cannot view Platform analytics
    await expect(getPlatformAnalytics(ownerActor, { noCache: true })).rejects.toThrow(
      /Super Administrators and Finance Administrators/i,
    );

    // 4. Instructor analytics + pagination (3 courses, pageSize = 2 -> page 1 has 2, page 2 has 1)
    const instPage1 = await getInstructorAnalytics(instActor, workspace.id, {
      page: 1,
      pageSize: 2,
      noCache: true,
    });
    expect(instPage1.summary.totalCourses).toBe(3);
    expect(instPage1.summary.totalStudents).toBe(1);
    expect(instPage1.summary.completionRatePct).toBe(100);
    expect(instPage1.financials.grossRevenueMinor).toBe(10000);
    expect(instPage1.financials.recognizedCommissionMinor).toBe(2000);
    expect(instPage1.financials.paidInstructorEarningsMinor).toBe(3000);
    expect(instPage1.financials.pendingInstructorEarningsMinor).toBe(5000);
    expect(instPage1.courses.items).toHaveLength(2);
    expect(instPage1.courses.hasNextPage).toBe(true);

    const instPage2 = await getInstructorAnalytics(instActor, workspace.id, {
      page: 2,
      pageSize: 2,
      noCache: true,
    });
    expect(instPage2.courses.items).toHaveLength(1);
    expect(instPage2.courses.hasNextPage).toBe(false);

    // 5. Date filtering (future date range excludes today's enrollments & ledger entries)
    const futureFiltered = await getInstructorAnalytics(instActor, workspace.id, {
      dateFrom: new Date('2030-01-01T00:00:00Z'),
      dateTo: new Date('2030-12-31T00:00:00Z'),
      noCache: true,
    });
    expect(futureFiltered.summary.totalStudents).toBe(0);
    expect(futureFiltered.financials.grossRevenueMinor).toBe(0);

    // 6. Academy analytics & CSV export
    const acad = await getAcademyAnalytics(ownerActor, workspace.id, { noCache: true });
    expect(acad.instructorPerformance).toHaveLength(1);
    expect(acad.cohortPerformance.items[0]?.utilizationPct).toBe(10); // 1 / 10 seats

    // 7. Platform analytics & CSV export
    const plat = await getPlatformAnalytics(finActor, { noCache: true });
    expect(plat.financials.grossRevenueMinor).toBeGreaterThanOrEqual(10000);

    const exported = await exportAnalyticsCsv(finActor, { scope: 'platform' });
    expect(exported.filename).toBe('qudraty-platform-analytics.csv');
    expect(exported.csv).toContain('Recognized Commission (minor)');
    expect(exported.csv).toContain(`Analytics Academy ${tag}`);
  });
});
