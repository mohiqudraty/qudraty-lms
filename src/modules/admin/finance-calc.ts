import type { LedgerEntryType, PayoutStatus } from '@prisma/client';

export interface LedgerEntryLike {
  entryType: LedgerEntryType;
  amountMinor: number;
  escrowReleasesAt?: Date | null;
}

export interface PayoutLike {
  amountMinor: number;
  status: PayoutStatus;
}

export interface WorkspaceEarningsSummary {
  grossSalesMinor: number;
  platformCommissionMinor: number;
  refundsMinor: number;
  adjustmentsMinor: number;
  netEarnedMinor: number;
  settledPayoutsMinor: number;
  pendingPayoutsMinor: number;
  escrowHeldMinor: number;
  availableForPayoutMinor: number;
}

/**
 * Computes deterministic workspace earnings and available payout balance in integer minor units.
 * Historical ledger entries are strictly immutable; corrections come only via ADJUSTMENT entries.
 */
export function computeWorkspaceEarnings(
  entries: readonly LedgerEntryLike[],
  payouts: readonly PayoutLike[],
  now: Date = new Date(),
): WorkspaceEarningsSummary {
  let grossSalesMinor = 0;
  let platformCommissionMinor = 0;
  let refundsMinor = 0;
  let adjustmentsMinor = 0;
  let settledPayoutsMinor = 0;
  let escrowHeldMinor = 0;

  for (const entry of entries) {
    switch (entry.entryType) {
      case 'SALE_CREDIT':
        grossSalesMinor += entry.amountMinor;
        if (entry.escrowReleasesAt && entry.escrowReleasesAt > now) {
          escrowHeldMinor += entry.amountMinor;
        }
        break;
      case 'COMMISSION_DEBIT':
        platformCommissionMinor += Math.abs(entry.amountMinor);
        break;
      case 'REFUND_REVERSAL':
        refundsMinor += Math.abs(entry.amountMinor);
        break;
      case 'ADJUSTMENT':
        adjustmentsMinor += entry.amountMinor;
        break;
      case 'PAYOUT_DEBIT':
        settledPayoutsMinor += Math.abs(entry.amountMinor);
        break;
    }
  }

  let pendingPayoutsMinor = 0;
  for (const payout of payouts) {
    if (payout.status === 'REQUESTED' || payout.status === 'APPROVED') {
      pendingPayoutsMinor += payout.amountMinor;
    }
  }

  const netEarnedMinor =
    grossSalesMinor - platformCommissionMinor - refundsMinor + adjustmentsMinor;
  const availableForPayoutMinor = Math.max(
    0,
    netEarnedMinor - settledPayoutsMinor - pendingPayoutsMinor - escrowHeldMinor,
  );

  return {
    grossSalesMinor,
    platformCommissionMinor,
    refundsMinor,
    adjustmentsMinor,
    netEarnedMinor,
    settledPayoutsMinor,
    pendingPayoutsMinor,
    escrowHeldMinor,
    availableForPayoutMinor,
  };
}
