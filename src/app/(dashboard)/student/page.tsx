import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { getStudentDashboardData } from '@/modules/learning/service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function StudentDashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const data = await getStudentDashboardData(session);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Student Dashboard</h1>
          <p className="text-sm text-[#475569]">
            Welcome back, {session.fullName}. Resume your courses, live classes, and assignments.
          </p>
        </div>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/marketplace">Browse Marketplace →</Link>
        </Button>
      </div>

      {/* KPI Overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Enrolled Courses</CardDescription>
            <CardTitle className="font-mono text-2xl">{data.activeEnrollments.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Active Cohorts / Live</CardDescription>
            <CardTitle className="font-mono text-2xl">{data.activeCohorts.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Pending Assignments</CardDescription>
            <CardTitle className="font-mono text-2xl">{data.pendingAssignments.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Certificates Earned</CardDescription>
            <CardTitle className="font-mono text-2xl">{data.certificates.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Enrolled Courses & Progress */}
        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-lg font-bold text-[#0F172A]">My Enrolled Courses</h2>
          {data.enrollments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-sm text-[#475569]">You are not enrolled in any courses yet.</p>
                <Button size="sm" className="mt-3" asChild>
                  <Link href="/marketplace">Explore Courses</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.enrollments.map((enr) => {
                const canLearn = enr.status === 'ACTIVE' || enr.status === 'COMPLETED';
                return (
                  <Card key={enr.id}>
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="brand">{enr.offering.deliveryMode}</Badge>
                        <Badge
                          variant={
                            canLearn
                              ? 'success'
                              : enr.status === 'PENDING_PAYMENT'
                                ? 'warning'
                                : 'danger'
                          }
                        >
                          {enr.status}
                        </Badge>
                      </div>
                      <CardTitle className="mt-1">{enr.courseTitleSnapshot}</CardTitle>
                      <CardDescription>{enr.offeringLabelSnapshot}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs">
                          <span className="text-[#475569]">Progress</span>
                          <span className="font-mono font-semibold">{enr.progressPercent}%</span>
                        </div>
                        <div className="mt-1 h-2 w-full rounded-full bg-[#E2E8F0]">
                          <div
                            className="h-2 rounded-full bg-[#047857]"
                            style={{ width: `${enr.progressPercent}%` }}
                          />
                        </div>
                      </div>
                      {canLearn && (
                        <Button size="sm" className="w-full" asChild>
                          <Link href={`/student/learn/${enr.id}`}>Resume Learning →</Link>
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Rail: Upcoming Classes, Notifications, Certificates */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Upcoming Live Classes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {data.upcomingClasses.length === 0 ? (
                <p className="text-[#64748B]">No upcoming live sessions scheduled.</p>
              ) : (
                data.upcomingClasses.map((cls) => (
                  <div key={cls.sessionId} className="rounded border border-[#E2E8F0] p-2.5">
                    <p className="font-semibold text-[#0F172A]">{cls.title}</p>
                    <p className="text-[#64748B]">{cls.courseTitle}</p>
                    <p className="mt-1 font-mono text-[11px]">
                      {cls.startsAt.toISOString().slice(0, 16).replace('T', ' ')} UTC
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notifications ({data.notifications.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {data.notifications.length === 0 ? (
                <p className="text-[#64748B]">No notifications yet.</p>
              ) : (
                data.notifications.map((n) => (
                  <div key={n.id} className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                    <p className="font-semibold text-[#0F172A]">{n.title}</p>
                    <p className="mt-0.5 text-[#475569]">{n.body}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Certificates ({data.certificates.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {data.certificates.length === 0 ? (
                <p className="text-[#64748B]">Complete enrolled courses to earn verified certificates.</p>
              ) : (
                data.certificates.map((cert) => (
                  <div key={cert.id} className="rounded border border-[#E2E8F0] p-2.5">
                    <p className="font-semibold text-[#0F172A]">{cert.courseTitleSnapshot}</p>
                    <p className="font-mono text-[11px] text-[#047857]">
                      Code: {cert.verificationCode}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
