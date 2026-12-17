import { NextRequest, NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth';
import { okResponse, toErrorResult } from '@/lib/errors';
import { getProtectedResourceDownload } from '@/modules/learning/service';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ resourceId: string }> }
) {
  try {
    const { resourceId } = await context.params;
    const enrollmentId = request.nextUrl.searchParams.get('enrollmentId') ?? '';
    const session = await getCurrentSession();
    const data = await getProtectedResourceDownload(session, { resourceId, enrollmentId });
    return NextResponse.json(okResponse(data), { status: 200 });
  } catch (err) {
    const { status, body } = toErrorResult(err);
    return NextResponse.json(body, { status });
  }
}
