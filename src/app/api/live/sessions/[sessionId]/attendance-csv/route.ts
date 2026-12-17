import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth';
import { toErrorResult } from '@/lib/errors';
import { exportSessionAttendanceCsv } from '@/modules/learning/live-service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await context.params;
    const session = await getCurrentSession();
    const csv = await exportSessionAttendanceCsv(session, sessionId);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="attendance-${sessionId}.csv"`,
      },
    });
  } catch (err) {
    const { status, body } = toErrorResult(err);
    return NextResponse.json(body, { status });
  }
}
