'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { updateLessonProgressAction } from '@/modules/learning/actions';

interface ClassroomProps {
  enrollment: {
    id: string;
    courseTitle: string;
    offeringLabel: string;
    deliveryMode: string;
    progressPercent: number;
  };
  sections: {
    id: string;
    title: string;
    unlocked: boolean;
    unlocksAtIso: string | null;
    lessons: {
      id: string;
      title: string;
      description: string | null;
      type: string;
      videoAssetId: string | null;
      contentMarkdown: string | null;
      completed: boolean;
      lastPositionSeconds: number;
      unlocked: boolean;
    }[];
  }[];
  resources: { id: string; title: string; mimeType: string; sizeBytes: number }[];
  activeLesson: {
    id: string;
    title: string;
    description: string | null;
    type: string;
    contentMarkdown: string | null;
    completed: boolean;
    lastPositionSeconds: number;
  } | null;
  signedPlayback: { playbackUrl: string; expiresAt: string } | null;
  prevLessonId: string | null;
  nextLessonId: string | null;
}

export function CourseLearningPlayer({
  enrollment,
  sections,
  resources,
  activeLesson,
  signedPlayback,
  prevLessonId,
  nextLessonId,
}: ClassroomProps) {
  const router = useRouter();
  const [progressPct, setProgressPct] = useState(enrollment.progressPercent);
  const [completed, setCompleted] = useState(activeLesson?.completed ?? false);
  const [positionSec, setPositionSec] = useState(activeLesson?.lastPositionSeconds ?? 0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function handleToggleComplete() {
    if (!activeLesson) return;
    const next = !completed;
    const res = await updateLessonProgressAction({
      enrollmentId: enrollment.id,
      lessonId: activeLesson.id,
      completed: next,
      lastPositionSeconds: positionSec,
    });
    if (!res.ok) return setStatusMsg(res.error.message);
    setCompleted(res.data.completed);
    setProgressPct(res.data.progressPercent);
    setStatusMsg(`Saved! Course progress is now ${res.data.progressPercent}%.`);
    router.refresh();
  }

  async function handleSavePosition(seconds: number) {
    if (!activeLesson) return;
    setPositionSec(seconds);
    const res = await updateLessonProgressAction({
      enrollmentId: enrollment.id,
      lessonId: activeLesson.id,
      lastPositionSeconds: seconds,
    });
    if (res.ok) {
      setStatusMsg(`Playback position saved at ${seconds}s for Resume Learning.`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="brand">{enrollment.deliveryMode}</Badge>
            <span className="font-mono text-xs font-semibold text-[#047857]">
              {progressPct}% Complete
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">{enrollment.courseTitle}</h1>
          <p className="text-xs text-[#64748B]">{enrollment.offeringLabel}</p>
        </div>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/student">← Back to Dashboard</Link>
        </Button>
      </div>

      {statusMsg && (
        <div className="rounded-md border border-[#047857]/30 bg-[#ECFDF5] px-4 py-2 text-xs font-semibold text-[#047857]">
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Lesson Stage */}
        <div className="space-y-4 lg:col-span-2">
          {!activeLesson ? (
            <Card>
              <CardContent className="p-8 text-sm text-[#64748B]">
                No unlocked lessons available yet.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge>{activeLesson.type}</Badge>
                  <Button
                    size="sm"
                    variant={completed ? 'secondary' : 'default'}
                    onClick={handleToggleComplete}
                  >
                    {completed ? '✓ Completed (Mark Incomplete)' : 'Mark Lesson Complete'}
                  </Button>
                </div>
                <CardTitle className="mt-2 text-xl">{activeLesson.title}</CardTitle>
                {activeLesson.description && (
                  <CardDescription>{activeLesson.description}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {signedPlayback && (
                  <div className="rounded-lg bg-[#0F172A] p-5 text-white">
                    <p className="text-xs uppercase tracking-wider text-slate-400">
                      Protected Signed-URL Video Stream (Expires {signedPlayback.expiresAt.slice(11, 19)} UTC)
                    </p>
                    <p className="mt-2 break-all font-mono text-[11px] text-slate-300">
                      {signedPlayback.playbackUrl}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs">Resume Position: {positionSec}s</span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleSavePosition(positionSec + 60)}
                      >
                        Save Progress (+60s)
                      </Button>
                    </div>
                  </div>
                )}

                {activeLesson.contentMarkdown && (
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm whitespace-pre-wrap text-[#0F172A]">
                    {activeLesson.contentMarkdown}
                  </div>
                )}

                {/* Previous / Next Navigation */}
                <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                  {prevLessonId ? (
                    <Button size="sm" variant="secondary" asChild>
                      <Link href={`/student/learn/${enrollment.id}?lessonId=${prevLessonId}`}>
                        ← Previous Lesson
                      </Link>
                    </Button>
                  ) : (
                    <span />
                  )}
                  {nextLessonId && (
                    <Button size="sm" asChild>
                      <Link href={`/student/learn/${enrollment.id}?lessonId=${nextLessonId}`}>
                        Next Lesson →
                      </Link>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Downloadable Learning Resources */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Learning Resources ({resources.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {resources.length === 0 ? (
                <p className="text-[#64748B]">No downloadable resources attached.</p>
              ) : (
                resources.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded border border-[#E2E8F0] px-3 py-2"
                  >
                    <span className="font-medium">{r.title}</span>
                    <a
                      href={`/api/media/resources/${r.id}/download?enrollmentId=${enrollment.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#2563EB] hover:underline"
                    >
                      Get Signed Download URL →
                    </a>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Curriculum Sidebar */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Course Curriculum</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {sections.map((sec) => (
              <div key={sec.id}>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    {sec.title}
                  </p>
                  {!sec.unlocked && <Badge variant="warning">Locked</Badge>}
                </div>
                <ul className="mt-2 space-y-1">
                  {sec.lessons.map((les) => {
                    const isCurrent = activeLesson?.id === les.id;
                    return (
                      <li key={les.id}>
                        {les.unlocked ? (
                          <Link
                            href={`/student/learn/${enrollment.id}?lessonId=${les.id}`}
                            className={`flex items-center justify-between rounded border px-2.5 py-2 text-xs ${
                              isCurrent
                                ? 'border-[#1E3A5F] bg-[#1E3A5F] font-semibold text-white'
                                : 'border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <span>
                              {les.completed ? '☑' : '☐'} {les.title}
                            </span>
                            <span className="opacity-75">{les.type}</span>
                          </Link>
                        ) : (
                          <div className="rounded border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#64748B]">
                            🔒 {les.title} (Unlocks {sec.unlocksAtIso?.slice(0, 10)})
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
