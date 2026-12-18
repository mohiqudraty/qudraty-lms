import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth';
import { hasPlatformRole } from '@/lib/authz';
import { toErrorResult } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { processPendingJobs } from '@/modules/communication/service';

export const dynamic = 'force-dynamic';

function hasValidCronSecret(request: Request): boolean {
  const configured = process.env.CRON_SECRET;
  if (!configured || configured.length < 16) return false;
  const header = request.headers.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return false;
  const provided = header.slice('Bearer '.length);
  const a = Buffer.from(configured, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  try {
    const isCron = hasValidCronSecret(request);
    if (!isCron) {
      const session = await getCurrentSession();
      if (!session || !hasPlatformRole(session, ['SUPER_ADMIN'])) {
        return NextResponse.json({ error: 'Unauthorized job runner invocation.' }, { status: 401 });
      }
    }

    const result = await processPendingJobs({ limit: 50 });
    logger.info('Background job batch processed', { processed: result.processed });
    return NextResponse.json({ ok: true, data: result });
  } catch (err) {
    const res = toErrorResult(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function GET(request: Request) {
  return POST(request);
}
