import Link from 'next/link';
import { getPublicCategories, searchMarketplaceCourses } from '@/modules/catalog/marketplace-service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [featured, categories] = await Promise.all([
    searchMarketplaceCourses({ sort: 'rating_desc', page: 1, pageSize: 6 }),
    getPublicCategories(),
  ]);

  return (
    <div className="space-y-12">
      {/* Hero with Live Search */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 shadow-xs">
        <Badge variant="brand">Qudraty LMS · Multi-Instructor Marketplace</Badge>
        <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
          Learn Live, Self-Paced, or 1-on-1 — From Independent Instructors &amp; Verified Academies.
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[#475569]">
          Compare Self-Paced tracks, 8-person Small Groups, 50-person Live Batches, Cohorts, Private
          1-on-1 coaching, and Hybrid programs — all with transparent seat counts and schedules.
        </p>

        <form action="/marketplace" method="GET" className="mt-6 flex max-w-xl gap-2">
          <Input name="q" placeholder="Search courses, skills, or academies..." />
          <Button type="submit">Search</Button>
        </form>

        <div className="mt-5 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/marketplace?category=${cat.slug}`}
              className="rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              {cat.name} ({cat._count.courses})
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Published Courses */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Published Courses</h2>
            <p className="text-sm text-[#64748B]">
              Only approved and published courses with verified curricula appear here.
            </p>
          </div>
          <Button variant="secondary" size="sm" asChild>
            <Link href="/marketplace">Browse All Courses →</Link>
          </Button>
        </div>

        {featured.items.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-sm font-medium text-[#475569]">
                No published courses in the marketplace yet.
              </p>
              <Button size="sm" className="mt-3" asChild>
                <Link href="/courses/new">Create &amp; Publish First Course</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {featured.items.map((course) => (
              <Card key={course.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <Badge>{course.category.name}</Badge>
                    <span className="font-mono text-xs text-[#64748B]">
                      {course.reviewCount > 0 ? `★ ${course.avgRating.toFixed(1)} (${course.reviewCount})` : 'New'}
                    </span>
                  </div>
                  <CardTitle className="mt-2">{course.title}</CardTitle>
                  <CardDescription>{course.subtitle ?? course.workspace.name}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-1">
                    {course.deliveryModes.map((mode) => (
                      <Badge key={mode} variant="brand">
                        {mode}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs">
                    <span className="font-mono font-bold text-[#0F172A]">
                      {course.minPriceMinor !== null
                        ? `From $${(course.minPriceMinor / 100).toFixed(2)}`
                        : 'Offerings Coming Soon'}
                    </span>
                    <Button size="sm" variant="secondary" asChild>
                      <Link href={`/catalog/${course.slug}`}>View Course →</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
