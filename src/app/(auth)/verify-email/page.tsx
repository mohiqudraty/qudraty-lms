'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { verifyEmailAction } from '@/modules/identity/actions';

export default function VerifyEmailPage() {
  const [token, setToken] = useState('');
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await verifyEmailAction({ token });
    setPending(false);
    if (!res.ok) {
      setStatus({ kind: 'err', msg: res.error.message });
      return;
    }
    setStatus({ kind: 'ok', msg: 'Email verified successfully.' });
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">Verify your email</CardTitle>
          <CardDescription>Paste the verification token sent to your inbox.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {status && (
              <div
                className={`rounded-md border px-3 py-2 text-xs font-medium ${
                  status.kind === 'ok'
                    ? 'border-[#047857]/30 bg-[#ECFDF5] text-[#047857]'
                    : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]'
                }`}
              >
                {status.msg}
              </div>
            )}
            <Input
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Verification token"
            />
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? 'Verifying...' : 'Verify Email'}
            </Button>
          </form>
          <div className="mt-4 text-center text-xs">
            <Link href="/workspace" className="text-[#2563EB] hover:underline">
              Continue to Workspace
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
