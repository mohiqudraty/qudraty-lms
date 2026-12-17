'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  markSessionAttendanceAction,
  publishSessionAnnouncementAction,
  transitionSessionStatusAction,
  updateLiveSessionAction,
} from '@/modules/learning/live-actions';

interface RosterRow {
  enrollmentId: string;
  studentName: string;
  studentEmail: string;
  existingStatus: string | null;
}

export function LiveAttendancePanel({
  sessionId,
  title,
  status,
  meetingJoinUrl,
  recordingUrl,
  roster,
}: {
  sessionId: string;
  title: string;
  status: string;
  meetingJoinUrl: string | null;
  recordingUrl: string | null;
  roster: RosterRow[];
}) {
  const router = useRouter();
  const [joinUrl, setJoinUrl] = useState(meetingJoinUrl ?? '');
  const [recUrl, setRecUrl] = useState(recordingUrl ?? '');
  const [announcement, setAnnouncement] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  async function handleSaveLinks(e: React.FormEvent) {
    e.preventDefault();
    const res = await updateLiveSessionAction({
      sessionId,
      meetingJoinUrl: joinUrl || null,
      recordingUrl: recUrl || null,
    });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({ kind: 'ok', msg: 'Live session meeting & recording links updated.' });
    router.refresh();
  }

  async function handleStatus(nextStatus: string) {
    const res = await transitionSessionStatusAction({ sessionId, status: nextStatus });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({ kind: 'ok', msg: `Session status changed to ${res.data.status}.` });
    router.refresh();
  }

  async function handleAnnounce(e: React.FormEvent) {
    e.preventDefault();
    const res = await publishSessionAnnouncementAction({ sessionId, body: announcement });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setAnnouncement('');
    setFeedback({ kind: 'ok', msg: `Announcement sent to ${res.data.notifiedCount} learner(s).` });
  }

  async function handleMark(
    enrollmentId: string,
    attStatus: 'PRESENT' | 'LATE' | 'ABSENT',
    isCorrection: boolean
  ) {
    const res = await markSessionAttendanceAction({
      sessionId,
      allowCorrection: isCorrection,
      correctionReason: isCorrection ? correctionReason : undefined,
      records: [{ enrollmentId, status: attStatus }],
    });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({ kind: 'ok', msg: `Attendance recorded (${attStatus}).` });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Badge variant="brand">{status}</Badge>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">{title}</h1>
        </div>
        <a
          href={`/api/live/sessions/${sessionId}/attendance-csv`}
          className="inline-flex h-9 items-center rounded-md border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          Export Attendance CSV
        </a>
      </div>

      {feedback && (
        <div
          className={`rounded-md border px-4 py-2.5 text-xs font-semibold ${
            feedback.kind === 'ok'
              ? 'border-[#047857]/30 bg-[#ECFDF5] text-[#047857]'
              : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Meeting Info &amp; Lifecycle</CardTitle>
            <CardDescription>
              External HTTPS meeting link adapter (Zoom, Meet, Jitsi, LiveKit).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSaveLinks} className="space-y-3">
              <Input
                value={joinUrl}
                onChange={(e) => setJoinUrl(e.target.value)}
                placeholder="https://zoom.us/j/..."
              />
              <Input
                value={recUrl}
                onChange={(e) => setRecUrl(e.target.value)}
                placeholder="Recording URL (after class)"
              />
              <Button type="submit" size="sm">
                Save Meeting Info
              </Button>
            </form>

            <div className="flex flex-wrap gap-1.5 border-t border-[#E2E8F0] pt-3">
              {(['CONFIRMED', 'LIVE', 'COMPLETED', 'NO_SHOW', 'CANCELLED'] as const).map((st) => (
                <Button key={st} size="sm" variant="secondary" onClick={() => handleStatus(st)}>
                  Mark {st}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Session Announcement &amp; Reminders</CardTitle>
            <CardDescription>Notify all active enrolled learners immediately.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAnnounce} className="space-y-3">
              <textarea
                rows={3}
                required
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                placeholder="e.g. Please review Section 1 slides before tonight's live clinic..."
                className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
              />
              <Button type="submit" size="sm">
                Publish Announcement
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Attendance Roster */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance Roster ({roster.length})</CardTitle>
          <CardDescription>
            Duplicate submissions require an explicit correction reason recorded in the audit log.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            value={correctionReason}
            onChange={(e) => setCorrectionReason(e.target.value)}
            placeholder="Audit reason (required only when correcting previously marked attendance)"
          />
          <div className="space-y-2">
            {roster.map((row) => (
              <div
                key={row.enrollmentId}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E2E8F0] p-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">{row.studentName}</p>
                  <p className="text-[#64748B]">{row.studentEmail}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {row.existingStatus && <Badge variant="brand">{row.existingStatus}</Badge>}
                  {(['PRESENT', 'LATE', 'ABSENT'] as const).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant="secondary"
                      onClick={() => handleMark(row.enrollmentId, st, Boolean(row.existingStatus))}
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
