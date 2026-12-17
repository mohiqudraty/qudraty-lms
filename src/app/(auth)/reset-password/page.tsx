'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { requestPasswordResetAction, resetPasswordAction } from '@/modules/identity/actions';

export default function ResetPasswordPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await requestPasswordResetAction({ email });
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setMessage('If an active account exists for that email, a one-time reset token has been sent.');
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await resetPasswordAction({ token, newPassword });
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setMessage('Password updated and all prior sessions revoked. You may now sign in.');
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        {message && (
          <div className="rounded-md border border-[#047857]/30 bg-[#ECFDF5] px-3 py-2 text-xs font-medium text-[#047857]">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-md border border-[#B91C1C]/30 bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">1. Request Password Reset</CardTitle>
            <CardDescription>Enter your account email to receive a reset token.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRequest} className="space-y-3">
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
              <Button type="submit" className="w-full">
                Send Reset Token
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">2. Set New Password</CardTitle>
            <CardDescription>Confirm with your one-time token and new password.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConfirm} className="space-y-3">
              <Input
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="One-time reset token"
              />
              <Input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
              />
              <Button type="submit" variant="secondary" className="w-full">
                Reset Password
              </Button>
            </form>
            <div className="mt-4 text-center text-xs">
              <Link href="/login" className="text-[#2563EB] hover:underline">
                ← Back to Sign In
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
