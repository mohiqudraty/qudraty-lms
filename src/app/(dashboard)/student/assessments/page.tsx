import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function StudentAssessmentsPage() {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const enrollments = await db.enrollment.findMany({
    where: { studentId: session.userId, status: { in: ['ACTIVE', 'COMPLETED'] } },
    include: {
      certificate: true,
      quizAttempts: { include: { quiz: { select: { title: true, passingScorePct: true } } } },
      assignmentSubmissions: {
        include: { assignment: { select: { title: true, maxScore: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Assessments &amp; Certificates</h1>
        <p className="text-sm text-[#475569]">
          Review quiz scores, assignment grades &amp; instructor feedback, and download verified
          certificates.
        </p>
      </div>

      {enrollments.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-sm text-[#64748B]">
            No active enrollments with assessments yet.
          </CardContent>
        </Card>
      ) : (
        enrollments.map((enr) => (
          <Card key={enr.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>{enr.courseTitleSnapshot}</CardTitle>
                  <CardDescription>{enr.offeringLabelSnapshot}</CardDescription>
                </div>
                {enr.certificate ? (
                  <Link
                    href={`/verify/${enr.certificate.verificationCode}`}
                    className="rounded-md bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46]"
                  >
                    Verify Certificate ({enr.certificate.verificationCode})
                  </Link>
                ) : (
                  <Badge>Progress: {enr.progressPercent}%</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 text-xs">
              <div>
                <p className="font-semibold uppercase text-[#64748B]">
                  Quiz Attempts ({enr.quizAttempts.length})
                </p>
                <ul className="mt-2 space-y-1.5">
                  {enr.quizAttempts.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between rounded border border-[#E2E8F0] px-2.5 py-2"
                    >
                      <span>{a.quiz.title}</span>
                      <Badge variant={a.passed ? 'success' : 'warning'}>
                        {a.scorePct ?? 0}% {a.passed ? 'Passed' : 'Pending/Retry'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold uppercase text-[#64748B]">
                  Assignment Submissions ({enr.assignmentSubmissions.length})
                </p>
                <ul className="mt-2 space-y-1.5">
                  {enr.assignmentSubmissions.map((s) => (
                    <li
                      key={s.id}
                      className="rounded border border-[#E2E8F0] px-2.5 py-2 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{s.assignment.title}</span>
                        <Badge variant={s.status === 'GRADED' ? 'success' : 'default'}>
                          {s.status} {s.score !== null ? `· ${s.score}/${s.assignment.maxScore}` : ''}
                        </Badge>
                      </div>
                      {s.feedback && <p className="text-[#475569]">Feedback: {s.feedback}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
