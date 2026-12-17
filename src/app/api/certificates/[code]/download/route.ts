import { NextResponse } from 'next/server';
import { verifyCertificateByCode } from '@/modules/assessment/service';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cert = await verifyCertificateByCode(code);
  if (!cert) {
    return NextResponse.json({ ok: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, { status: 404 });
  }

  const issuedDate = cert.issuedAt.toISOString().slice(0, 10);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700" viewBox="0 0 1000 700">
  <rect width="1000" height="700" fill="#F8FAFC"/>
  <rect x="32" y="32" width="936" height="636" rx="16" fill="#FFFFFF" stroke="#1E3A5F" stroke-width="6"/>
  <rect x="48" y="48" width="904" height="604" rx="10" fill="none" stroke="#CBD5E1" stroke-width="1.5"/>
  <text x="500" y="130" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="#1E3A5F" letter-spacing="4">QUDRATY LMS · CERTIFICATE OF COMPLETION</text>
  <text x="500" y="210" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#475569">This certifies that</text>
  <text x="500" y="280" text-anchor="middle" font-family="sans-serif" font-size="44" font-weight="700" fill="#0F172A">${escapeXml(cert.studentNameSnapshot)}</text>
  <text x="500" y="350" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#475569">has successfully completed the course</text>
  <text x="500" y="415" text-anchor="middle" font-family="sans-serif" font-size="30" font-weight="700" fill="#1E3A5F">${escapeXml(cert.courseTitleSnapshot)}</text>
  <text x="500" y="485" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#475569">Issued by ${escapeXml(cert.issuerNameSnapshot)} on ${issuedDate}</text>
  <text x="500" y="590" text-anchor="middle" font-family="monospace" font-size="15" fill="#047857">Verification ID: ${escapeXml(cert.verificationCode)} · Template: ${escapeXml(cert.templateKey)}</text>
</svg>`;

  return new NextResponse(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Disposition': `attachment; filename="qudraty-certificate-${cert.verificationCode}.svg"`,
    },
  });
}
