import { z } from 'zod';
import { NOTIFICATION_CHANNELS, NOTIFICATION_TYPES } from '@/integrations/email/templates';

export const createNotificationSchema = z.object({
  userId: z.string().min(1),
  type: z.enum(NOTIFICATION_TYPES),
  channel: z.enum(NOTIFICATION_CHANNELS).default('IN_APP'),
  eventKey: z.string().trim().min(1).max(200).optional(),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(2000),
  actionUrl: z.string().trim().max(500).optional(),
  sendEmail: z.boolean().default(false),
  metadata: z.record(z.unknown()).optional(),
});

export const bulkOfferingNotificationSchema = z.object({
  offeringId: z.string().min(1),
  type: z.enum(NOTIFICATION_TYPES),
  eventKeyPrefix: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(2000),
  actionUrl: z.string().trim().max(500).optional(),
  sendEmail: z.boolean().default(true),
});

export const startDirectMessageSchema = z.object({
  recipientId: z.string().min(1),
  contextType: z.enum(['OFFERING', 'WORKSPACE', 'SUPPORT']),
  offeringId: z.string().min(1).optional(),
  workspaceId: z.string().min(1).optional(),
  subject: z.string().trim().min(2).max(160),
  body: z.string().trim().min(1).max(4000),
});

export const replyDirectMessageSchema = z.object({
  threadId: z.string().min(1),
  body: z.string().trim().min(1).max(4000),
});

export const postDiscussionSchema = z.object({
  offeringId: z.string().min(1),
  lessonId: z.string().min(1).optional(),
  kind: z.enum(['ANNOUNCEMENT', 'DISCUSSION', 'REPLY']),
  parentId: z.string().min(1).optional(),
  body: z.string().trim().min(1).max(4000),
});

export const reportDiscussionSchema = z.object({
  messageId: z.string().min(1),
  reason: z.string().trim().min(3).max(500),
});

export const moderateDiscussionSchema = z.object({
  messageId: z.string().min(1),
  hide: z.boolean(),
  note: z.string().trim().max(500).optional(),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
export type BulkOfferingNotificationInput = z.infer<typeof bulkOfferingNotificationSchema>;
export type StartDirectMessageInput = z.infer<typeof startDirectMessageSchema>;
export type ReplyDirectMessageInput = z.infer<typeof replyDirectMessageSchema>;
export type PostDiscussionInput = z.infer<typeof postDiscussionSchema>;
export type ReportDiscussionInput = z.infer<typeof reportDiscussionSchema>;
export type ModerateDiscussionInput = z.infer<typeof moderateDiscussionSchema>;
