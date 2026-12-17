import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { AvailabilityManager } from '@/components/scheduling/AvailabilityManager';

export const dynamic = 'force-dynamic';

export default async function InstructorSchedulingPage() {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const [availabilities, slots] = await Promise.all([
    db.instructorAvailability.findMany({
      where: { instructorId: session.userId, isActive: true },
      orderBy: [{ dayOfWeek: 'asc' }, { startTimeLocal: 'asc' }],
    }),
    db.bookingSlot.findMany({
      where: { instructorId: session.userId, startsAt: { gt: new Date() } },
      orderBy: { startsAt: 'asc' },
      take: 30,
    }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#0F172A]">Instructor Calendar &amp; 1-on-1 Availability</h1>
      <AvailabilityManager
        availabilities={availabilities}
        slots={slots.map((s) => ({
          id: s.id,
          startsAtIso: s.startsAt.toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
          status: s.status,
        }))}
      />
    </div>
  );
}
