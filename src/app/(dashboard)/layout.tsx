import Link from 'next/link';
import { getCurrentSession } from '@/lib/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LogoutButton } from '@/components/dashboard/LogoutButton';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  let session = null;
  try {
    session = await getCurrentSession();
  } catch {
    session = null;
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="flex flex-col justify-between border-b border-[#E2E8F0] bg-white p-4 lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div>
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1E3A5F] text-xs font-bold text-white">
              Q
            </span>
            <span className="text-sm font-bold text-[#1E3A5F]">Qudraty LMS</span>
          </Link>

          {session && (
            <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="truncate text-xs font-bold text-[#0F172A]">{session.fullName}</p>
              <p className="truncate text-[11px] text-[#64748B]">{session.email}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {session.platformRoles.map((role) => (
                  <Badge key={role} variant="default">
                    {role}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <nav className="mt-5 flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/student">Student Portal</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/student/classes">Live Classes</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/student/assessments">Assessments &amp; Certs</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/notifications">Notifications</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/messages">Messages</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/instructor">Instructor Dashboard</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/academy">Academy Management</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/courses/new">Course Builder</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/instructor/scheduling">Scheduling &amp; 1-on-1</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/workspace">Workspaces</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/settings">Profile &amp; Settings</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/admin">Platform Admin</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/analytics">Analytics &amp; Reports</Link>
            </Button>
            <Button variant="ghost" size="sm" className="justify-start" asChild>
              <Link href="/">← Public Site</Link>
            </Button>
          </nav>
        </div>

        <div className="mt-4 border-t border-[#E2E8F0] pt-3">
          {session ? (
            <LogoutButton />
          ) : (
            <Button size="sm" className="w-full" asChild>
              <Link href="/login">Sign In</Link>
            </Button>
          )}
        </div>
      </aside>
      <main className="flex-1 p-6 lg:p-8">{children}</main>
    </div>
  );
}
