import { z } from 'zod';

const dateParamSchema = z.union([z.date(), z.string().min(1)]).pipe(z.coerce.date()).optional();

export const analyticsFilterSchema = z.object({
  dateFrom: dateParamSchema,
  dateTo: dateParamSchema,
  courseId: z.string().min(1).optional(),
  offeringId: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  noCache: z.boolean().default(false),
});

export type AnalyticsFilterInput = z.input<typeof analyticsFilterSchema>;
export type ParsedAnalyticsFilter = z.output<typeof analyticsFilterSchema>;
