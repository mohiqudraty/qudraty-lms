import type { LedgerEntryType } from '@prisma/client';

export interface FinancialLedgerRow {
  entryType: LedgerEntryType;
  amountMinor: number;
}

export interface FinancialBreakdown {
  grossRevenueMinor: number;
  refundsMinor: number;
  adjustmentsMinor: number;
  netRevenueMinor: number;
  recognizedCommissionMinor: number;
  paidInstructorEarningsMinor: number;
  pendingInstructorEarningsMinor: number;
}

/**
 * Derives all financial metrics strictly from immutable server-side LedgerEntry rows (integer minor units).
 * Never derived from frontend-supplied values.
 */
export function computeFinancialBreakdown(
  entries: readonly FinancialLedgerRow[],
): FinancialBreakdown {
  let grossRevenueMinor = 0;
  let refundsMinor = 0;
  let adjustmentsMinor = 0;
  let recognizedCommissionMinor = 0;
  let paidInstructorEarningsMinor = 0;

  for (const row of entries) {
    switch (row.entryType) {
      case 'SALE_CREDIT':
        grossRevenueMinor += row.amountMinor;
        break;
      case 'REFUND_REVERSAL':
        refundsMinor += Math.abs(row.amountMinor);
        break;
      case 'ADJUSTMENT':
        adjustmentsMinor += row.amountMinor;
        break;
      case 'COMMISSION_DEBIT':
        recognizedCommissionMinor += Math.abs(row.amountMinor);
        break;
      case 'PAYOUT_DEBIT':
        paidInstructorEarningsMinor += Math.abs(row.amountMinor);
        break;
    }
  }

  const netRevenueMinor = grossRevenueMinor - refundsMinor + adjustmentsMinor;
  const pendingInstructorEarningsMinor = Math.max(
    0,
    netRevenueMinor - recognizedCommissionMinor - paidInstructorEarningsMinor,
  );

  return {
    grossRevenueMinor,
    refundsMinor,
    adjustmentsMinor,
    netRevenueMinor,
    recognizedCommissionMinor,
    paidInstructorEarningsMinor,
    pendingInstructorEarningsMinor,
  };
}

export interface DailyBucket {
  date: string; // YYYY-MM-DD (UTC)
  count: number;
  amountMinor: number;
}

export function bucketByDay(
  items: ReadonlyArray<{ createdAt: Date; amountMinor?: number }>,
): DailyBucket[] {
  const map = new Map<string, { count: number; amountMinor: number }>();
  for (const item of items) {
    const key = item.createdAt.toISOString().slice(0, 10);
    const current = map.get(key) ?? { count: 0, amountMinor: 0 };
    current.count += 1;
    current.amountMinor += item.amountMinor ?? 0;
    map.set(key, current);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, val]) => ({ date, count: val.count, amountMinor: val.amountMinor }));
}

export function paginateList<T>(
  items: readonly T[],
  page: number,
  pageSize: number,
): {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
} {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.min(Math.max(1, Math.floor(pageSize)), 100);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const start = (safePage - 1) * safeSize;
  const sliced = items.slice(start, start + safeSize);
  return {
    items: sliced,
    total,
    page: safePage,
    pageSize: safeSize,
    totalPages,
    hasNextPage: safePage * safeSize < total,
  };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}
