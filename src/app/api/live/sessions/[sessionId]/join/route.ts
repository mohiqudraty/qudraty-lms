import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth';
import { okResponse, toErrorResult } from '@/lib/errors';
import { getAuthorizedMeetingAccess } from '@/modules/learning/live-service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await context.params;
    const session = await getCurrentSession();
    const access = await getAuthorizedMeetingAccess(session, sessionId);
    return NextResponse.json(okResponse(access), { status: 200 });
  } catch (err) {
    const { status, body } = toErrorResult(err);
    return NextResponse.json(body, { status });
  }
}
