import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 shadow-xs">
        <Badge variant="brand">Qudraty LMS · Foundation Active</Badge>
        <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
          Multi-Instructor Learning Management System &amp; Course Marketplace
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[#475569]">
          Author reusable curricula once and launch simultaneous Self-Paced, Cohort, Configurable Group
          Live, Private 1-on-1, and Hybrid offerings across Individual Instructor and Academy
          Workspaces.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/student">Open Student Portal</Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/workspace">Instructor &amp; Academy Workspace</Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/admin">Platform Admin</Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Course vs. Offering Model</CardTitle>
            <CardDescription>
              Strict separation of curriculum (`Course`) from commercial launches (`CourseOffering`)
              and UTC `Session` schedules.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-[#64748B]">
            Configurable capacities (e.g., 8-seat, 50-seat, 1-on-1, unlimited) enforced atomically in
            PostgreSQL.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dual Workspace Tenancy</CardTitle>
            <CardDescription>
              Unified `Workspace` architecture supporting both solo Instructors and multi-instructor
              Academies with granular Staff permissions.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-[#64748B]">
            Tenant isolation and resource-ownership policies implemented in Phase 08.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Production Foundation Ready</CardTitle>
            <CardDescription>
              Next.js App Router, strict TypeScript, PostgreSQL (Neon), Prisma ORM, Tailwind CSS,
              shadcn/ui, Zod, Vitest, and Playwright.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-[#64748B]">
            Verify live database status at <code className="font-mono">/api/health</code>.
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
