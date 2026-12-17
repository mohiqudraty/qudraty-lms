import { z } from 'zod';
import { currencyCodeSchema, ianaTimezoneSchema, minorAmountSchema } from '@/lib/validation';

const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createOfferingSchema = z
  .object({
    courseId: z.string().min(1),
    instructorId: z.string().min(1).optional(),
    label: z.string().trim().min(2, 'Offering title must be at least 2 characters').max(160),
    description: z.string().trim().max(1000).optional().nullable(),
    deliveryMode: z.enum(['SELF_PACED', 'COHORT', 'GROUP_LIVE', 'ONE_TO_ONE', 'HYBRID']),
    priceMinor: minorAmountSchema,
    currency: currencyCodeSchema.default('USD'),
    maxCapacity: z.number().int().min(1).nullable().optional(),
    minEnrollment: z.number().int().min(1).nullable().optional(),
    waitlistEnabled: z.boolean().default(true),
    timezone: ianaTimezoneSchema.default('UTC'),
    refundPolicy: z.string().trim().max(500).optional().nullable(),
    enrollmentOpensAt: z.coerce.date().optional().nullable(),
    enrollmentClosesAt: z.coerce.date().optional().nullable(),
    startsAt: z.coerce.date().optional().nullable(),
    endsAt: z.coerce.date().optional().nullable(),
    batchName: z.string().trim().max(120).optional().nullable(),
    recurrenceRule: z.string().trim().max(300).optional().nullable(),
  })
  .superRefine((val, ctx) => {
    if (
      val.deliveryMode === 'GROUP_LIVE' ||
      val.deliveryMode === 'COHORT' ||
      val.deliveryMode === 'HYBRID'
    ) {
      if (val.maxCapacity === null || val.maxCapacity === undefined || val.maxCapacity < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['maxCapacity'],
          message: `${val.deliveryMode} requires a configurable maxCapacity of at least 2.`,
        });
      }
    }
    if (val.deliveryMode === 'ONE_TO_ONE' && val.maxCapacity !== undefined && val.maxCapacity !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxCapacity'],
        message: 'ONE_TO_ONE capacity must be 1 learner per booked slot.',
      });
    }
    if (val.startsAt && val.endsAt && val.endsAt <= val.startsAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endsAt'],
        message: 'End date must be after start date.',
      });
    }
  });

export const updateOfferingStatusSchema = z.object({
  offeringId: z.string().min(1),
  status: z.enum([
    'DRAFT',
    'SCHEDULED',
    'OPEN_FOR_ENROLLMENT',
    'FULL',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
    'ARCHIVED',
  ]),
});

export const createOneTimeSessionSchema = z
  .object({
    offeringId: z.string().min(1),
    title: z.string().trim().min(2).max(160),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    meetingJoinUrl: z.string().trim().url().optional().nullable(),
  })
  .refine((v) => v.endsAt > v.startsAt, {
    message: 'Session end time must be after start time.',
    path: ['endsAt'],
  });

export const generateRecurringSessionsSchema = z.object({
  offeringId: z.string().min(1),
  titlePrefix: z.string().trim().min(2).max(120).default('Live Class'),
  startDateIso: z.string().regex(isoDateRegex, 'Expected YYYY-MM-DD'),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1),
  startTimeLocal: z.string().regex(hhmmRegex, 'Expected HH:mm'),
  durationMinutes: z.number().int().min(15).max(480),
  timezone: ianaTimezoneSchema.default('UTC'),
  occurrencesCount: z.number().int().min(1).max(52),
  breakDatesIso: z.array(z.string().regex(isoDateRegex)).optional().default([]),
});

export const rescheduleSessionSchema = z
  .object({
    sessionId: z.string().min(1),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
  })
  .refine((v) => v.endsAt > v.startsAt, {
    message: 'New end time must be after start time.',
    path: ['endsAt'],
  });

export const cancelSessionSchema = z.object({
  sessionId: z.string().min(1),
});

export const createAvailabilitySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTimeLocal: z.string().regex(hhmmRegex, 'Expected HH:mm'),
  endTimeLocal: z.string().regex(hhmmRegex, 'Expected HH:mm'),
  timezone: ianaTimezoneSchema.default('UTC'),
});

export const generateSlotsSchema = z.object({
  availabilityId: z.string().min(1),
  fromDateIso: z.string().regex(isoDateRegex, 'Expected YYYY-MM-DD'),
  daysAhead: z.number().int().min(1).max(30).default(14),
  slotDurationMinutes: z.number().int().min(15).max(180).default(60),
});

export const reserveSeatSchema = z.object({
  offeringId: z.string().min(1),
  holdMinutes: z.number().int().min(1).max(60).default(15),
  confirmImmediately: z.boolean().default(false), // Phase 10 non-payment reservation/confirm mode
});

export const bookOneToOneSlotSchema = z.object({
  offeringId: z.string().min(1),
  bookingSlotId: z.string().min(1),
  confirmImmediately: z.boolean().default(true),
});

export const joinWaitlistSchema = z.object({
  offeringId: z.string().min(1),
});
