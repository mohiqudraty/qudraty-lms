import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { getCourseOfferingsForInstructor } from '@/modules/scheduling/service';
import { OfferingManagerWorkspace } from '@/components/scheduling/OfferingManagerWorkspace';

export const dynamic = 'force-dynamic';

export default async function CourseOfferingsPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const { courseId } = await params;
  const { course, offerings } = await getCourseOfferingsForInstructor(session, courseId);

  return (
    <OfferingManagerWorkspace
      courseId={course.id}
      courseTitle={course.title}
      courseStatus={course.status}
      offerings={offerings.map((o) => ({
        id: o.id,
        label: o.label,
        deliveryMode: o.deliveryMode,
        priceMinor: o.priceMinor,
        currency: o.currency,
        maxCapacity: o.maxCapacity,
        status: o.status,
        timezone: o.timezone,
        waitlistEnabled: o.waitlistEnabled,
        enrolledCount: o.enrollments.length,
        waitlistCount: o._count.waitlists,
        sessions: o.sessions.map((s) => ({
          id: s.id,
          title: s.title,
          startsAtIso: s.startsAt.toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
          status: s.status,
        })),
        students: o.enrollments.map((e) => ({
          id: e.id,
          fullName: e.student.fullName,
          email: e.student.email,
          status: e.status,
        })),
      }))}
    />
  );
}
