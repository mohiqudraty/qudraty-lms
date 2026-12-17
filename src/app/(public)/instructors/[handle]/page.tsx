import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicInstructorProfile } from '@/modules/catalog/marketplace-service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function PublicInstructorProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const instructor = await getPublicInstructorProfile(handle);
  if (!instructor) notFound();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Badge variant="brand">Instructor</Badge>
            {instructor.instructorProfile?.isVerified && <Badge variant="success">Verified</Badge>}
          </div>
          <CardTitle className="mt-2 text-2xl">{instructor.fullName}</CardTitle>
          <CardDescription>
            {instructor.instructorProfile?.headline ?? 'Qudraty LMS Educator'}
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-[#475569]">
          {instructor.instructorProfile?.bio ?? instructor.bio ?? 'Verified Qudraty LMS instructor.'}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-lg font-bold">Active Published Offerings ({instructor.taughtOfferings.length})</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {instructor.taughtOfferings.map((o) => (
            <Card key={o.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Badge variant="brand">{o.deliveryMode}</Badge>
                  <span className="font-mono text-sm font-bold">
                    ${(o.priceMinor / 100).toFixed(2)} {o.currency}
                  </span>
                </div>
                <CardTitle className="mt-1">{o.course.title}</CardTitle>
                <CardDescription>{o.label}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button size="sm" variant="secondary" asChild>
                  <Link href={`/catalog/${o.course.slug}`}>View Course &amp; Schedule →</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
