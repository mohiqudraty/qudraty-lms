import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function StudentDashboardPage() {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const enrollments = await db.enrollment.findMany({
    where: { studentId: session.userId },
    include: {
      offering: {
        include: { course: { select: { slug: true, title: true } } },
      },
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Student Portal</h1>
          <p className="text-sm text-[#475569]">
            Your enrollments, seat reservations, and payment transaction history.
          </p>
        </div>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/marketplace">Browse Marketplace →</Link>
        </Button>
      </div>

      {enrollments.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No Enrollments Yet</CardTitle>
            <CardDescription>
              Explore Self-Paced, Cohort, Group Live, 1-on-1, and Hybrid offerings in the
              marketplace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button size="sm" asChild>
              <Link href="/marketplace">Explore Courses</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {enrollments.map((enr) => {
            const latestPayment = enr.payments[0];
            return (
              <Card key={enr.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="brand">{enr.offering.deliveryMode}</Badge>
                    <Badge
                      variant={
                        enr.status === 'ACTIVE' || enr.status === 'COMPLETED'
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
                <CardContent className="space-y-2 text-xs text-[#475569]">
                  {latestPayment && (
                    <p className="font-mono">
                      Payment: ${(latestPayment.grossAmountMinor / 100).toFixed(2)}{' '}
                      {latestPayment.currency} ({latestPayment.status})
                    </p>
                  )}
                  <p>Progress: {enr.progressPercent}%</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
