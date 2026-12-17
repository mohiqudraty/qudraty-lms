import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { okResponse, toErrorResult } from '@/lib/errors';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json(
      okResponse({
        status: 'ok',
        service: 'qudraty-lms',
        db: 'connected',
        timestamp: new Date().toISOString(),
      }),
      { status: 200 }
    );
  } catch (err) {
    logger.error('Health check failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    const { status, body } = toErrorResult(err);
    return NextResponse.json(body, { status });
  }
}
