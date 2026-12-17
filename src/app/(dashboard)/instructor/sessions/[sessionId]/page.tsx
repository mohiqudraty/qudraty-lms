import { notFound, redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { requireWorkspacePermission } from '@/lib/authz';
import { db } from '@/lib/db';
import { LiveAttendancePanel } from '@/components/learning/LiveAttendancePanel';

export const dynamic = 'force-dynamic';

export default async function InstructorLiveSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const { sessionId } = await params;
  const liveSession = await db.session.findUnique({
    where: { id: sessionId },
    include: {
      offering: {
        include: {
          enrollments: {
            where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
            include: { student: { select: { fullName: true, email: true } } },
          },
        },
      },
      attendances: true,
    },
  });

  if (!liveSession) notFound();
  requireWorkspacePermission(session, liveSession.offering.workspaceId, 'roster:manage');

  const attMap = new Map(liveSession.attendances.map((a) => [a.enrollmentId, a.status]));

  return (
    <LiveAttendancePanel
      sessionId={liveSession.id}
      title={liveSession.title}
      status={liveSession.status}
      meetingJoinUrl={liveSession.meetingJoinUrl}
      recordingUrl={liveSession.recordingUrl}
      roster={liveSession.offering.enrollments.map((e) => ({
        enrollmentId: e.id,
        studentName: e.student.fullName,
        studentEmail: e.student.email,
        existingStatus: attMap.get(e.id) ?? null,
      }))}
    />
  );
}
