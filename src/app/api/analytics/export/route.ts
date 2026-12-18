import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth';
import { toErrorResult } from '@/lib/errors';
import { exportAnalyticsCsv } from '@/modules/analytics/service';

export async function GET(request: Request) {
  try {
    const actor = await getCurrentSession();
    if (!actor) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const url = new URL(request.url);
    const scope = (url.searchParams.get('scope') ?? 'student') as
      | 'student'
      | 'instructor'
      | 'academy'
      | 'platform';
    if (!['student', 'instructor', 'academy', 'platform'].includes(scope)) {
      return NextResponse.json({ error: 'Invalid analytics export scope.' }, { status: 400 });
    }

    const workspaceId = url.searchParams.get('workspaceId') ?? undefined;
    const dateFrom = url.searchParams.get('dateFrom') ?? undefined;
    const dateTo = url.searchParams.get('dateTo') ?? undefined;
    const courseId = url.searchParams.get('courseId') ?? undefined;
    const offeringId = url.searchParams.get('offeringId') ?? undefined;

    const { filename, csv } = await exportAnalyticsCsv(actor, {
      scope,
      workspaceId,
      filter: {
        ...(dateFrom ? { dateFrom } : {}),
        ...(dateTo ? { dateTo } : {}),
        ...(courseId ? { courseId } : {}),
        ...(offeringId ? { offeringId } : {}),
      },
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    const res = toErrorResult(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
