import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatUtcInTimezone } from '@/lib/scheduling-time';
import { getPublicCourseDetailsBySlug } from '@/modules/catalog/marketplace-service';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StudentOfferingCompare } from '@/components/scheduling/StudentOfferingCompare';

export const dynamic = 'force-dynamic';

export default async function PublicCourseDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicCourseDetailsBySlug(slug);
  if (!result) notFound();

  const { course, openSlots } = result;

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{course.category.name}</Badge>
            {course.subcategory && <Badge>{course.subcategory.name}</Badge>}
            <span className="font-mono text-xs text-[#64748B]">
              {course.reviewCount > 0
                ? `★ ${course.avgRating.toFixed(1)} (${course.reviewCount} reviews)`
                : 'No reviews yet'}
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-bold text-[#0F172A]">{course.title}</h1>
          {course.subtitle && <p className="mt-2 text-base text-[#475569]">{course.subtitle}</p>}
          <p className="mt-2 text-xs text-[#64748B]">
            Offered by{' '}
            {course.workspace.type === 'ACADEMY' ? (
              <Link
                href={`/academies/${course.workspace.slug}`}
                className="font-semibold text-[#2563EB] hover:underline"
              >
                {course.workspace.name}
              </Link>
            ) : (
              <strong>{course.workspace.name}</strong>
            )}{' '}
            · Level: {course.level} · Language: {course.language.toUpperCase()}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>About This Course</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-[#475569]">
            <p>{course.description}</p>
            {course.learningObjectives.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase text-[#0F172A]">
                  Learning Objectives
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                  {course.learningObjectives.map((obj) => (
                    <li key={obj}>{obj}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Course Curriculum ({course.sections.length} Sections)</CardTitle>
            <CardDescription>
              Private lesson media is protected until enrollment; free preview lessons are marked.
            </CardDescription>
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
                      {les.isFreePreview ? (
                        <Badge variant="success">Free Preview</Badge>
                      ) : (
                        <span className="text-[11px] text-[#64748B]">Enrolled Only</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Public Reviews */}
        <Card>
          <CardHeader>
            <CardTitle>Student Reviews ({course.reviewCount})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {course.reviews.length === 0 ? (
              <p className="text-xs text-[#64748B]">No public reviews yet.</p>
            ) : (
              course.reviews.map((rev) => (
                <div key={rev.id} className="rounded-lg border border-[#E2E8F0] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <strong>{rev.student.fullName}</strong>
                    <span className="font-mono font-semibold">★ {rev.rating}/5</span>
                  </div>
                  {rev.comment && <p className="mt-1 text-[#475569]">{rev.comment}</p>}
                </div>
              ))
            )}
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
