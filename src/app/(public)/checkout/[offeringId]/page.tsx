import { notFound, redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { CheckoutPanel } from '@/components/billing/CheckoutPanel';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ offeringId: string }>;
  searchParams: Promise<{ slotId?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) redirect('/login');

  const { offeringId } = await params;
  const { slotId } = await searchParams;

  const offering = await db.courseOffering.findUnique({
    where: { id: offeringId },
    include: { course: { select: { title: true, status: true } } },
  });

  if (!offering || offering.course.status !== 'PUBLISHED') {
    notFound();
  }

  return (
    <div className="py-6">
      <CheckoutPanel
        offeringId={offering.id}
        courseTitle={offering.course.title}
        offeringLabel={offering.label}
        deliveryMode={offering.deliveryMode}
        priceMinor={offering.priceMinor}
        currency={offering.currency}
        bookingSlotId={slotId ?? null}
      />
    </div>
  );
}
