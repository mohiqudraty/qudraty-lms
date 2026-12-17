import { ZodError } from 'zod';
import { logger } from './logger';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CAPACITY_EXHAUSTED'
  | 'SCHEDULE_CONFLICT'
  | 'DUPLICATE_ENROLLMENT'
  | 'INVALID_STATE'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface ErrorEnvelope {
  ok: false;
  error: {
    code: ErrorCode;
    message: string;
    fieldErrors?: Record<string, string[] | undefined>;
  };
}

export interface SuccessEnvelope<T> {
  ok: true;
  data: T;
  meta?: {
    page?: number;
    pageSize?: number;
    total?: number;
    hasNextPage?: boolean;
  };
}

export type ApiEnvelope<T> = SuccessEnvelope<T> | ErrorEnvelope;

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly fieldErrors?: Record<string, string[] | undefined>;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number,
    fieldErrors?: Record<string, string[] | undefined>
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.fieldErrors = fieldErrors;
  }
}

export function okResponse<T>(data: T, meta?: SuccessEnvelope<T>['meta']): SuccessEnvelope<T> {
  return meta ? { ok: true, data, meta } : { ok: true, data };
}

export function toErrorResult(err: unknown): { status: number; body: ErrorEnvelope } {
  if (err instanceof AppError) {
    return {
      status: err.statusCode,
      body: {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
        },
      },
    };
  }

  if (err instanceof ZodError) {
    return {
      status: 422,
      body: {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Input validation failed.',
          fieldErrors: err.flatten().fieldErrors,
        },
      },
    };
  }

  logger.error('Unhandled application error', {
    error: err instanceof Error ? err.message : String(err),
  });

  return {
    status: 500,
    body: {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      },
    },
  };
}
