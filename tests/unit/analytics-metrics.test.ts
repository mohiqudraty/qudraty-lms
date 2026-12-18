import { describe, expect, it } from 'vitest';
import {
  bucketByDay,
  computeFinancialBreakdown,
  paginateList,
  toCsv,
} from '@/modules/analytics/metrics';

describe('Phase 18: Analytics Financial Breakdown, Bucketing, Pagination & CSV', () => {
  it('clearly distinguishes gross, net, recognized commission, pending and paid instructor earnings', () => {
    const fin = computeFinancialBreakdown([
      { entryType: 'SALE_CREDIT', amountMinor: 20000 },
      { entryType: 'COMMISSION_DEBIT', amountMinor: -4000 },
      { entryType: 'REFUND_REVERSAL', amountMinor: -2000 },
      { entryType: 'ADJUSTMENT', amountMinor: 500 },
      { entryType: 'PAYOUT_DEBIT', amountMinor: -5000 },
    ]);

    expect(fin.grossRevenueMinor).toBe(20000);
    expect(fin.refundsMinor).toBe(2000);
    expect(fin.netRevenueMinor).toBe(18500); // 20000 - 2000 + 500
    expect(fin.recognizedCommissionMinor).toBe(4000);
    expect(fin.paidInstructorEarningsMinor).toBe(5000);
    // pending = 18500 - 4000 - 5000 = 9500
    expect(fin.pendingInstructorEarningsMinor).toBe(9500);
  });

  it('handles empty datasets gracefully without NaN or negative pending balances', () => {
    const fin = computeFinancialBreakdown([]);
    expect(fin.grossRevenueMinor).toBe(0);
    expect(fin.netRevenueMinor).toBe(0);
    expect(fin.pendingInstructorEarningsMinor).toBe(0);
    expect(bucketByDay([])).toEqual([]);
  });

  it('paginates large datasets accurately and neutralizes CSV formula injection', () => {
    const rows = Array.from({ length: 55 }, (_, i) => ({ id: i + 1 }));
    const p1 = paginateList(rows, 1, 20);
    const p3 = paginateList(rows, 3, 20);
    expect(p1.items).toHaveLength(20);
    expect(p1.hasNextPage).toBe(true);
    expect(p1.totalPages).toBe(3);
    expect(p3.items).toHaveLength(15);
    expect(p3.hasNextPage).toBe(false);

    const csv = toCsv(['Name', 'Note'], [['=CMD()', 'Hello, "world"']]);
    expect(csv).toContain("'=CMD()");
    expect(csv).toContain('"Hello, ""world"""');
  });
});
