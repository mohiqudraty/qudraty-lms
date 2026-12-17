import { NextRequest, NextResponse } from 'next/server';
import { okResponse, toErrorResult } from '@/lib/errors';
import { searchMarketplaceCourses } from '@/modules/catalog/marketplace-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const result = await searchMarketplaceCourses(params);
    return NextResponse.json(okResponse(result.items, result.meta), { status: 200 });
  } catch (err) {
    const { status, body } = toErrorResult(err);
    return NextResponse.json(body, { status });
  }
}
