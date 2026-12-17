import Link from 'next/link';
import { getPublicCategories } from '@/modules/catalog/marketplace-service';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function CategoriesPage() {
  const categories = await getPublicCategories();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Course Categories</h1>
        <p className="text-sm text-[#475569]">
          Explore subjects across Language, Engineering, and Business tracks.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <Card key={cat.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>
                  <Link href={`/marketplace?category=${cat.slug}`} className="hover:underline">
                    {cat.name}
                  </Link>
                </CardTitle>
                <Badge>{cat._count.courses} courses</Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {cat.children.map((sub) => (
                <Link
                  key={sub.id}
                  href={`/marketplace?category=${cat.slug}&subcategory=${sub.slug}`}
                  className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  {sub.name} ({sub._count.subcatCourses})
                </Link>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
