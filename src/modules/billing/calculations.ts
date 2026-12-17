/**
 * Pure integer minor-unit financial calculation engine.
 * All monetary figures are integer minor currency units (e.g., USD cents).
 * Zero floating-point currency drift.
 */

export const DEFAULT_PLATFORM_COMMISSION_BPS = 1500; // 15.00%
export const DEFAULT_TAX_RATE_BPS = 0; // Configurable via env/platform settings

export interface CheckoutTotals {
  listAmountMinor: number;
  discountMinor: number;
  taxMinor: number;
  grossAmountMinor: number;
}

export function calculateCheckoutTotals(input: {
  listAmountMinor: number;
  discountType?: 'PERCENT' | 'FIXED_MINOR' | null;
  discountValue?: number | null;
  taxRateBps?: number;
}): CheckoutTotals {
  const listAmountMinor = Math.max(0, Math.round(input.listAmountMinor));
  let discountMinor = 0;

  if (input.discountType === 'PERCENT' && input.discountValue) {
    const pct = Math.min(100, Math.max(0, input.discountValue));
    discountMinor = Math.round((listAmountMinor * pct) / 100);
  } else if (input.discountType === 'FIXED_MINOR' && input.discountValue) {
    discountMinor = Math.min(listAmountMinor, Math.max(0, Math.round(input.discountValue)));
  }

  const netBeforeTax = Math.max(0, listAmountMinor - discountMinor);
  const taxRateBps = Math.max(0, input.taxRateBps ?? DEFAULT_TAX_RATE_BPS);
  const taxMinor = Math.round((netBeforeTax * taxRateBps) / 10_000);
  const grossAmountMinor = netBeforeTax + taxMinor;

  return {
    listAmountMinor,
    discountMinor,
    taxMinor,
    grossAmountMinor,
  };
}

export interface CommissionSplit {
  commissionRateBps: number;
  platformFeeMinor: number;
  netWorkspaceMinor: number;
  discountFundedBy: 'PLATFORM' | 'WORKSPACE';
}

export function calculateCommissionSplit(input: {
  listAmountMinor: number;
  discountMinor: number;
  taxMinor: number;
  grossAmountMinor: number;
  commissionRateBps?: number | null;
  discountFundedBy: 'PLATFORM' | 'WORKSPACE';
}): CommissionSplit {
  const commissionRateBps = input.commissionRateBps ?? DEFAULT_PLATFORM_COMMISSION_BPS;
  const netCollectedExTax = Math.max(0, input.grossAmountMinor - input.taxMinor);

  if (input.discountFundedBy === 'PLATFORM') {
    // Instructor/Academy share is protected on list price; platform absorbs discount out of its commission
    const standardPlatformFee = Math.round((input.listAmountMinor * commissionRateBps) / 10_000);
    const protectedWorkspaceNet = Math.max(0, input.listAmountMinor - standardPlatformFee);
    const actualWorkspaceNet = Math.min(netCollectedExTax, protectedWorkspaceNet);
    const actualPlatformFee = Math.max(0, netCollectedExTax - actualWorkspaceNet);
    return {
      commissionRateBps,
      platformFeeMinor: actualPlatformFee,
      netWorkspaceMinor: actualWorkspaceNet,
      discountFundedBy: 'PLATFORM',
    };
  }

  // WORKSPACE-funded coupon: commission is computed on discounted net amount
  const platformFeeMinor = Math.round((netCollectedExTax * commissionRateBps) / 10_000);
  const netWorkspaceMinor = Math.max(0, netCollectedExTax - platformFeeMinor);

  return {
    commissionRateBps,
    platformFeeMinor,
    netWorkspaceMinor,
    discountFundedBy: 'WORKSPACE',
  };
}

export interface RefundAdjustment {
  refundAmountMinor: number;
  platformFeeReversalMinor: number;
  workspaceReversalMinor: number;
}

export function calculateProportionalRefund(input: {
  capturedGrossMinor: number;
  platformFeeMinor: number;
  netWorkspaceMinor: number;
  refundAmountMinor: number;
}): RefundAdjustment {
  if (input.capturedGrossMinor <= 0 || input.refundAmountMinor <= 0) {
    return { refundAmountMinor: 0, platformFeeReversalMinor: 0, workspaceReversalMinor: 0 };
  }
  const boundedRefund = Math.min(input.capturedGrossMinor, Math.round(input.refundAmountMinor));
  const ratio = boundedRefund / input.capturedGrossMinor;
  const workspaceReversalMinor = Math.round(input.netWorkspaceMinor * ratio);
  const platformFeeReversalMinor = Math.round(input.platformFeeMinor * ratio);

  return {
    refundAmountMinor: boundedRefund,
    platformFeeReversalMinor,
    workspaceReversalMinor,
  };
}
