import { describe, expect, it } from 'vitest';
import { AppError, okResponse, toErrorResult } from '@/lib/errors';
import { cn } from '@/lib/utils';
import {
  currencyCodeSchema,
  ianaTimezoneSchema,
  minorAmountSchema,
  paginationQuerySchema,
  parseOrThrow,
} from '@/lib/validation';

describe('Foundation utilities', () => {
  it('merges Tailwind classes cleanly with cn()', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });

  it('builds canonical success and AppError envelopes', () => {
    const ok = okResponse({ status: 'ok' }, { page: 1, pageSize: 20 });
    expect(ok.ok).toBe(true);
    expect(ok.meta?.page).toBe(1);

    const err = new AppError('CAPACITY_EXHAUSTED', 'Offering is full.', 409);
    const result = toErrorResult(err);
    expect(result.status).toBe(409);
    expect(result.body.error.code).toBe('CAPACITY_EXHAUSTED');
  });

  it('validates pagination, currency, minor units, and IANA timezones', () => {
    expect(parseOrThrow(paginationQuerySchema, { page: '2', pageSize: '25' })).toEqual({
      page: 2,
      pageSize: 25,
    });
    expect(parseOrThrow(currencyCodeSchema, 'usd')).toBe('USD');
    expect(parseOrThrow(minorAmountSchema, 12000)).toBe(12000);
    expect(parseOrThrow(ianaTimezoneSchema, 'Asia/Dhaka')).toBe('Asia/Dhaka');

    expect(() => parseOrThrow(ianaTimezoneSchema, 'Mars/Olympus')).toThrow(AppError);
    expect(() => parseOrThrow(minorAmountSchema, -100)).toThrow(AppError);
  });
});
