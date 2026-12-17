import { notFound, redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { getCourseForBuilder } from '@/modules/catalog/service';
import { CourseBuilderWorkspace } from '@/components/catalog/CourseBuilderWorkspace';

export const dynamic = 'force-dynamic';

export default async function CourseBuilderPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const { courseId } = await params;
  const course = await getCourseForBuilder(session, courseId);
  if (!course) notFound();

  return <CourseBuilderWorkspace course={course} />;
}
