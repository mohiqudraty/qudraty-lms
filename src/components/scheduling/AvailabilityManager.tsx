'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { createAvailabilityAction, generateBookingSlotsAction } from '@/modules/scheduling/actions';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AvailabilityManager({
  availabilities,
  slots,
}: {
  availabilities: {
    id: string;
    dayOfWeek: number;
    startTimeLocal: string;
    endTimeLocal: string;
    timezone: string;
  }[];
  slots: { id: string; startsAtIso: string; status: string }[];
}) {
  const router = useRouter();
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTimeLocal, setStartTimeLocal] = useState('18:00');
  const [endTimeLocal, setEndTimeLocal] = useState('20:00');
  const [timezone, setTimezone] = useState('Asia/Dhaka');
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleAddRule(e: React.FormEvent) {
    e.preventDefault();
    const res = await createAvailabilityAction({
      dayOfWeek,
      startTimeLocal,
      endTimeLocal,
      timezone,
    });
    if (!res.ok) return setFeedback(res.error.message);
    setFeedback('Weekly 1-on-1 availability rule saved.');
    router.refresh();
  }

  async function handleGenerateSlots(availabilityId: string) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const res = await generateBookingSlotsAction({
      availabilityId,
      fromDateIso: todayIso,
      daysAhead: 14,
      slotDurationMinutes: 60,
    });
    if (!res.ok) return setFeedback(res.error.message);
    setFeedback(`Generated ${res.data.count} bookable 1-on-1 slots.`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-md border border-[#047857]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#047857]">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Add Weekly 1-on-1 Availability</CardTitle>
            <CardDescription>Define open teaching windows in your IANA timezone.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddRule} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(Number(e.target.value))}
                  className="h-10 rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
                >
                  {DAYS.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
                <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  type="time"
                  value={startTimeLocal}
                  onChange={(e) => setStartTimeLocal(e.target.value)}
                />
                <Input
                  type="time"
                  value={endTimeLocal}
                  onChange={(e) => setEndTimeLocal(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm">
                + Save Availability Rule
              </Button>
            </form>

            <div className="mt-5 space-y-2">
              {availabilities.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded border border-[#E2E8F0] px-3 py-2 text-xs"
                >
                  <span>
                    <strong>{DAYS[a.dayOfWeek]}</strong> {a.startTimeLocal}–{a.endTimeLocal} (
                    {a.timezone})
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => handleGenerateSlots(a.id)}>
                    Generate 14d Slots
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bookable 1-on-1 Slots ({slots.length})</CardTitle>
            <CardDescription>Each slot allows strictly 1 confirmed learner.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {slots.length === 0 ? (
              <p className="text-xs text-[#64748B]">No slots generated yet.</p>
            ) : (
              slots.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded border border-[#E2E8F0] px-3 py-2 text-xs"
                >
                  <span className="font-mono">{s.startsAtIso}</span>
                  <Badge variant={s.status === 'OPEN' ? 'success' : 'default'}>{s.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
