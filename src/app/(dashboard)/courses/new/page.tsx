import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { ensureDefaultCategories } from '@/modules/catalog/service';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CourseCreateForm } from '@/components/catalog/CourseCreateForm';

export const dynamic = 'force-dynamic';

export default async function NewCoursePage() {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const activeWorkspace = session.memberships.find(
    (m) => m.workspaceId === session.activeWorkspaceId
  );

  if (!activeWorkspace) {
    return (
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>Workspace Required</CardTitle>
          <CardDescription>Create or select a workspace before creating a course.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/workspace">Go to Workspaces</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const categories = await ensureDefaultCategories();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#0F172A]">Course Builder</h1>
      <CourseCreateForm
        workspaceId={activeWorkspace.workspaceId}
        workspaceName={activeWorkspace.workspaceName}
        categories={categories.map((c) => ({ id: c.id, name: c.name, parentId: c.parentId }))}
      />
    </div>
  );
}
