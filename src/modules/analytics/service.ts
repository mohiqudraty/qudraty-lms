import type { AuthenticatedSession } from '@/lib/auth';
import { hasPlatformRole } from '@/lib/authz';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import { getOrComputeCached } from './cache';
import {
  bucketByDay,
  computeFinancialBreakdown,
  paginateList,
  toCsv,
} from './metrics';
import { analyticsFilterSchema, type AnalyticsFilterInput, type ParsedAnalyticsFilter } from './schemas';

function buildDateWhere(filter: ParsedAnalyticsFilter): { gte?: Date; lte?: Date } | undefined {
  if (!filter.dateFrom && !filter.dateTo) return undefined;
  return {
    ...(filter.dateFrom ? { gte: filter.dateFrom } : {}),
    ...(filter.dateTo ? { lte: filter.dateTo } : {}),
  };
}

function filterCacheKey(scope: string, scopeId: string, f: ParsedAnalyticsFilter): string {
  return [
    scope,
    scopeId,
    f.dateFrom?.toISOString() ?? '',
    f.dateTo?.toISOString() ?? '',
    f.courseId ?? '',
    f.offeringId ?? '',
    f.page,
    f.pageSize,
  ].join('|');
}

async function assertWorkspaceAnalyticsAccess(
  actor: AuthenticatedSession,
  workspaceId: string,
  allowedRoles: readonly ('ACADEMY_OWNER' | 'ACADEMY_ADMIN' | 'ACADEMY_INSTRUCTOR')[],
): Promise<void> {
  if (hasPlatformRole(actor, ['SUPER_ADMIN', 'FINANCE_ADMIN'])) return;

  const membership = await db.workspaceMembership.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: actor.userId } },
    select: { status: true, role: true },
  });

  if (
    !membership ||
    membership.status !== 'ACTIVE' ||
    !(allowedRoles as readonly string[]).includes(membership.role)
  ) {
    throw new AppError(
      'FORBIDDEN',
      'You do not have permission to view analytics for this workspace.',
      403,
    );
  }
}

// ---------------------------------------------------------------------------
// 1. Student Analytics (strictly scoped to actor.userId)
// ---------------------------------------------------------------------------

