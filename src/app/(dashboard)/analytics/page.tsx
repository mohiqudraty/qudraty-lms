import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { hasPlatformRole } from '@/lib/authz';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  getAcademyAnalytics,
  getInstructorAnalytics,
  getPlatformAnalytics,
  getStudentAnalytics,
} from '@/modules/analytics/service';

export const dynamic = 'force-dynamic';

function formatMoney(minor: number): string {
  return `$${(minor / 100).toFixed(2)}`;
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{
    scope?: string;
    dateFrom?: string;
    dateTo?: string;
    courseId?: string;
    offeringId?: string;
  }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const sp = await searchParams;
  const isPlatformAdmin = hasPlatformRole(session, ['SUPER_ADMIN', 'FINANCE_ADMIN']);
  const activeWsId = session.activeWorkspaceId ?? session.memberships[0]?.workspaceId ?? null;
  const activeMembership = session.memberships.find((m) => m.workspaceId === activeWsId) ?? null;
  const canAcademy =
    isPlatformAdmin ||
    activeMembership?.role === 'ACADEMY_OWNER' ||
    activeMembership?.role === 'ACADEMY_ADMIN';
  const canInstructor =
    canAcademy || activeMembership?.role === 'ACADEMY_INSTRUCTOR';

  const requestedScope = sp.scope ?? 'student';
  const scope =
    requestedScope === 'platform' && isPlatformAdmin
      ? 'platform'
      : requestedScope === 'academy' && canAcademy && activeWsId
        ? 'academy'
        : requestedScope === 'instructor' && canInstructor && activeWsId
          ? 'instructor'
          : 'student';

  const filter = {
    ...(sp.dateFrom ? { dateFrom: sp.dateFrom } : {}),
    ...(sp.dateTo ? { dateTo: sp.dateTo } : {}),
    ...(sp.courseId ? { courseId: sp.courseId } : {}),
    ...(sp.offeringId ? { offeringId: sp.offeringId } : {}),
  };

  const exportParams = new URLSearchParams({ scope });
  if (activeWsId && (scope === 'instructor' || scope === 'academy')) {
    exportParams.set('workspaceId', activeWsId);
  }
  if (sp.dateFrom) exportParams.set('dateFrom', sp.dateFrom);
  if (sp.dateTo) exportParams.set('dateTo', sp.dateTo);
  if (sp.courseId) exportParams.set('courseId', sp.courseId);
  if (sp.offeringId) exportParams.set('offeringId', sp.offeringId);

  const studentData = scope === 'student' ? await getStudentAnalytics(session, filter) : null;
  const instructorData =
    scope === 'instructor' && activeWsId
      ? await getInstructorAnalytics(session, activeWsId, filter)
      : null;
  const academyData =
    scope === 'academy' && activeWsId
      ? await getAcademyAnalytics(session, activeWsId, filter)
      : null;
  const platformData = scope === 'platform' ? await getPlatformAnalytics(session, filter) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Analytics &amp; Reporting</h1>
          <p className="text-sm text-[#64748B]">
            Server-verified learning, cohort, and financial metrics with CSV export.
          </p>
        </div>
        <Button size="sm" variant="secondary" asChild>
          <a href={`/api/analytics/export?${exportParams.toString()}`}>Export CSV</a>
        </Button>
      </div>

      {/* Scope Switcher */}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={scope === 'student' ? 'default' : 'secondary'} asChild>
          <Link href="/analytics?scope=student">Student Analytics</Link>
        </Button>
        {canInstructor && activeWsId && (
          <Button size="sm" variant={scope === 'instructor' ? 'default' : 'secondary'} asChild>
            <Link href="/analytics?scope=instructor">Instructor Analytics</Link>
          </Button>
        )}
        {canAcademy && activeWsId && (
          <Button size="sm" variant={scope === 'academy' ? 'default' : 'secondary'} asChild>
            <Link href="/analytics?scope=academy">Academy Analytics</Link>
          </Button>
        )}
        {isPlatformAdmin && (
          <Button size="sm" variant={scope === 'platform' ? 'default' : 'secondary'} asChild>
            <Link href="/analytics?scope=platform">Platform Analytics</Link>
          </Button>
        )}
      </div>

      {/* Date Filter Form */}
      <form method="GET" className="flex flex-wrap items-end gap-3 rounded-lg border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="scope" value={scope} />
        <div>
          <label className="block text-xs font-medium text-[#475569]">Date From</label>
          <input
            type="date"
            name="dateFrom"
            defaultValue={sp.dateFrom ?? ''}
            className="mt-1 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#475569]">Date To</label>
          <input
            type="date"
            name="dateTo"
            defaultValue={sp.dateTo ?? ''}
            className="mt-1 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-sm"
          />
        </div>
        <Button type="submit" size="sm">
          Apply Filters
        </Button>
      </form>

      {/* STUDENT VIEW */}
      {studentData && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Avg Course Progress</p>
                <p className="text-xl font-bold">{studentData.summary.avgProgressPercent}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Lessons Completed</p>
                <p className="text-xl font-bold">{studentData.summary.totalLessonsCompleted}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Avg Quiz / Assignment</p>
                <p className="text-xl font-bold">
                  {studentData.summary.avgQuizScorePct}% / {studentData.summary.avgAssignmentScorePct}%
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Attendance Rate</p>
                <p className="text-xl font-bold">{studentData.summary.attendance.attendanceRatePct}%</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Course Progress Table</CardTitle>
              <CardDescription>
                Tracked playback time: {Math.round(studentData.summary.trackedLearningSeconds / 60)} min
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {studentData.courses.items.length === 0 ? (
                <p className="text-sm text-[#64748B]">No enrollments found for this filter.</p>
              ) : (
                studentData.courses.items.map((c) => (
                  <div
                    key={c.enrollmentId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2E8F0] p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#0F172A]">{c.courseTitle}</p>
                      <p className="text-xs text-[#64748B]">
                        {c.offeringLabel} · {c.lessonsCompleted}/{c.totalLessons} lessons
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={c.status === 'COMPLETED' ? 'success' : 'brand'}>
                        {c.progressPercent}%
                      </Badge>
                      <Badge variant="default">{c.status}</Badge>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* INSTRUCTOR VIEW */}
      {instructorData && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Gross Revenue</p>
                <p className="text-lg font-bold">{formatMoney(instructorData.financials.grossRevenueMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Net Revenue</p>
                <p className="text-lg font-bold">{formatMoney(instructorData.financials.netRevenueMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Platform Commission</p>
                <p className="text-lg font-bold">{formatMoney(instructorData.financials.recognizedCommissionMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Pending Earnings</p>
                <p className="text-lg font-bold">{formatMoney(instructorData.financials.pendingInstructorEarningsMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Paid Earnings</p>
                <p className="text-lg font-bold">{formatMoney(instructorData.financials.paidInstructorEarningsMinor)}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Instructor Course Performance</CardTitle>
              <CardDescription>
                {instructorData.summary.totalCourses} courses · {instructorData.summary.activeOfferings}{' '}
                active offerings · {instructorData.summary.totalStudents} students · Avg Rating{' '}
                {instructorData.summary.averageRating}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {instructorData.courses.items.map((c) => (
                <div
                  key={c.courseId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2E8F0] p-3 text-sm"
                >
                  <span className="font-semibold text-[#0F172A]">{c.title}</span>
                  <div className="flex gap-2 text-xs text-[#475569]">
                    <span>{c.enrollments} enrollments</span>
                    <span>{c.completionRatePct}% completion</span>
                    <span>★ {c.avgRating}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ACADEMY VIEW */}
      {academyData && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Academy Gross Revenue</p>
                <p className="text-lg font-bold">{formatMoney(academyData.financials.grossRevenueMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Net Revenue</p>
                <p className="text-lg font-bold">{formatMoney(academyData.financials.netRevenueMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Students / Completion</p>
                <p className="text-lg font-bold">
                  {academyData.summary.totalStudents} ({academyData.summary.completionRatePct}%)
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Active Instructors</p>
                <p className="text-lg font-bold">{academyData.summary.activeInstructors}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cohort &amp; Offering Performance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {academyData.cohortPerformance.items.map((c) => (
                <div
                  key={c.offeringId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2E8F0] p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[#0F172A]">{c.label}</p>
                    <p className="text-xs text-[#64748B]">
                      {c.courseTitle} · {c.instructorName}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="default">{c.deliveryMode}</Badge>
                    <Badge variant="brand">
                      {c.enrolled}/{c.maxCapacity ?? '∞'} seats
                    </Badge>
                    <Badge variant="success">{c.completionRatePct}% done</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* PLATFORM VIEW */}
      {platformData && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Gross Revenue</p>
                <p className="text-lg font-bold">{formatMoney(platformData.financials.grossRevenueMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Net Revenue</p>
                <p className="text-lg font-bold">{formatMoney(platformData.financials.netRevenueMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Recognized Commission</p>
                <p className="text-lg font-bold">{formatMoney(platformData.financials.recognizedCommissionMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Pending Instructor Earnings</p>
                <p className="text-lg font-bold">{formatMoney(platformData.financials.pendingInstructorEarningsMinor)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#64748B]">Paid Instructor Earnings</p>
                <p className="text-lg font-bold">{formatMoney(platformData.financials.paidInstructorEarningsMinor)}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Platform Growth &amp; Engagement</CardTitle>
              <CardDescription>
                {platformData.userGrowth.newUsersCount} users ·{' '}
                {platformData.marketplaceActivity.publishedCourses} published courses ·{' '}
                {platformData.courseEngagement.totalEnrollments} enrollments ·{' '}
                {platformData.courseEngagement.completedLessonsCount} lessons completed
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {platformData.workspaces.items.map((w) => (
                <div
                  key={w.workspaceId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2E8F0] p-3 text-sm"
                >
                  <span className="font-semibold text-[#0F172A]">{w.name}</span>
                  <div className="flex gap-3 text-xs text-[#475569]">
                    <span>Gross: {formatMoney(w.grossRevenueMinor)}</span>
                    <span>Commission: {formatMoney(w.recognizedCommissionMinor)}</span>
                    <span>Paid: {formatMoney(w.paidInstructorEarningsMinor)}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
