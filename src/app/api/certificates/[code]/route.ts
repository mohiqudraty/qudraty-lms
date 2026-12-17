import { NextResponse } from 'next/server';
import { AppError, okResponse, toErrorResult } from '@/lib/errors';
import { verifyCertificateByCode } from '@/modules/assessment/service';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const cert = await verifyCertificateByCode(code);
    if (!cert) {
      throw new AppError('NOT_FOUND', 'Certificate verification code not found.', 404);
    }
    return NextResponse.json(okResponse(cert), { status: 200 });
  } catch (err) {
    const { status, body } = toErrorResult(err);
    return NextResponse.json(body, { status });
  }
}
