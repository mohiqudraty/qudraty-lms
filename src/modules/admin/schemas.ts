import { z } from 'zod';

export const userStatusChangeSchema = z.object({
  targetUserId: z.string().min(1),
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  reason: z.string().trim().min(3).max(500),
});

export const submitWorkspaceApplicationSchema = z.object({
  type: z.enum(['INDIVIDUAL', 'ACADEMY']),
  proposedName: z.string().trim().min(2).max(120),
  credentials: z.record(z.unknown()),
});

export const reviewWorkspaceApplicationSchema = z.object({
  applicationId: z.string().min(1),
  decision: z.enum(['APPROVED', 'REJECTED']),
  feedback: z.string().trim().min(2).max(1000),
});

export const workspaceGovernanceSchema = z.object({
  workspaceId: z.string().min(1),
  isVerified: z.boolean().optional(),
  isSuspended: z.boolean().optional(),
  reason: z.string().trim().min(3).max(500),
});

export const moderateCourseSchema = z.object({
  courseId: z.string().min(1),
  decision: z.enum(['APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'UNPUBLISH']),
  feedback: z.string().trim().min(2).max(1000),
});

export const updateCommissionRateSchema = z.object({
  workspaceId: z.string().min(1).optional(),
  commissionRateBps: z.number().int().min(0).max(5000), // 0% to 50%
  reason: z.string().trim().min(3).max(500),
});

export const requestPayoutSchema = z.object({
  workspaceId: z.string().min(1),
  amountMinor: z.number().int().positive(),
  currency: z.string().length(3).default('USD'),
  referenceNote: z.string().trim().max(300).optional(),
});

export const reviewPayoutSchema = z.object({
  payoutId: z.string().min(1),
  decision: z.enum(['APPROVED', 'SETTLED', 'REJECTED']),
  referenceNote: z.string().trim().min(2).max(500),
});

export const ledgerAdjustmentSchema = z.object({
  workspaceId: z.string().min(1),
  amountMinor: z.number().int().refine((v) => v !== 0, 'Adjustment amount cannot be zero.'),
  currency: z.string().length(3).default('USD'),
  referenceId: z.string().trim().min(2).max(120),
  reason: z.string().trim().min(5).max(500),
});

export const createSupportCaseSchema = z.object({
  category: z.enum(['USER_COMPLAINT', 'PAYMENT_DISPUTE', 'REPORTED_CONTENT']),
  targetUserId: z.string().min(1).optional(),
  paymentId: z.string().min(1).optional(),
  entityType: z.string().trim().max(60).optional(),
  entityId: z.string().trim().max(120).optional(),
  subject: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(3000),
});

export const updateSupportCaseSchema = z.object({
  caseId: z.string().min(1),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
  adminNotes: z.string().trim().max(2000).optional(),
});

export type UserStatusChangeInput = z.infer<typeof userStatusChangeSchema>;
export type SubmitWorkspaceApplicationInput = z.infer<typeof submitWorkspaceApplicationSchema>;
export type ReviewWorkspaceApplicationInput = z.infer<typeof reviewWorkspaceApplicationSchema>;
export type WorkspaceGovernanceInput = z.infer<typeof workspaceGovernanceSchema>;
export type ModerateCourseInput = z.infer<typeof moderateCourseSchema>;
export type UpdateCommissionRateInput = z.infer<typeof updateCommissionRateSchema>;
export type RequestPayoutInput = z.infer<typeof requestPayoutSchema>;
export type ReviewPayoutInput = z.infer<typeof reviewPayoutSchema>;
export type LedgerAdjustmentInput = z.infer<typeof ledgerAdjustmentSchema>;
export type CreateSupportCaseInput = z.infer<typeof createSupportCaseSchema>;
export type UpdateSupportCaseInput = z.infer<typeof updateSupportCaseSchema>;
