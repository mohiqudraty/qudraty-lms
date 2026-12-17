import { notFound } from 'next/navigation';
import { verifyCertificateByCode } from '@/modules/assessment/service';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function PublicCertificateVerifyPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cert = await verifyCertificateByCode(code);
  if (!cert) notFound();

  return (
    <div className="mx-auto max-w-2xl py-8">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <Badge variant="success">Verified Authentic Credential</Badge>
            <span className="font-mono text-xs font-semibold text-[#0F172A]">
              {cert.verificationCode}
            </span>
          </div>
          <CardTitle className="mt-3 text-2xl">{cert.courseTitleSnapshot}</CardTitle>
          <CardDescription>Issued by {cert.issuerNameSnapshot} via Qudraty LMS</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
            <p>
              <span className="text-[#64748B]">Recipient:</span>{' '}
              <strong className="text-[#0F172A]">{cert.studentNameSnapshot}</strong>
            </p>
            <p>
              <span className="text-[#64748B]">Completion Date:</span>{' '}
              <span className="font-mono">{cert.issuedAt.toISOString().slice(0, 10)}</span>
            </p>
            <p>
              <span className="text-[#64748B]">Template:</span>{' '}
              <span className="font-mono">{cert.templateKey}</span>
            </p>
          </div>
          <a
            href={`/api/certificates/${cert.verificationCode}/download`}
            className="inline-flex h-10 items-center rounded-md bg-[#1E3A5F] px-4 text-sm font-semibold text-white hover:bg-[#162C49]"
          >
            Download Certificate (SVG)
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
