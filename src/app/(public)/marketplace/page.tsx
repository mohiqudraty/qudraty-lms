import Link from 'next/link';
import { getPublicCategories, searchMarketplaceCourses } from '@/modules/catalog/marketplace-service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export const dynamic = 'force-dynamic';

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const flat: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' && v.trim() !== '') flat[k] = v.trim();
  }

  const [results, categories] = await Promise.all([
    searchMarketplaceCourses(flat),
    getPublicCategories(),
  ]);

  const makePageUrl = (nextPage: number) => {
    const qs = new URLSearchParams({ ...flat, page: String(nextPage) });
    return `/marketplace?${qs.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Course Marketplace</h1>
        <p className="text-sm text-[#475569]">
          Showing {results.items.length} of {results.meta.total} published courses.
        </p>
      </div>

      {/* Responsive Search & Filter Form */}
      <Card>
        <CardContent className="p-5">
          <form action="/marketplace" method="GET" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input name="q" defaultValue={flat.q ?? ''} placeholder="Keyword search..." />
            <select
              name="category"
              defaultValue={flat.category ?? ''}
              className="h-10 rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              name="deliveryMode"
              defaultValue={flat.deliveryMode ?? ''}
              className="h-10 rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
            >
              <option value="">All Delivery Modes</option>
              <option value="SELF_PACED">Self-Paced</option>
              <option value="COHORT">Cohort</option>
              <option value="GROUP_LIVE">Group Live</option>
              <option value="ONE_TO_ONE">Private 1-on-1</option>
              <option value="HYBRID">Hybrid</option>
            </select>
            <select
              name="level"
              defaultValue={flat.level ?? ''}
              className="h-10 rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
            >
              <option value="">All Difficulty Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            <Input
              name="minPriceMinor"
              type="number"
              min={0}
              defaultValue={flat.minPriceMinor ?? ''}
              placeholder="Min price (cents)"
            />
            <Input
              name="maxPriceMinor"
              type="number"
              min={0}
              defaultValue={flat.maxPriceMinor ?? ''}
              placeholder="Max price (cents)"
            />
            <select
              name="sort"
              defaultValue={flat.sort ?? 'newest'}
              className="h-10 rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
            >
              <option value="newest">Sort: Newest</option>
              <option value="rating_desc">Sort: Highest Rated</option>
              <option value="price_asc">Sort: Price Low → High</option>
              <option value="price_desc">Sort: Price High → Low</option>
            </select>
            <div className="flex items-center gap-2">
              <Button type="submit" className="flex-1">
                Apply Filters
              </Button>
              <Button variant="secondary" asChild>
                <Link href="/marketplace">Reset</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Results or Empty State */}
      {results.items.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <h2 className="text-base font-bold text-[#0F172A]">No matching courses found</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Try adjusting your search keywords, price range, or delivery mode filters.
            </p>
            <Button size="sm" variant="secondary" className="mt-4" asChild>
              <Link href="/marketplace">Clear All Filters</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {results.items.map((course) => (
            <Card key={course.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge>{course.category.name}</Badge>
                  <Badge variant={course.hasOpenSeats ? 'success' : 'default'}>
                    {course.hasOpenSeats ? 'Open Seats' : `${course.offeringCount} Offerings`}
                  </Badge>
                </div>
                <CardTitle className="mt-2">{course.title}</CardTitle>
                <CardDescription>
                  {course.workspace.name} · {course.level} ·{' '}
                  {course.reviewCount > 0 ? `★ ${course.avgRating.toFixed(1)}` : 'No reviews yet'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-1">
                  {course.deliveryModes.map((m) => (
                    <Badge key={m} variant="brand">
                      {m}
                    </Badge>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                  <span className="font-mono text-sm font-bold">
                    {course.minPriceMinor !== null
                      ? `From $${(course.minPriceMinor / 100).toFixed(2)}`
                      : 'Coming Soon'}
                  </span>
                  <Button size="sm" asChild>
                    <Link href={`/catalog/${course.slug}`}>Compare Offerings →</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {results.meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-xs">
          <span>
            Page {results.meta.page} of {results.meta.totalPages}
          </span>
          <div className="flex gap-2">
            {results.meta.page > 1 && (
              <Button size="sm" variant="secondary" asChild>
                <Link href={makePageUrl(results.meta.page - 1)}>← Previous</Link>
              </Button>
            )}
            {results.meta.hasNextPage && (
              <Button size="sm" variant="secondary" asChild>
                <Link href={makePageUrl(results.meta.page + 1)}>Next →</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
