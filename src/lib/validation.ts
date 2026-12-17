import { z } from 'zod';
import { AppError } from './errors';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const currencyCodeSchema = z
  .string()
  .length(3, 'Currency must be a 3-letter ISO-4217 code')
  .transform((v) => v.toUpperCase());

export const minorAmountSchema = z.number().int().min(0, 'Amount cannot be negative');

export const ianaTimezoneSchema = z
  .string()
  .min(1, 'Timezone is required')
  .refine(
    (tz) => {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Invalid IANA timezone identifier' }
  );

export function parseOrThrow<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  input: unknown
): z.infer<TSchema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(
      'VALIDATION_ERROR',
      'Input validation failed.',
      422,
      result.error.flatten().fieldErrors
    );
  }
  return result.data;
}
