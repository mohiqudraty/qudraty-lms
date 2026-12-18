import { describe, expect, it } from 'vitest';
import { computeWorkspaceEarnings } from '@/modules/admin/finance-calc';

describe('Phase 17: Workspace Earnings & Payout Balance Calculator', () => {
  it('computes net earned, escrow hold, pending payouts, and available payout balance in minor units', () => {
    const now = new Date('2026-12-18T12:00:00Z');
    const pastRelease = new Date('2026-12-10T00:00:00Z');
    const futureRelease = new Date('2026-12-25T00:00:00Z');

    const summary = computeWorkspaceEarnings(
      [
        { entryType: 'SALE_CREDIT', amountMinor: 10000, escrowReleasesAt: pastRelease },
        { entryType: 'COMMISSION_DEBIT', amountMinor: -2000 },
        { entryType: 'SALE_CREDIT', amountMinor: 5000, escrowReleasesAt: futureRelease },
        { entryType: 'COMMISSION_DEBIT', amountMinor: -1000 },
        { entryType: 'REFUND_REVERSAL', amountMinor: -1500 },
        { entryType: 'ADJUSTMENT', amountMinor: 500 },
        { entryType: 'PAYOUT_DEBIT', amountMinor: -3000 },
      ],
      [
        { amountMinor: 3000, status: 'SETTLED' },
        { amountMinor: 1000, status: 'REQUESTED' },
        { amountMinor: 500, status: 'REJECTED' },
      ],
      now,
    );

    expect(summary.grossSalesMinor).toBe(15000);
    expect(summary.platformCommissionMinor).toBe(3000);
    expect(summary.refundsMinor).toBe(1500);
    expect(summary.adjustmentsMinor).toBe(500);
    // netEarned = 15000 - 3000 - 1500 + 500 = 11000
    expect(summary.netEarnedMinor).toBe(11000);
    expect(summary.settledPayoutsMinor).toBe(3000);
    expect(summary.pendingPayoutsMinor).toBe(1000);
    expect(summary.escrowHeldMinor).toBe(5000);
    // available = 11000 - 3000 - 1000 - 5000 = 2000
    expect(summary.availableForPayoutMinor).toBe(2000);
  });

  it('clamps availableForPayoutMinor at zero when refunds/escrow exceed balance', () => {
    const summary = computeWorkspaceEarnings(
      [
        { entryType: 'SALE_CREDIT', amountMinor: 2000 },
        { entryType: 'REFUND_REVERSAL', amountMinor: -2500 },
      ],
      [],
    );
    expect(summary.netEarnedMinor).toBe(-500);
    expect(summary.availableForPayoutMinor).toBe(0);
  });
});
