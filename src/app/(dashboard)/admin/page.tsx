import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { hasPlatformRole } from '@/lib/authz';
import { db } from '@/lib/db';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  moderateCourseAction,
  reviewApplicationAction,
  reviewPayoutAction,
  toggleUserStatusAction,
  updateSupportCaseAction,
} from '@/modules/admin/actions';
import {
  getPlatformDashboardMetrics,
  listAuditLogs,
  listSupportCases,
  searchPlatformUsers,
} from '@/modules/admin/service';

export const dynamic = 'force-dynamic';

function formatMoney(minor: number): string {
  return `$${(minor / 100).toFixed(2)}`;
}

export default async function AdminDashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const isAdmin = hasPlatformRole(session, [
    'SUPER_ADMIN',
    'COURSE_MODERATOR',
    'FINANCE_ADMIN',
    'SUPPORT_AGENT',
  ]);

  if (!isAdmin) {
    return (
      <Card>
        <CardHeader>
          <Badge variant="danger">403 Forbidden</Badge>
          <CardTitle>Platform Administration Restricted</CardTitle>
          <CardDescription>
            This portal is restricted to authorized Super Administrators, Course Moderators, Finance
            Administrators, and Support Agents.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const canModerate = hasPlatformRole(session, ['SUPER_ADMIN', 'COURSE_MODERATOR']);
  const canFinance = hasPlatformRole(session, ['SUPER_ADMIN', 'FINANCE_ADMIN']);
  const isSuperAdmin = hasPlatformRole(session, ['SUPER_ADMIN']);

  const [metrics, pendingCourses, pendingApps, pendingPayouts, supportCases, recentUsers, audits] =
    await Promise.all([
      getPlatformDashboardMetrics(session),
      canModerate
        ? db.course.findMany({
            where: { status: 'IN_REVIEW', deletedAt: null },
            include: { workspace: { select: { name: true } } },
            orderBy: { updatedAt: 'desc' },
            take: 15,
          })
        : Promise.resolve([]),
      canModerate
        ? db.workspaceApplication.findMany({
            where: { status: 'PENDING' },
            orderBy: { createdAt: 'desc' },
            take: 15,
          })
        : Promise.resolve([]),
      canFinance
        ? db.payout.findMany({
            where: { status: { in: ['REQUESTED', 'APPROVED'] } },
            include: { workspace: { select: { name: true } } },
            orderBy: { createdAt: 'desc' },
            take: 15,
          })
        : Promise.resolve([]),
      listSupportCases(session),
      isSuperAdmin || hasPlatformRole(session, ['SUPPORT_AGENT', 'COURSE_MODERATOR'])
        ? searchPlatformUsers(session, { limit: 15 })
        : Promise.resolve([]),
      listAuditLogs(session, { limit: 20 }),
    ]);

  const kpis = [
    { label: 'Total Users', value: String(metrics.totalUsers) },
    { label: 'Active Students', value: String(metrics.activeStudents) },
    { label: 'Instructors', value: String(metrics.instructors) },
    { label: 'Academies', value: String(metrics.academies) },
    { label: 'Published Courses', value: String(metrics.publishedCourses) },
    { label: 'Active Offerings', value: String(metrics.activeOfferings) },
    { label: 'Enrollments', value: String(metrics.enrollments) },
    { label: 'Gross Volume', value: formatMoney(metrics.grossTransactionVolumeMinor) },
    { label: 'Platform Revenue', value: formatMoney(metrics.platformRevenueMinor) },
    { label: 'Outstanding Payouts', value: formatMoney(metrics.outstandingPayoutsMinor) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Platform Administration &amp; Financial Operations
          </h1>
          <p className="text-sm text-[#64748B]">
            Qudraty LMS governance, verification, course moderation, payouts, support, and immutable
            audit trails.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {session.platformRoles.map((r) => (
            <Badge key={r} variant="brand">
              {r}
            </Badge>
          ))}
        </div>
      </div>

      {/* 10 Platform KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[#64748B]">{kpi.label}</p>
              <p className="mt-1 text-xl font-bold text-[#0F172A]">{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Course Moderation Queue */}
      {canModerate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Course Moderation Queue</CardTitle>
            <CardDescription>
              Review submitted courses ({pendingCourses.length} awaiting review).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingCourses.length === 0 ? (
              <p className="text-sm text-[#64748B]">No courses currently awaiting review.</p>
            ) : (
              pendingCourses.map((course) => (
                <div
                  key={course.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">{course.title}</p>
                    <p className="text-xs text-[#64748B]">Workspace: {course.workspace.name}</p>
                  </div>
                  <div className="flex gap-2">
                    <form action={moderateCourseAction}>
                      <input type="hidden" name="courseId" value={course.id} />
                      <input type="hidden" name="decision" value="APPROVED" />
                      <input type="hidden" name="feedback" value="Approved for publication." />
                      <Button type="submit" size="sm">
                        Approve
                      </Button>
                    </form>
                    <form action={moderateCourseAction}>
                      <input type="hidden" name="courseId" value={course.id} />
                      <input type="hidden" name="decision" value="CHANGES_REQUESTED" />
                      <input type="hidden" name="feedback" value="Please revise curriculum details." />
                      <Button type="submit" size="sm" variant="secondary">
                        Request Changes
                      </Button>
                    </form>
                    <form action={moderateCourseAction}>
                      <input type="hidden" name="courseId" value={course.id} />
                      <input type="hidden" name="decision" value="REJECTED" />
                      <input type="hidden" name="feedback" value="Does not meet quality standards." />
                      <Button type="submit" size="sm" variant="destructive">
                        Reject
                      </Button>
                    </form>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Instructor & Academy Verification */}
      {canModerate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Instructor &amp; Academy Verification Queue</CardTitle>
            <CardDescription>{pendingApps.length} pending verification applications.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingApps.length === 0 ? (
              <p className="text-sm text-[#64748B]">No pending verification applications.</p>
            ) : (
              pendingApps.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">{app.proposedName}</p>
                    <Badge variant="default">{app.type}</Badge>
                  </div>
                  <div className="flex gap-2">
                    <form action={reviewApplicationAction}>
                      <input type="hidden" name="applicationId" value={app.id} />
                      <input type="hidden" name="decision" value="APPROVED" />
                      <input type="hidden" name="feedback" value="Credentials verified." />
                      <Button type="submit" size="sm">
                        Verify &amp; Approve
                      </Button>
                    </form>
                    <form action={reviewApplicationAction}>
                      <input type="hidden" name="applicationId" value={app.id} />
                      <input type="hidden" name="decision" value="REJECTED" />
                      <input type="hidden" name="feedback" value="Incomplete documentation." />
                      <Button type="submit" size="sm" variant="destructive">
                        Reject
                      </Button>
                    </form>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Payout Operations */}
      {canFinance && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Financial Operations &amp; Payout Queue</CardTitle>
            <CardDescription>
              {pendingPayouts.length} payout requests awaiting approval or settlement.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingPayouts.length === 0 ? (
              <p className="text-sm text-[#64748B]">No pending payout requests.</p>
            ) : (
              pendingPayouts.map((payout) => (
                <div
                  key={payout.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {payout.workspace.name} — {formatMoney(payout.amountMinor)} {payout.currency}
                    </p>
                    <Badge variant="warning">{payout.status}</Badge>
                  </div>
                  <div className="flex gap-2">
                    {payout.status === 'REQUESTED' && (
                      <form action={reviewPayoutAction}>
                        <input type="hidden" name="payoutId" value={payout.id} />
                        <input type="hidden" name="decision" value="APPROVED" />
                        <input type="hidden" name="referenceNote" value="Approved for settlement." />
                        <Button type="submit" size="sm">
                          Approve
                        </Button>
                      </form>
                    )}
                    {payout.status === 'APPROVED' && (
                      <form action={reviewPayoutAction}>
                        <input type="hidden" name="payoutId" value={payout.id} />
                        <input type="hidden" name="decision" value="SETTLED" />
                        <input type="hidden" name="referenceNote" value="Bank transfer settled." />
                        <Button type="submit" size="sm">
                          Mark Settled
                        </Button>
                      </form>
                    )}
                    <form action={reviewPayoutAction}>
                      <input type="hidden" name="payoutId" value={payout.id} />
                      <input type="hidden" name="decision" value="REJECTED" />
                      <input type="hidden" name="referenceNote" value="Payout rejected." />
                      <Button type="submit" size="sm" variant="destructive">
                        Reject
                      </Button>
                    </form>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Support Cases */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Support Operations</CardTitle>
          <CardDescription>
            User complaints, payment disputes, and reported content ({supportCases.length} cases).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {supportCases.length === 0 ? (
            <p className="text-sm text-[#64748B]">No open support cases.</p>
          ) : (
            supportCases.slice(0, 10).map((sc) => (
              <div
                key={sc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] p-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="default">{sc.category}</Badge>
                    <Badge variant={sc.status === 'RESOLVED' ? 'success' : 'warning'}>
                      {sc.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#0F172A]">{sc.subject}</p>
                  <p className="text-xs text-[#64748B]">{sc.description}</p>
                </div>
                {sc.status !== 'RESOLVED' && sc.status !== 'CLOSED' && (
                  <form action={updateSupportCaseAction}>
                    <input type="hidden" name="caseId" value={sc.id} />
                    <input type="hidden" name="status" value="RESOLVED" />
                    <input type="hidden" name="adminNotes" value="Resolved by support operations." />
                    <Button type="submit" size="sm" variant="secondary">
                      Mark Resolved
                    </Button>
                  </form>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* User Administration */}
      {recentUsers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">User Administration</CardTitle>
            <CardDescription>Recent platform accounts ({recentUsers.length} shown).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2E8F0] p-2.5 text-sm"
              >
                <div>
                  <span className="font-semibold text-[#0F172A]">{u.fullName}</span>{' '}
                  <span className="text-xs text-[#64748B]">({u.email})</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>{u.status}</Badge>
                  {isSuperAdmin && u.id !== session.userId && (
                    <form action={toggleUserStatusAction}>
                      <input type="hidden" name="targetUserId" value={u.id} />
                      <input
                        type="hidden"
                        name="status"
                        value={u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'}
                      />
                      <input type="hidden" name="reason" value="Admin console action" />
                      <Button type="submit" size="sm" variant="ghost">
                        {u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Immutable Audit Trail */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Audit Trail</CardTitle>
          <CardDescription>Immutable administrative &amp; financial action logs.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {audits.length === 0 ? (
            <p className="text-sm text-[#64748B]">No audit entries recorded yet.</p>
          ) : (
            audits.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] py-2 text-xs last:border-b-0"
              >
                <div>
                  <Badge variant="default">{log.action}</Badge>{' '}
                  <span className="font-medium text-[#0F172A]">
                    {log.entityType}:{log.entityId}
                  </span>{' '}
                  <span className="text-[#64748B]">by {log.actor?.fullName ?? 'System'}</span>
                </div>
                <span className="text-[#94A3B8]">
                  {log.createdAt.toISOString().replace('T', ' ').slice(0, 16)} UTC
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
