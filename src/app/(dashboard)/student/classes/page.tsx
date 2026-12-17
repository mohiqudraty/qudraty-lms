import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { getStudentLiveSessions } from '@/modules/learning/live-service';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function StudentLiveClassesPage() {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const data = await getStudentLiveSessions(session);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Live Classes &amp; Attendance</h1>
        <p className="text-sm text-[#475569]">
          Access authorized meeting links for upcoming sessions and review past class attendance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upcoming Live Sessions ({data.upcoming.length})</CardTitle>
          <CardDescription>Meeting links are authorized strictly for active enrollments.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.upcoming.length === 0 ? (
            <p className="text-xs text-[#64748B]">No upcoming live classes.</p>
          ) : (
            data.upcoming.map((s) => (
              <div
                key={s.sessionId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] p-3.5 text-xs"
              >
                <div>
                  <Badge variant="brand">{s.status}</Badge>
                  <p className="mt-1 text-sm font-semibold text-[#0F172A]">{s.title}</p>
                  <p className="text-[#64748B]">
                    {s.courseTitle} · {s.startsAt.toISOString().slice(0, 16).replace('T', ' ')} UTC
                  </p>
                </div>
                {s.meetingJoinUrl ? (
                  <a
                    href={`/api/live/sessions/${s.sessionId}/join`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-[#1E3A5F] px-3 py-1.5 font-semibold text-white hover:bg-[#162C49]"
                  >
                    Access Meeting Link →
                  </a>
                ) : (
                  <Badge>Link Pending</Badge>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Past Classes &amp; Attendance ({data.past.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.past.length === 0 ? (
            <p className="text-xs text-[#64748B]">No past sessions recorded yet.</p>
          ) : (
            data.past.map((s) => (
              <div
                key={s.sessionId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] p-3.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">{s.title}</p>
                  <p className="text-[#64748B]">
                    {s.courseTitle} · {s.startsAt.toISOString().slice(0, 10)} · Session: {s.status}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={s.attendanceStatus === 'PRESENT' ? 'success' : 'default'}>
                    Attendance: {s.attendanceStatus ?? 'Unmarked'}
                  </Badge>
                  {s.recordingUrl && (
                    <a
                      href={s.recordingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#2563EB] hover:underline"
                    >
                      Watch Recording
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
