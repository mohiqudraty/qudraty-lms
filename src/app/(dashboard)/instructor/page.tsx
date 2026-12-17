import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { getWorkspaceDashboardData } from '@/modules/catalog/service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function InstructorDashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const activeWorkspace = session.memberships.find(
    (m) => m.workspaceId === session.activeWorkspaceId
  );

  if (!activeWorkspace) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-[#0F172A]">Instructor Dashboard</h1>
        <Card>
          <CardHeader>
            <CardTitle>No Active Workspace Found</CardTitle>
            <CardDescription>
              Create an Individual Instructor Workspace or join an Academy first to build courses.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/workspace">Set Up Workspace →</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const data = await getWorkspaceDashboardData(session, activeWorkspace.workspaceId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="brand">{activeWorkspace.workspaceName}</Badge>
            <Badge variant="default">{activeWorkspace.role}</Badge>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Instructor Dashboard</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" asChild>
            <Link href="/settings">Settings</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/courses/new">+ Create Course</Link>
          </Button>
        </div>
      </div>

      {/* Overview KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>My Courses</CardDescription>
            <CardTitle className="font-mono text-2xl">{data.courses.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[#64748B]">
            {data.draftCourses.length} Draft · {data.publishedCourses.length} Published
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>My Offerings</CardDescription>
            <CardTitle className="font-mono text-2xl">{data.offeringCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[#64748B]">
            Offering builder launches in Phase 10
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>My Students</CardDescription>
            <CardTitle className="font-mono text-2xl">{data.studentCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[#64748B]">Active &amp; completed enrollments</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Revenue Overview</CardDescription>
            <CardTitle className="font-mono text-2xl">
              ${(data.netLedgerMinor / 100).toFixed(2)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[#64748B]">Net workspace ledger balance</CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Course Lists (All / Draft / Published) */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Workspace Courses</CardTitle>
            <CardDescription>
              Drafts ({data.draftCourses.length}) and Published ({data.publishedCourses.length})
              courses in {activeWorkspace.workspaceName}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.courses.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#CBD5E1] p-6 text-center">
                <p className="text-sm font-medium text-[#475569]">No courses created yet.</p>
                <Button size="sm" className="mt-3" asChild>
                  <Link href="/courses/new">Create Your First Course</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.courses.map((course) => (
                  <div
                    key={course.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            course.status === 'PUBLISHED'
                              ? 'success'
                              : course.status === 'IN_REVIEW'
                                ? 'warning'
                                : 'default'
                          }
                        >
                          {course.status}
                        </Badge>
                        <span className="text-xs text-[#64748B]">{course.category.name}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#0F172A]">{course.title}</p>
                      <p className="text-xs text-[#64748B]">
                        {course._count.sections} sections · {course.level}
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" asChild>
                      <Link href={`/courses/${course.id}`}>Open Builder →</Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card>
          <CardHeader>
            <CardTitle>Notifications</CardTitle>
            <CardDescription>Recent platform &amp; moderation updates.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.notifications.length === 0 ? (
              <p className="text-xs text-[#64748B]">No notifications yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {data.notifications.map((n) => (
                  <li key={n.id} className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                    <p className="font-semibold text-[#0F172A]">{n.title}</p>
                    <p className="mt-0.5 text-[#475569]">{n.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
