'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  bookOneToOneSlotAction,
  joinWaitlistAction,
  reserveSeatAction,
} from '@/modules/scheduling/actions';

interface PublicOfferingCard {
  id: string;
  label: string;
  deliveryMode: string;
  instructorName: string;
  priceMinor: number;
  currency: string;
  maxCapacity: number | null;
  enrolledCount: number;
  waitlistEnabled: boolean;
  waitlistCount: number;
  status: string;
  timezone: string;
  nextSessionsFormatted: string[];
}

export function StudentOfferingCompare({
  offerings,
  openSlots,
}: {
  offerings: PublicOfferingCard[];
  openSlots: { id: string; formatted: string }[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(offerings[0]?.id ?? '');
  const [selectedSlotId, setSelectedSlotId] = useState(openSlots[0]?.id ?? '');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const selected = offerings.find((o) => o.id === selectedId) ?? offerings[0];

  async function handleAction() {
    if (!selected) return;
    if (selected.status === 'FULL') {
      const res = await joinWaitlistAction({ offeringId: selected.id });
      if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
      setFeedback({ kind: 'ok', msg: `Added to waitlist at position #${res.data.position}.` });
      router.refresh();
      return;
    }

    if (selected.deliveryMode === 'ONE_TO_ONE') {
      if (!selectedSlotId) return setFeedback({ kind: 'err', msg: 'Select an available slot.' });
      const res = await bookOneToOneSlotAction({
        offeringId: selected.id,
        bookingSlotId: selectedSlotId,
      });
      if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
      setFeedback({ kind: 'ok', msg: '1-on-1 slot booked successfully.' });
      router.refresh();
      return;
    }

    const res = await reserveSeatAction({ offeringId: selected.id, holdMinutes: 15 });
    if (!res.ok) return setFeedback({ kind: 'err', msg: res.error.message });
    setFeedback({
      kind: 'ok',
      msg: `Seat reserved (${res.data.status}) — payment integration arrives in Phase 12.`,
    });
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Compare Delivery Offerings ({offerings.length})</CardTitle>
        <CardDescription>
          Choose Self-Paced, Cohort, Group Live, Private 1-on-1, or Hybrid.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {feedback && (
          <div
            className={`rounded-md border px-3 py-2 text-xs font-semibold ${
              feedback.kind === 'ok'
                ? 'border-[#047857]/30 bg-[#ECFDF5] text-[#047857]'
                : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {feedback.msg}
          </div>
        )}

        {offerings.map((off) => {
          const active = selected?.id === off.id;
          const capacityText =
            off.maxCapacity === null
              ? 'Unlimited seats'
              : `${Math.max(0, off.maxCapacity - off.enrolledCount)} / ${off.maxCapacity} seats left`;
          return (
            <button
              key={off.id}
              type="button"
              onClick={() => setSelectedId(off.id)}
              className={`w-full rounded-lg border p-3.5 text-left transition ${
                active ? 'border-2 border-[#2563EB] bg-[#EFF6FF]' : 'border-[#E2E8F0] bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <Badge variant={off.status === 'FULL' ? 'danger' : 'brand'}>
                  {off.deliveryMode}
                </Badge>
                <span className="font-mono text-sm font-bold">
                  ${(off.priceMinor / 100).toFixed(2)} {off.currency}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-semibold">{off.label}</p>
              <p className="text-xs text-[#475569]">Instructor: {off.instructorName}</p>
              <p className="mt-1 font-mono text-xs text-[#0F172A]">
                {capacityText} {off.status === 'FULL' ? `· Waitlist (${off.waitlistCount})` : ''}
              </p>
              {off.nextSessionsFormatted.length > 0 && (
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Next: {off.nextSessionsFormatted[0]}
                </p>
              )}
            </button>
          );
        })}

        {selected?.deliveryMode === 'ONE_TO_ONE' && (
          <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3">
            <p className="text-xs font-semibold">Available 1-on-1 Slots</p>
            {openSlots.length === 0 ? (
              <p className="mt-1 text-xs text-[#64748B]">No open slots right now.</p>
            ) : (
              <select
                value={selectedSlotId}
                onChange={(e) => setSelectedSlotId(e.target.value)}
                className="mt-2 h-9 w-full rounded-md border border-[#CBD5E1] bg-white px-2 text-xs"
              >
                {openSlots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.formatted}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <Button className="w-full" onClick={handleAction} disabled={!selected}>
          {selected?.status === 'FULL'
            ? 'Join Waitlist'
            : selected?.deliveryMode === 'ONE_TO_ONE'
              ? 'Book Selected 1-on-1 Slot'
              : 'Reserve Seat (15m Hold)'}
        </Button>
      </CardContent>
    </Card>
  );
}
