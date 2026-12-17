import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicAcademyProfile } from '@/modules/catalog/marketplace-service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function PublicAcademyProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const academy = await getPublicAcademyProfile(slug);
  if (!academy) notFound();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Badge variant="brand">Training Academy</Badge>
            {academy.isVerified && <Badge variant="success">Verified Academy</Badge>}
          </div>
          <CardTitle className="mt-2 text-2xl">{academy.name}</CardTitle>
          <CardDescription>
            {academy.description ?? 'Multi-instructor training academy on Qudraty LMS.'}
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Academy Faculty ({academy.memberships.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {academy.memberships.map((m) => (
              <div key={m.user.id} className="rounded border border-[#E2E8F0] p-2.5">
                <p className="font-semibold text-[#0F172A]">{m.user.fullName}</p>
                <p className="text-[#64748B]">{m.user.instructorProfile?.headline ?? m.role}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-lg font-bold">Published Courses ({academy.courses.length})</h2>
          {academy.courses.map((c) => (
            <Card key={c.id}>
              <CardHeader>
                <CardTitle>{c.title}</CardTitle>
                <CardDescription>
                  {c.subtitle ?? c.level} · {c.offerings.length} public offering(s)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button size="sm" variant="secondary" asChild>
                  <Link href={`/catalog/${c.slug}`}>View Offerings →</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
