import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { getClassroomState } from '@/modules/learning/service';
import { CourseLearningPlayer } from '@/components/learning/CourseLearningPlayer';

export const dynamic = 'force-dynamic';

export default async function StudentLearningPage({
  params,
  searchParams,
}: {
  params: Promise<{ enrollmentId: string }>;
  searchParams: Promise<{ lessonId?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const { enrollmentId } = await params;
  const { lessonId } = await searchParams;

  const state = await getClassroomState(session, enrollmentId, lessonId);

  return (
    <CourseLearningPlayer
      enrollment={state.enrollment}
      sections={state.sections.map((s) => ({
        id: s.id,
        title: s.title,
        unlocked: s.unlocked,
        unlocksAtIso: s.unlocksAt ? s.unlocksAt.toISOString() : null,
        lessons: s.lessons,
      }))}
      resources={state.resources}
      activeLesson={state.activeLesson}
      signedPlayback={state.signedPlayback}
      prevLessonId={state.prevLessonId}
      nextLessonId={state.nextLessonId}
    />
  );
}
