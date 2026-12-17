import { describe, expect, it } from 'vitest';
import {
  signWebhookPayload,
  verifyWebhookSignature,
} from '@/integrations/payment/sandbox-adapter';
import {
  calculateCheckoutTotals,
  calculateCommissionSplit,
  calculateProportionalRefund,
} from '@/modules/billing/calculations';

describe('Billing Financial Calculations & Webhook HMAC', () => {
  it('calculates checkout totals with percent/fixed coupons and configurable tax in integer minor units', () => {
    const pct = calculateCheckoutTotals({
      listAmountMinor: 10_000, // $100.00
      discountType: 'PERCENT',
      discountValue: 20, // -$20.00 -> $80.00
      taxRateBps: 500, // 5% tax -> +$4.00
    });
    expect(pct).toEqual({
      listAmountMinor: 10_000,
      discountMinor: 2_000,
      taxMinor: 400,
      grossAmountMinor: 8_400,
    });

    const fixed = calculateCheckoutTotals({
      listAmountMinor: 5_000,
      discountType: 'FIXED_MINOR',
      discountValue: 1_500,
    });
    expect(fixed.grossAmountMinor).toBe(3_500);
  });

  it('calculates commission splits accurately for workspace-funded vs platform-funded coupons', () => {
    // Workspace-funded 20% discount on $100 -> $80 net, 15% platform fee = $12, workspace net = $68
    const wsFunded = calculateCommissionSplit({
      listAmountMinor: 10_000,
      discountMinor: 2_000,
      taxMinor: 0,
      grossAmountMinor: 8_000,
      commissionRateBps: 1500,
      discountFundedBy: 'WORKSPACE',
    });
    expect(wsFunded.platformFeeMinor).toBe(1_200);
    expect(wsFunded.netWorkspaceMinor).toBe(6_800);

    // Platform-funded 10% discount on $100 -> $90 collected; instructor keeps full $85, platform gets $5
    const platFunded = calculateCommissionSplit({
      listAmountMinor: 10_000,
      discountMinor: 1_000,
      taxMinor: 0,
      grossAmountMinor: 9_000,
      commissionRateBps: 1500,
      discountFundedBy: 'PLATFORM',
    });
    expect(platFunded.netWorkspaceMinor).toBe(8_500);
    expect(platFunded.platformFeeMinor).toBe(500);
  });

  it('calculates proportional partial and full refund adjustments', () => {
    const half = calculateProportionalRefund({
      capturedGrossMinor: 10_000,
      platformFeeMinor: 1_500,
      netWorkspaceMinor: 8_500,
      refundAmountMinor: 5_000,
    });
    expect(half).toEqual({
      refundAmountMinor: 5_000,
      platformFeeReversalMinor: 750,
      workspaceReversalMinor: 4_250,
    });
  });

  it('verifies valid HMAC webhook signatures and rejects tampered payloads', () => {
    const body = JSON.stringify({ externalEventId: 'evt_1', eventType: 'payment.succeeded' });
    const sig = signWebhookPayload(body, 'secret_test');
    expect(verifyWebhookSignature(body, sig, 'secret_test')).toBe(true);
    expect(verifyWebhookSignature(body + ' ', sig, 'secret_test')).toBe(false);
    expect(verifyWebhookSignature(body, 'invalid_sig', 'secret_test')).toBe(false);
  });
});
