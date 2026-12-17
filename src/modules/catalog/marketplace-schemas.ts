import { z } from 'zod';

export const marketplaceSearchSchema = z.object({
  q: z.string().trim().max(160).optional(),
  category: z.string().trim().max(120).optional(),
  subcategory: z.string().trim().max(120).optional(),
  instructorId: z.string().trim().optional(),
  academySlug: z.string().trim().max(120).optional(),
  deliveryMode: z
    .enum(['SELF_PACED', 'COHORT', 'GROUP_LIVE', 'ONE_TO_ONE', 'HYBRID'])
    .optional(),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced', 'All Levels']).optional(),
  language: z.string().trim().max(16).optional(),
  minPriceMinor: z.coerce.number().int().min(0).optional(),
  maxPriceMinor: z.coerce.number().int().min(0).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  availableOnly: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true')
    .optional(),
  startAfter: z.coerce.date().optional(),
  startBefore: z.coerce.date().optional(),
  sort: z.enum(['newest', 'rating_desc', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

export type MarketplaceSearchInput = z.input<typeof marketplaceSearchSchema>;

export const upsertReviewSchema = z.object({
  courseId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});
