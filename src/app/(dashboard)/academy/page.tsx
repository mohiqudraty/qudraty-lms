import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { getWorkspaceDashboardData } from '@/modules/catalog/service';
import { getWorkspaceDetailsForMember } from '@/modules/workspace/service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function AcademyManagementPage() {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const academyMembership =
    session.memberships.find(
      (m) => m.workspaceId === session.activeWorkspaceId && m.workspaceType === 'ACADEMY'
    ) ?? session.memberships.find((m) => m.workspaceType === 'ACADEMY');

  if (!academyMembership) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-[#0F172A]">Academy Management</h1>
        <Card>
          <CardHeader>
            <CardTitle>No Academy Workspace Found</CardTitle>
            <CardDescription>
              Create an Academy Workspace or accept an Academy invitation to manage instructors,
              staff permissions, and academy courses.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/workspace">Create or Join Academy →</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [details, dash] = await Promise.all([
    getWorkspaceDetailsForMember(session, academyMembership.workspaceId),
    getWorkspaceDashboardData(session, academyMembership.workspaceId),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="brand">ACADEMY</Badge>
            <Badge variant="success">{academyMembership.role}</Badge>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">{details.name}</h1>
          <p className="text-sm text-[#475569]">
            {details.description ?? 'Manage academy profile, instructors, staff permissions, and courses.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" asChild>
            <Link href="/workspace">Team, Invites &amp; Profile</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/courses/new">+ New Academy Course</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Academy Team & Staff */}
        <Card>
          <CardHeader>
            <CardTitle>Instructors &amp; Staff ({details.memberships.length})</CardTitle>
            <CardDescription>Active workspace members and their scoped roles.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {details.memberships.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">{m.user.fullName}</p>
                  <p className="text-[#64748B]">{m.user.email}</p>
                  {m.permissions.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {m.permissions.map((p) => (
                        <Badge key={p.id}>{p.permission}</Badge>
                      ))}
                    </div>
                  )}
                </div>
                <Badge variant={m.role === 'ACADEMY_OWNER' ? 'brand' : 'default'}>{m.role}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Academy Courses */}
        <Card>
          <CardHeader>
            <CardTitle>Academy Courses ({dash.courses.length})</CardTitle>
            <CardDescription>Shared catalog owned by {details.name}.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {dash.courses.length === 0 ? (
              <p className="text-xs text-[#64748B]">No academy courses created yet.</p>
            ) : (
              dash.courses.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-[#E2E8F0] p-3 text-xs"
                >
                  <div>
                    <Badge>{c.status}</Badge>
                    <p className="mt-1 text-sm font-semibold text-[#0F172A]">{c.title}</p>
                  </div>
                  <Button variant="secondary" size="sm" asChild>
                    <Link href={`/courses/${c.id}`}>Manage</Link>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Academy Activities (Audit Log) */}
      <Card>
        <CardHeader>
          <CardTitle>Academy Activity Log</CardTitle>
          <CardDescription>Immutable audit trail of workspace changes, invites, and course updates.</CardDescription>
        </CardHeader>
        <CardContent>
          {dash.activities.length === 0 ? (
            <p className="text-xs text-[#64748B]">No activity recorded yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {dash.activities.map((act) => (
                <li
                  key={act.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E2E8F0] px-3 py-2"
                >
                  <span>
                    <strong className="font-mono">{act.action}</strong> by{' '}
                    {act.actor?.fullName ?? 'System'}
                  </span>
                  <span className="font-mono text-[#64748B]">
                    {act.createdAt.toISOString().slice(0, 16).replace('T', ' ')} UTC
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
