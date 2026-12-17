import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Badge variant="default" className="w-fit">
            Phase 08 Auth Shell
          </Badge>
          <CardTitle className="text-xl">Create your Qudraty account</CardTitle>
          <CardDescription>
            One unified account supports Student, Instructor, Academy &amp; Admin roles.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="name" className="text-xs font-semibold text-[#0F172A]">
              Full Name
            </label>
            <Input id="name" type="text" placeholder="Amina Chowdhury" disabled />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="text-xs font-semibold text-[#0F172A]">
              Email
            </label>
            <Input id="reg-email" type="email" placeholder="amina@example.com" disabled />
          </div>
          <Button className="w-full" disabled>
            Create Account (Available in Phase 08)
          </Button>
          <div className="text-center text-xs text-[#64748B]">
            <Link href="/login" className="text-[#2563EB] hover:underline">
              Already have an account? Sign In
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
