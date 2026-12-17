import { notFound } from 'next/navigation';
import { formatUtcInTimezone } from '@/lib/scheduling-time';
import { getPublicCourseWithOfferings } from '@/modules/scheduling/service';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StudentOfferingCompare } from '@/components/scheduling/StudentOfferingCompare';

export const dynamic = 'force-dynamic';

export default async function PublicCourseDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicCourseWithOfferings(slug);
  if (!result) notFound();

  const { course, openSlots } = result;

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div>
          <Badge variant="brand">{course.category.name}</Badge>
          <h1 className="mt-2 text-3xl font-bold text-[#0F172A]">{course.title}</h1>
          {course.subtitle && <p className="mt-2 text-base text-[#475569]">{course.subtitle}</p>}
          <p className="mt-2 text-xs text-[#64748B]">
            Offered by <strong>{course.workspace.name}</strong> · Level: {course.level}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Course Curriculum ({course.sections.length} Sections)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {course.sections.map((sec) => (
              <div key={sec.id} className="rounded-lg border border-[#E2E8F0] p-3.5">
                <p className="text-sm font-semibold">{sec.title}</p>
                <ul className="mt-2 space-y-1 text-xs text-[#475569]">
                  {sec.lessons.map((les) => (
                    <li key={les.id} className="flex items-center justify-between">
                      <span>
                        [{les.type}] {les.title}
                      </span>
                      {les.isFreePreview && <Badge variant="success">Preview</Badge>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div>
        <StudentOfferingCompare
          offerings={course.offerings.map((o) => ({
            id: o.id,
            label: o.label,
            deliveryMode: o.deliveryMode,
            instructorName: o.instructor.fullName,
            priceMinor: o.priceMinor,
            currency: o.currency,
            maxCapacity: o.maxCapacity,
            enrolledCount: o._count.enrollments,
            waitlistEnabled: o.waitlistEnabled,
            waitlistCount: o._count.waitlists,
            status: o.status,
            timezone: o.timezone,
            nextSessionsFormatted: o.sessions.map((s) => formatUtcInTimezone(s.startsAt, o.timezone)),
          }))}
          openSlots={openSlots.map((s) => ({
            id: s.id,
            formatted: formatUtcInTimezone(s.startsAt, 'UTC'),
          }))}
        />
      </div>
    </div>
  );
}
