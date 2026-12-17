import { NextResponse } from 'next/server';
import { AppError, okResponse, toErrorResult } from '@/lib/errors';
import { getPublicCourseDetailsBySlug } from '@/modules/catalog/marketplace-service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const data = await getPublicCourseDetailsBySlug(slug);
    if (!data) {
      throw new AppError('NOT_FOUND', 'Published course not found.', 404);
    }
    return NextResponse.json(okResponse(data), { status: 200 });
  } catch (err) {
    const { status, body } = toErrorResult(err);
    return NextResponse.json(body, { status });
  }
}
