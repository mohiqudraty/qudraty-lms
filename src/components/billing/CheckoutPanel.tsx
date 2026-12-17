'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { initiateCheckoutAction } from '@/modules/billing/actions';

export function CheckoutPanel({
  offeringId,
  courseTitle,
  offeringLabel,
  deliveryMode,
  priceMinor,
  currency,
  bookingSlotId,
}: {
  offeringId: string;
  courseTitle: string;
  offeringLabel: string;
  deliveryMode: string;
  priceMinor: number;
  currency: string;
  bookingSlotId?: string | null;
}) {
  const router = useRouter();
  const [couponCode, setCouponCode] = useState('');
  const [idempotencyKey] = useState(() => `chk_${offeringId.slice(0, 8)}_${Date.now()}`);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{
    kind: 'ok' | 'err';
    msg: string;
    providerPaymentId?: string | null;
  } | null>(null);

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setResult(null);
    const res = await initiateCheckoutAction({
      offeringId,
      bookingSlotId: bookingSlotId || null,
      couponCode: couponCode.trim() || null,
      idempotencyKey,
    });
    setPending(false);
    if (!res.ok) {
      setResult({ kind: 'err', msg: res.error.message });
      return;
    }
    setResult({
      kind: 'ok',
      msg:
        res.data.enrollmentStatus === 'ACTIVE'
          ? 'Free enrollment confirmed immediately!'
          : `Seat reserved (15m hold). Payment initiated (${res.data.paymentStatus}). Paid enrollments activate strictly after verified backend webhook confirmation.`,
      providerPaymentId: res.data.providerPaymentId,
    });
    router.refresh();
  }

  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <Badge variant="brand">{deliveryMode}</Badge>
          <Badge variant="warning">Sandbox Payment Adapter</Badge>
        </div>
        <CardTitle className="mt-2 text-xl">Checkout — {courseTitle}</CardTitle>
        <CardDescription>{offeringLabel}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-[#475569]">Offering List Price</span>
            <span className="font-mono font-semibold">
              ${(priceMinor / 100).toFixed(2)} {currency}
            </span>
          </div>
          <p className="mt-2 text-xs text-[#64748B]">
            Your seat is atomically reserved for 15 minutes upon initiating payment. Paid
            enrollments are confirmed solely by signed backend webhook verification.
          </p>
        </div>

        {result && (
          <div
            className={`rounded-md border px-3 py-2.5 text-xs font-medium ${
              result.kind === 'ok'
                ? 'border-[#047857]/30 bg-[#ECFDF5] text-[#047857]'
                : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            <p>{result.msg}</p>
            {result.providerPaymentId && (
              <p className="mt-1 font-mono text-[11px]">
                Provider Payment ID: {result.providerPaymentId}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleCheckout} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold">Promotional Coupon Code (Optional)</label>
            <Input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="e.g. LAUNCH20"
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? 'Reserving Seat & Initiating Payment...' : 'Reserve Seat & Proceed to Payment'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
