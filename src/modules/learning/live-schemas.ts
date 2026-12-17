import { z } from 'zod';

export const updateLiveSessionSchema = z.object({
  sessionId: z.string().min(1),
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  meetingProvider: z.string().trim().max(60).optional().nullable(),
  meetingJoinUrl: z.string().trim().url('Meeting link must be a valid HTTPS URL').optional().nullable(),
  recordingUrl: z.string().trim().url('Recording URL must be valid').optional().nullable(),
});

export const transitionSessionStatusSchema = z.object({
  sessionId: z.string().min(1),
  status: z.enum([
    'SCHEDULED',
    'CONFIRMED',
    'RESCHEDULED',
    'LIVE',
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW',
  ]),
});

export const publishSessionAnnouncementSchema = z.object({
  sessionId: z.string().min(1),
  body: z.string().trim().min(3, 'Announcement body is required').max(1500),
});

export const markAttendanceSchema = z.object({
  sessionId: z.string().min(1),
  allowCorrection: z.boolean().default(false),
  correctionReason: z.string().trim().max(500).optional(),
  records: z
    .array(
      z.object({
        enrollmentId: z.string().min(1),
        status: z.enum(['PRESENT', 'LATE', 'ABSENT', 'EXCUSED']),
        joinedAt: z.coerce.date().optional().nullable(),
      })
    )
    .min(1),
});