export async function getStudentAnalytics(
  actor: AuthenticatedSession,
  rawFilter?: AnalyticsFilterInput,
) {
  const filter = analyticsFilterSchema.parse(rawFilter ?? {});
  const createdAt = buildDateWhere(filter);

  return getOrComputeCached(
    filterCacheKey('student', actor.userId, filter),
    async () => {
      const enrollments = await db.enrollment.findMany({
        where: {
          studentId: actor.userId,
          status: { in: ['ACTIVE', 'COMPLETED'] },
          ...(createdAt ? { createdAt } : {}),
          ...(filter.offeringId ? { offeringId: filter.offeringId } : {}),
          ...(filter.courseId ? { offering: { courseId: filter.courseId } } : {}),
        },
        include: {
          offering: {
            select: {
              id: true,
              label: true,
              courseId: true,
              course: {
                select: {
                  id: true,
                  title: true,
                  sections: {
                    where: { deletedAt: null },
                    select: {
                      lessons: { where: { deletedAt: null }, select: { id: true } },
                    },
                  },
                },
              },
            },
          },
          quizAttempts: {
            where: { submittedAt: { not: null } },
            select: { scorePct: true, passed: true },
          },
          assignmentSubmissions: {
            select: { score: true, status: true, assignment: { select: { maxScore: true } } },
          },
          attendances: { select: { status: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      const enrollmentIds = enrollments.map((e) => e.id);
      const progresses =
        enrollmentIds.length > 0
          ? await db.lessonProgress.findMany({
              where: { enrollmentId: { in: enrollmentIds } },
              select: {
                enrollmentId: true,
                completed: true,
                lastPositionSeconds: true,
              },
            })
          : [];

      const progressByEnrollment = new Map<
        string,
        { completed: number; trackedSeconds: number }
      >();
      for (const p of progresses) {
        const cur = progressByEnrollment.get(p.enrollmentId) ?? {
          completed: 0,
          trackedSeconds: 0,
        };
        if (p.completed) cur.completed += 1;
        cur.trackedSeconds += Math.max(0, p.lastPositionSeconds);
        progressByEnrollment.set(p.enrollmentId, cur);
      }

      let totalLessonsCompleted = 0;
      let totalTrackedLearningSeconds = 0;
      let quizAttemptsCount = 0;
      let quizPassedCount = 0;
      let quizScoreSum = 0;
      let assignmentsSubmitted = 0;
      let assignmentsGraded = 0;
      let assignmentPctSum = 0;
      let attPresent = 0;
      let attLate = 0;
      let attAbsent = 0;
      let attExcused = 0;
      let completedCourses = 0;

      const courseRows = enrollments.map((e) => {
        const totalLessons = e.offering.course.sections.reduce(
          (acc, s) => acc + s.lessons.length,
          0,
        );
        const prog = progressByEnrollment.get(e.id) ?? { completed: 0, trackedSeconds: 0 };
        totalLessonsCompleted += prog.completed;
        totalTrackedLearningSeconds += prog.trackedSeconds;
        if (e.status === 'COMPLETED' || e.progressPercent >= 100) completedCourses += 1;

        for (const qa of e.quizAttempts) {
          quizAttemptsCount += 1;
          if (qa.passed) quizPassedCount += 1;
          if (qa.scorePct !== null) quizScoreSum += qa.scorePct;
        }

        for (const sub of e.assignmentSubmissions) {
          assignmentsSubmitted += 1;
          if (sub.score !== null && sub.assignment.maxScore > 0) {
            assignmentsGraded += 1;
            assignmentPctSum += Math.round((sub.score / sub.assignment.maxScore) * 100);
          }
        }

        for (const att of e.attendances) {
          if (att.status === 'PRESENT') attPresent += 1;
          else if (att.status === 'LATE') attLate += 1;
          else if (att.status === 'ABSENT') attAbsent += 1;
          else if (att.status === 'EXCUSED') attExcused += 1;
        }

        return {
          enrollmentId: e.id,
          courseId: e.offering.courseId,
          courseTitle: e.offering.course.title,
          offeringLabel: e.offering.label,
          status: e.status,
          progressPercent: e.progressPercent,
          lessonsCompleted: prog.completed,
          totalLessons,
          trackedLearningSeconds: prog.trackedSeconds,
        };
      });

      const totalAttendanceRecords = attPresent + attLate + attAbsent + attExcused;
      const attendanceRatePct =
        totalAttendanceRecords > 0
          ? Math.round(((attPresent + attLate) / totalAttendanceRecords) * 100)
          : 0;
      const avgProgressPercent =
        enrollments.length > 0
          ? Math.round(
              enrollments.reduce((sum, e) => sum + e.progressPercent, 0) / enrollments.length,
            )
          : 0;

      return {
        summary: {
          enrolledCourses: enrollments.length,
          completedCourses,
          avgProgressPercent,
          totalLessonsCompleted,
          trackedLearningSeconds: totalTrackedLearningSeconds,
          quizAttemptsCount,
          quizPassedCount,
          avgQuizScorePct:
            quizAttemptsCount > 0 ? Math.round(quizScoreSum / quizAttemptsCount) : 0,
          assignmentsSubmitted,
          assignmentsGraded,
          avgAssignmentScorePct:
            assignmentsGraded > 0 ? Math.round(assignmentPctSum / assignmentsGraded) : 0,
          attendance: {
            present: attPresent,
            late: attLate,
            absent: attAbsent,
            excused: attExcused,
            attendanceRatePct,
          },
        },
        courses: paginateList(courseRows, filter.page, filter.pageSize),
      };
    },
    { bypass: filter.noCache },
  );
}

// ---------------------------------------------------------------------------
// 2. Instructor Analytics
// ---------------------------------------------------------------------------

export async function getInstructorAnalytics(
  actor: AuthenticatedSession,
  workspaceId: string,
  rawFilter?: AnalyticsFilterInput,
) {
  await assertWorkspaceAnalyticsAccess(actor, workspaceId, [
    'ACADEMY_OWNER',
    'ACADEMY_ADMIN',
    'ACADEMY_INSTRUCTOR',
  ]);
  const filter = analyticsFilterSchema.parse(rawFilter ?? {});
  const createdAt = buildDateWhere(filter);

  return getOrComputeCached(
    filterCacheKey('instructor', workspaceId, filter),
    async () => {
      const [courses, offerings, enrollments, ledgerEntries, attendances, reviews] =
        await Promise.all([
          db.course.findMany({
            where: {
              workspaceId,
              deletedAt: null,
              ...(filter.courseId ? { id: filter.courseId } : {}),
            },
            select: { id: true, title: true, status: true, avgRating: true, reviewCount: true },
            orderBy: { createdAt: 'desc' },
          }),
          db.courseOffering.findMany({
            where: {
              workspaceId,
              ...(filter.courseId ? { courseId: filter.courseId } : {}),
              ...(filter.offeringId ? { id: filter.offeringId } : {}),
            },
            select: { id: true, courseId: true, label: true, status: true },
          }),
          db.enrollment.findMany({
            where: {
              offering: {
                workspaceId,
                ...(filter.courseId ? { courseId: filter.courseId } : {}),
                ...(filter.offeringId ? { id: filter.offeringId } : {}),
              },
              status: { in: ['ACTIVE', 'COMPLETED'] },
              ...(createdAt ? { createdAt } : {}),
            },
            select: {
              id: true,
              studentId: true,
              status: true,
              progressPercent: true,
              createdAt: true,
              offering: { select: { courseId: true } },
            },
          }),
          db.ledgerEntry.findMany({
            where: {
              workspaceId,
              ...(createdAt ? { createdAt } : {}),
            },
            select: { entryType: true, amountMinor: true, createdAt: true },
          }),
          db.attendance.findMany({
            where: {
              session: {
                offering: {
                  workspaceId,
                  ...(filter.courseId ? { courseId: filter.courseId } : {}),
                  ...(filter.offeringId ? { id: filter.offeringId } : {}),
                },
              },
              ...(createdAt ? { updatedAt: createdAt } : {}),
            },
            select: { status: true },
          }),
          db.courseReview.findMany({
            where: {
              course: {
                workspaceId,
                ...(filter.courseId ? { id: filter.courseId } : {}),
              },
              isVisible: true,
              ...(createdAt ? { createdAt } : {}),
            },
            select: { rating: true },
          }),
        ]);

      const activeOfferings = offerings.filter(
        (o) => o.status === 'OPEN_FOR_ENROLLMENT' || o.status === 'FULL',
      ).length;
      const uniqueStudents = new Set(enrollments.map((e) => e.studentId)).size;
      const completedCount = enrollments.filter(
        (e) => e.status === 'COMPLETED' || e.progressPercent >= 100,
      ).length;
      const completionRatePct =
        enrollments.length > 0 ? Math.round((completedCount / enrollments.length) * 100) : 0;

      const attended = attendances.filter(
        (a) => a.status === 'PRESENT' || a.status === 'LATE',
      ).length;
      const attendanceRatePct =
        attendances.length > 0 ? Math.round((attended / attendances.length) * 100) : 0;

      const averageRating =
        reviews.length > 0
          ? Number(
              (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(2),
            )
          : 0;

      const financials = computeFinancialBreakdown(ledgerEntries);
      const enrollmentTrends = bucketByDay(enrollments.map((e) => ({ createdAt: e.createdAt })));
      const refundTrends = bucketByDay(
        ledgerEntries
          .filter((l) => l.entryType === 'REFUND_REVERSAL')
          .map((l) => ({ createdAt: l.createdAt, amountMinor: Math.abs(l.amountMinor) })),
      );

      const courseRows = courses.map((c) => {
        const courseEnr = enrollments.filter((e) => e.offering.courseId === c.id);
        const courseComp = courseEnr.filter(
          (e) => e.status === 'COMPLETED' || e.progressPercent >= 100,
        ).length;
        return {
          courseId: c.id,
          title: c.title,
          status: c.status,
          enrollments: courseEnr.length,
          completionRatePct:
            courseEnr.length > 0 ? Math.round((courseComp / courseEnr.length) * 100) : 0,
          avgRating: c.avgRating,
          reviewCount: c.reviewCount,
        };
      });

      return {
        summary: {
          totalCourses: courses.length,
          activeOfferings,
          totalStudents: uniqueStudents,
          totalEnrollments: enrollments.length,
          completionRatePct,
          attendanceRatePct,
          averageRating,
          reviewCount: reviews.length,
        },
        financials,
        enrollmentTrends,
        refundTrends,
        courses: paginateList(courseRows, filter.page, filter.pageSize),
      };
    },
    { bypass: filter.noCache },
  );
}

// ---------------------------------------------------------------------------
// 3. Academy Analytics (Owner / Admin / Finance / Super Admin only)
// ---------------------------------------------------------------------------

export async function getAcademyAnalytics(
  actor: AuthenticatedSession,
  workspaceId: string,
  rawFilter?: AnalyticsFilterInput,
) {
  await assertWorkspaceAnalyticsAccess(actor, workspaceId, ['ACADEMY_OWNER', 'ACADEMY_ADMIN']);
  const filter = analyticsFilterSchema.parse(rawFilter ?? {});
  const createdAt = buildDateWhere(filter);

  return getOrComputeCached(
    filterCacheKey('academy', workspaceId, filter),
    async () => {
      const [offerings, enrollments, ledgerEntries] = await Promise.all([
        db.courseOffering.findMany({
          where: {
            workspaceId,
            ...(filter.courseId ? { courseId: filter.courseId } : {}),
            ...(filter.offeringId ? { id: filter.offeringId } : {}),
          },
          include: {
            course: { select: { id: true, title: true } },
            instructor: { select: { id: true, fullName: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        db.enrollment.findMany({
          where: {
            offering: {
              workspaceId,
              ...(filter.courseId ? { courseId: filter.courseId } : {}),
              ...(filter.offeringId ? { id: filter.offeringId } : {}),
            },
            status: { in: ['ACTIVE', 'COMPLETED'] },
            ...(createdAt ? { createdAt } : {}),
          },
          select: {
            id: true,
            studentId: true,
            offeringId: true,
            status: true,
            progressPercent: true,
          },
        }),
        db.ledgerEntry.findMany({
          where: {
            workspaceId,
            ...(createdAt ? { createdAt } : {}),
          },
          select: { entryType: true, amountMinor: true },
        }),
      ]);

      const financials = computeFinancialBreakdown(ledgerEntries);
      const uniqueStudents = new Set(enrollments.map((e) => e.studentId)).size;
      const completedAll = enrollments.filter(
        (e) => e.status === 'COMPLETED' || e.progressPercent >= 100,
      ).length;

      // Per-instructor aggregation
      const instMap = new Map<
        string,
        { instructorId: string; instructorName: string; offerings: number; enrollments: number; completed: number }
      >();
      // Per-course aggregation
      const courseMap = new Map<
        string,
        { courseId: string; courseTitle: string; enrollments: number; completed: number }
      >();

      const cohortRows = offerings.map((off) => {
        const offEnr = enrollments.filter((e) => e.offeringId === off.id);
        const offComp = offEnr.filter(
          (e) => e.status === 'COMPLETED' || e.progressPercent >= 100,
        ).length;

        const instCur = instMap.get(off.instructorId) ?? {
          instructorId: off.instructorId,
          instructorName: off.instructor.fullName,
          offerings: 0,
          enrollments: 0,
          completed: 0,
        };
        instCur.offerings += 1;
        instCur.enrollments += offEnr.length;
        instCur.completed += offComp;
        instMap.set(off.instructorId, instCur);

        const cCur = courseMap.get(off.courseId) ?? {
          courseId: off.courseId,
          courseTitle: off.course.title,
          enrollments: 0,
          completed: 0,
        };
        cCur.enrollments += offEnr.length;
        cCur.completed += offComp;
        courseMap.set(off.courseId, cCur);

        const utilizationPct =
          off.maxCapacity && off.maxCapacity > 0
            ? Math.round((offEnr.length / off.maxCapacity) * 100)
            : null;

        return {
          offeringId: off.id,
          label: off.label,
          courseTitle: off.course.title,
          deliveryMode: off.deliveryMode,
          instructorName: off.instructor.fullName,
          enrolled: offEnr.length,
          maxCapacity: off.maxCapacity,
          utilizationPct,
          completionRatePct: offEnr.length > 0 ? Math.round((offComp / offEnr.length) * 100) : 0,
        };
      });

      const instructorPerformance = Array.from(instMap.values()).map((i) => ({
        ...i,
        completionRatePct:
          i.enrollments > 0 ? Math.round((i.completed / i.enrollments) * 100) : 0,
      }));

      const coursePerformance = Array.from(courseMap.values()).map((c) => ({
        ...c,
        completionRatePct:
          c.enrollments > 0 ? Math.round((c.completed / c.enrollments) * 100) : 0,
      }));

      return {
        summary: {
          totalStudents: uniqueStudents,
          totalEnrollments: enrollments.length,
          completionRatePct:
            enrollments.length > 0 ? Math.round((completedAll / enrollments.length) * 100) : 0,
          activeInstructors: instructorPerformance.length,
        },
        financials,
        instructorPerformance,
        coursePerformance: paginateList(coursePerformance, filter.page, filter.pageSize),
        cohortPerformance: paginateList(cohortRows, filter.page, filter.pageSize),
      };
    },
    { bypass: filter.noCache },
  );
}

// ---------------------------------------------------------------------------
// 4. Platform Analytics (Super Admin & Finance Admin only)
// ---------------------------------------------------------------------------

export async function getPlatformAnalytics(
  actor: AuthenticatedSession,
  rawFilter?: AnalyticsFilterInput,
) {
  if (!hasPlatformRole(actor, ['SUPER_ADMIN', 'FINANCE_ADMIN'])) {
    throw new AppError(
      'FORBIDDEN',
      'Only Super Administrators and Finance Administrators can view platform analytics.',
      403,
    );
  }
  const filter = analyticsFilterSchema.parse(rawFilter ?? {});
  const createdAt = buildDateWhere(filter);

  return getOrComputeCached(
    filterCacheKey('platform', 'global', filter),
    async () => {
      const [
        usersInWindow,
        publishedCourses,
        openOfferings,
        reviewsCount,
        enrollments,
        completedLessonsCount,
        payments,
        ledgerEntries,
        workspaces,
      ] = await Promise.all([
        db.user.findMany({
          where: createdAt ? { createdAt } : undefined,
          select: { createdAt: true },
        }),
        db.course.count({
          where: {
            status: 'PUBLISHED',
            deletedAt: null,
            ...(filter.courseId ? { id: filter.courseId } : {}),
          },
        }),
        db.courseOffering.count({
          where: {
            status: { in: ['OPEN_FOR_ENROLLMENT', 'FULL'] },
            ...(filter.courseId ? { courseId: filter.courseId } : {}),
            ...(filter.offeringId ? { id: filter.offeringId } : {}),
          },
        }),
        db.courseReview.count({
          where: { isVisible: true, ...(createdAt ? { createdAt } : {}) },
        }),
        db.enrollment.findMany({
          where: {
            status: { in: ['ACTIVE', 'COMPLETED'] },
            ...(createdAt ? { createdAt } : {}),
            ...(filter.offeringId ? { offeringId: filter.offeringId } : {}),
            ...(filter.courseId ? { offering: { courseId: filter.courseId } } : {}),
          },
          select: { status: true, progressPercent: true, createdAt: true },
        }),
        db.lessonProgress.count({
          where: { completed: true, ...(createdAt ? { completedAt: createdAt } : {}) },
        }),
        db.payment.findMany({
          where: {
            status: { in: ['CAPTURED', 'PARTIALLY_REFUNDED'] },
            ...(createdAt ? { createdAt } : {}),
          },
          select: { createdAt: true, grossAmountMinor: true },
        }),
        db.ledgerEntry.findMany({
          where: createdAt ? { createdAt } : undefined,
          select: { workspaceId: true, entryType: true, amountMinor: true },
        }),
        db.workspace.findMany({
          where: { deletedAt: null },
          select: { id: true, name: true, type: true },
        }),
      ]);

      const financials = computeFinancialBreakdown(ledgerEntries);
      const completedEnrollments = enrollments.filter(
        (e) => e.status === 'COMPLETED' || e.progressPercent >= 100,
      ).length;

      // Per-workspace revenue summary for paginated table
      const ledgerByWs = new Map<string, Array<{ entryType: (typeof ledgerEntries)[number]['entryType']; amountMinor: number }>>();
      for (const entry of ledgerEntries) {
        const list = ledgerByWs.get(entry.workspaceId) ?? [];
        list.push({ entryType: entry.entryType, amountMinor: entry.amountMinor });
        ledgerByWs.set(entry.workspaceId, list);
      }

      const workspaceRows = workspaces
        .map((ws) => {
          const fin = computeFinancialBreakdown(ledgerByWs.get(ws.id) ?? []);
          return {
            workspaceId: ws.id,
            name: ws.name,
            type: ws.type,
            ...fin,
          };
        })
        .sort((a, b) => b.grossRevenueMinor - a.grossRevenueMinor);

      return {
        userGrowth: {
          newUsersCount: usersInWindow.length,
          dailyTrend: bucketByDay(usersInWindow),
        },
        marketplaceActivity: {
          publishedCourses,
          openOfferings,
          reviewsCount,
        },
        courseEngagement: {
          totalEnrollments: enrollments.length,
          completedEnrollments,
          completionRatePct:
            enrollments.length > 0
              ? Math.round((completedEnrollments / enrollments.length) * 100)
              : 0,
          completedLessonsCount,
        },
        paymentTrends: bucketByDay(
          payments.map((p) => ({ createdAt: p.createdAt, amountMinor: p.grossAmountMinor })),
        ),
        financials,
        workspaces: paginateList(workspaceRows, filter.page, filter.pageSize),
      };
    },
    { bypass: filter.noCache },
  );
}

// ---------------------------------------------------------------------------
// 5. CSV Export Generator
// ---------------------------------------------------------------------------

export async function exportAnalyticsCsv(
  actor: AuthenticatedSession,
  params: {
    scope: 'student' | 'instructor' | 'academy' | 'platform';
    workspaceId?: string;
    filter?: AnalyticsFilterInput;
  },
): Promise<{ filename: string; csv: string }> {
  const filter = { ...(params.filter ?? {}), page: 1, pageSize: 100, noCache: true };

  if (params.scope === 'student') {
    const data = await getStudentAnalytics(actor, filter);
    const csv = toCsv(
      ['Course', 'Offering', 'Status', 'Progress %', 'Lessons Completed', 'Total Lessons', 'Tracked Seconds'],
      data.courses.items.map((c) => [
        c.courseTitle,
        c.offeringLabel,
        c.status,
        c.progressPercent,
        c.lessonsCompleted,
        c.totalLessons,
        c.trackedLearningSeconds,
      ]),
    );
    return { filename: 'qudraty-student-analytics.csv', csv };
  }

  if (params.scope === 'instructor') {
    if (!params.workspaceId) throw new AppError('BAD_REQUEST', 'workspaceId is required.', 400);
    const data = await getInstructorAnalytics(actor, params.workspaceId, filter);
    const csv = toCsv(
      ['Course', 'Status', 'Enrollments', 'Completion %', 'Avg Rating', 'Reviews'],
      data.courses.items.map((c) => [
        c.title,
        c.status,
        c.enrollments,
        c.completionRatePct,
        c.avgRating,
        c.reviewCount,
      ]),
    );
    return { filename: 'qudraty-instructor-analytics.csv', csv };
  }

  if (params.scope === 'academy') {
    if (!params.workspaceId) throw new AppError('BAD_REQUEST', 'workspaceId is required.', 400);
    const data = await getAcademyAnalytics(actor, params.workspaceId, filter);
    const csv = toCsv(
      ['Offering', 'Course', 'Mode', 'Instructor', 'Enrolled', 'Max Capacity', 'Utilization %', 'Completion %'],
      data.cohortPerformance.items.map((c) => [
        c.label,
        c.courseTitle,
        c.deliveryMode,
        c.instructorName,
        c.enrolled,
        c.maxCapacity ?? 'Unlimited',
        c.utilizationPct ?? 'N/A',
        c.completionRatePct,
      ]),
    );
    return { filename: 'qudraty-academy-analytics.csv', csv };
  }

  const data = await getPlatformAnalytics(actor, filter);
  const csv = toCsv(
    [
      'Workspace',
      'Type',
      'Gross Revenue (minor)',
      'Refunds (minor)',
      'Net Revenue (minor)',
      'Recognized Commission (minor)',
      'Pending Instructor Earnings (minor)',
      'Paid Instructor Earnings (minor)',
    ],
    data.workspaces.items.map((w) => [
      w.name,
      w.type,
      w.grossRevenueMinor,
      w.refundsMinor,
      w.netRevenueMinor,
      w.recognizedCommissionMinor,
      w.pendingInstructorEarningsMinor,
      w.paidInstructorEarningsMinor,
    ]),
  );
  return { filename: 'qudraty-platform-analytics.csv', csv };
}
