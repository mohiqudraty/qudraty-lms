'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { registerAction } from '@/modules/identity/actions';

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const res = await registerAction({ fullName, email, password, timezone: 'UTC' });
    setPending(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    router.push('/workspace');
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">Create your Qudraty account</CardTitle>
          <CardDescription>
            One unified account supports Student, Instructor, Academy &amp; Admin roles.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-md border border-[#B91C1C]/30 bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
              >
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              <label htmlFor="fullName" className="text-xs font-semibold text-[#0F172A]">
                Full Name
              </label>
              <Input
                id="fullName"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Amina Chowdhury"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="text-xs font-semibold text-[#0F172A]">
                Email
              </label>
              <Input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="amina@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="text-xs font-semibold text-[#0F172A]">
                Password (min 8 characters)
              </label>
              <Input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>
          <div className="mt-4 text-center text-xs text-[#64748B]">
            <Link href="/login" className="text-[#2563EB] hover:underline">
              Already have an account? Sign In
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
