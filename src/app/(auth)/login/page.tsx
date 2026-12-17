import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Badge variant="default" className="w-fit">
            Phase 08 Auth Shell
          </Badge>
          <CardTitle className="text-xl">Sign in to Qudraty LMS</CardTitle>
          <CardDescription>
            Authentication &amp; multi-workspace session management will be wired in Phase 08.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-semibold text-[#0F172A]">
              Email
            </label>
            <Input id="email" type="email" placeholder="you@example.com" disabled />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-xs font-semibold text-[#0F172A]">
              Password
            </label>
            <Input id="password" type="password" placeholder="••••••••" disabled />
          </div>
          <Button className="w-full" disabled>
            Sign In (Available in Phase 08)
          </Button>
          <div className="text-center text-xs text-[#64748B]">
            <Link href="/" className="text-[#2563EB] hover:underline">
              ← Back to Marketplace
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
