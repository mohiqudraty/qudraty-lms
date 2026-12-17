'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  cancelSessionAction,
  createOfferingAction,
  generateRecurringSessionsAction,
  updateOfferingStatusAction,
} from '@/modules/scheduling/actions';

interface OfferingSummary {
  id: string;
  label: string;
  deliveryMode: string;
  priceMinor: number;
  currency: string;
  maxCapacity: number | null;
  status: string;
  timezone: string;
  waitlistEnabled: boolean;
  enrolledCount: number;
  waitlistCount: number;
  sessions: { id: string; title: string; startsAtIso: string; status: string }[];
  students: { id: string; fullName: string; email: string; status: string }[];
}

export function OfferingManagerWorkspace({
  courseId,
  courseTitle,
  courseStatus,
  offerings,
}: {
  courseId: string;
  courseTitle: string;
  courseStatus: string;
  offerings: OfferingSummary[];
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const [label, setLabel] = useState('Small Group Intensive (Max 8)');
  const [deliveryMode, setDeliveryMode] = useState<
    'SELF_PACED' | 'COHORT' | 'GROUP_LIVE' | 'ONE_TO_ONE' | 'HYBRID'
  >('GROUP_LIVE');
  const [maxCapacity, setMaxCapacity] = useState('8');
  const [priceUsd, setPriceUsd] = useState('120');
  const [timezone, setTimezone] = useState('Asia/Dhaka');
  const [startDate, setStartDate] = useState('2027-02-01');
  const [endDate, setEndDate] = useState('2027-03-30');
  const [refundPolicy, setRefundPolicy] = useState('Full refund up to 48h before start date.');

  const [schedOfferingId, setSchedOfferingId] = useState(offerings[0]?.id ?? '');
  const [schedStartDate, setSchedStartDate] = useState('2027-02-02');
  const [schedTime, setSchedTime] = useState('19:00');
  const [schedDuration, setSchedDuration] = useState('60');
  const [schedCount, setSchedCount] = useState('4');
  const [schedBreakDate, setSchedBreakDate] = useState('');

  async function handleCreateOffering(e: React.FormEvent) {
    e.preventDefault();
    const capNum =
      deliveryMode === 'ONE_TO_ONE'
        ? 1
        : deliveryMode === 'SELF_PACED' && !maxCapacity
          ? null
          : Number(maxCapacity);

    const res = await createOfferingAction({
      courseId,
      label,
      deliveryMode,
      priceMinor: Math.round(Number(priceUsd) * 100),
      currency: 'USD',
      maxCapacity: capNum,
      timezone,
      refundPolicy,
      startsAt: deliveryMode !== 'SELF_PACED' ? new Date(`${startDate}T00:00:00Z`) : null,
      endsAt: deliveryMode !== 'SELF_PACED' ? new Date(`${endDate}T00:00:00Z`) : null,
    });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setSchedOfferingId(res.data.offeringId);
    setFeedback({ kind: 'ok', msg: `Offering "${label}" created.` });
    router.refresh();
  }

  async function handleStatusChange(offeringId: string, status: string) {
    const res = await updateOfferingStatusAction({ offeringId, status });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({ kind: 'ok', msg: `Offering status updated to ${res.data.status}.` });
    router.refresh();
  }

  async function handleGenerateRecurring(e: React.FormEvent) {
    e.preventDefault();
    const targetId = schedOfferingId || offerings[0]?.id;
    if (!targetId) return setFeedback({ kind: 'err', msg: 'Create an offering first.' });
    const res = await generateRecurringSessionsAction({
      offeringId: targetId,
      titlePrefix: 'Weekly Live Class',
      startDateIso: schedStartDate,
      daysOfWeek: [2, 4], // Tue & Thu
      startTimeLocal: schedTime,
      durationMinutes: Number(schedDuration),
      timezone,
      occurrencesCount: Number(schedCount),
      breakDatesIso: schedBreakDate ? [schedBreakDate] : [],
    });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({ kind: 'ok', msg: `Generated ${res.data.count} recurring live sessions.` });
    router.refresh();
  }

  async function handleCancelSession(sessionId: string) {
    const res = await cancelSessionAction({ sessionId });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({ kind: 'ok', msg: 'Session cancelled.' });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Badge variant={courseStatus === 'PUBLISHED' ? 'success' : 'warning'}>
            Parent Course: {courseStatus}
          </Badge>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">
            Offerings, Cohorts &amp; Scheduling — {courseTitle}
          </h1>
        </div>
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
        {/* Offering Creation Wizard */}
        <Card>
          <CardHeader>
            <CardTitle>Create Course Offering</CardTitle>
            <CardDescription>
              Configure delivery mode, learner capacity (e.g. 8, 50, 1, or unlimited), and dates.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-3 flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setLabel('Small Group Batch (Max 8)');
                  setDeliveryMode('GROUP_LIVE');
                  setMaxCapacity('8');
                  setPriceUsd('120');
                }}
              >
                8-Person Group
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setLabel('Large Group Batch (Max 50)');
                  setDeliveryMode('GROUP_LIVE');
                  setMaxCapacity('50');
                  setPriceUsd('49');
                }}
              >
                50-Person Group
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setLabel('Private 1-on-1 Coaching');
                  setDeliveryMode('ONE_TO_ONE');
                  setMaxCapacity('1');
                  setPriceUsd('35');
                }}
              >
                1-on-1 Private
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setLabel('Self-Paced Track');
                  setDeliveryMode('SELF_PACED');
                  setMaxCapacity('');
                  setPriceUsd('29');
                }}
              >
                Self-Paced
              </Button>
            </div>

            <form onSubmit={handleCreateOffering} className="space-y-3">
              <Input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Offering / Cohort Title"
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  value={deliveryMode}
                  onChange={(e) =>
                    setDeliveryMode(
                      e.target.value as
                        | 'SELF_PACED'
                        | 'COHORT'
                        | 'GROUP_LIVE'
                        | 'ONE_TO_ONE'
                        | 'HYBRID'
                    )
                  }
                  className="h-10 rounded-md border border-[#CBD5E1] bg-white px-2 text-xs"
                >
                  <option value="GROUP_LIVE">Group Live</option>
                  <option value="COHORT">Cohort</option>
                  <option value="ONE_TO_ONE">Private 1-on-1</option>
                  <option value="SELF_PACED">Self-Paced</option>
                  <option value="HYBRID">Hybrid</option>
                </select>
                <Input
                  type="number"
                  min={1}
                  placeholder={deliveryMode === 'SELF_PACED' ? 'Unlimited' : 'Capacity'}
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(e.target.value)}
                />
                <Input
                  type="number"
                  min={0}
                  value={priceUsd}
                  onChange={(e) => setPriceUsd(e.target.value)}
                  placeholder="Price (USD)"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
              <Input
                value={refundPolicy}
                onChange={(e) => setRefundPolicy(e.target.value)}
                placeholder="Refund / cancellation policy"
              />
              <Button type="submit" size="sm" className="w-full">
                + Create Offering
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Recurring Weekly Schedule Generator */}
        <Card>
          <CardHeader>
            <CardTitle>Generate Recurring Weekly Sessions</CardTitle>
            <CardDescription>
              Tue &amp; Thu UTC-safe schedule generator with break date exclusion and conflict detection.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerateRecurring} className="space-y-3">
              <select
                value={schedOfferingId || offerings[0]?.id || ''}
                onChange={(e) => setSchedOfferingId(e.target.value)}
                className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-xs"
              >
                {offerings.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label} ({o.deliveryMode})
                  </option>
                ))}
              </select>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  type="date"
                  value={schedStartDate}
                  onChange={(e) => setSchedStartDate(e.target.value)}
                />
                <Input
                  type="time"
                  value={schedTime}
                  onChange={(e) => setSchedTime(e.target.value)}
                />
                <Input
                  type="number"
                  min={15}
                  value={schedDuration}
                  onChange={(e) => setSchedDuration(e.target.value)}
                  placeholder="Minutes"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  type="number"
                  min={1}
                  max={52}
                  value={schedCount}
                  onChange={(e) => setSchedCount(e.target.value)}
                  placeholder="Occurrences"
                />
                <Input
                  type="date"
                  value={schedBreakDate}
                  onChange={(e) => setSchedBreakDate(e.target.value)}
                  placeholder="Optional Break Date"
                />
              </div>
              <Button type="submit" variant="secondary" size="sm" className="w-full">
                Generate Recurring Sessions
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Cohort & Offering Dashboard */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-[#0F172A]">
          Configured Offerings ({offerings.length})
        </h2>
        {offerings.map((off) => {
          const remaining =
            off.maxCapacity === null
              ? 'Unlimited'
              : `${Math.max(0, off.maxCapacity - off.enrolledCount)} / ${off.maxCapacity} left`;
          return (
            <Card key={off.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{off.deliveryMode}</Badge>
                    <Badge variant={off.status === 'OPEN_FOR_ENROLLMENT' ? 'success' : 'warning'}>
                      {off.status}
                    </Badge>
                    <span className="font-mono text-xs font-semibold">
                      ${(off.priceMinor / 100).toFixed(2)} {off.currency}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {off.status === 'DRAFT' && (
                      <Button
                        size="sm"
                        onClick={() => handleStatusChange(off.id, 'OPEN_FOR_ENROLLMENT')}
                      >
                        Open Enrollment
                      </Button>
                    )}
                    {off.status !== 'CANCELLED' && (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleStatusChange(off.id, 'CANCELLED')}
                      >
                        Cancel Offering
                      </Button>
                    )}
                  </div>
                </div>
                <CardTitle className="mt-1">{off.label}</CardTitle>
                <CardDescription>
                  Seats: {remaining} · Waitlist: {off.waitlistCount} · Timezone: {off.timezone}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-[#64748B]">
                    Sessions ({off.sessions.length})
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {off.sessions.slice(0, 5).map((s) => (
                      <li
                        key={s.id}
                        className="flex items-center justify-between rounded border border-[#E2E8F0] px-2.5 py-1.5"
                      >
                        <span>
                          {s.title} · <span className="font-mono">{s.startsAtIso}</span> ({s.status})
                        </span>
                        {s.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => handleCancelSession(s.id)}
                            className="text-[#B91C1C] hover:underline"
                          >
                            Cancel
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-[#64748B]">
                    Enrolled Learners ({off.students.length})
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {off.students.map((st) => (
                      <li
                        key={st.id}
                        className="flex items-center justify-between rounded border border-[#E2E8F0] px-2.5 py-1.5"
                      >
                        <span>
                          {st.fullName} ({st.email})
                        </span>
                        <Badge>{st.status}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
