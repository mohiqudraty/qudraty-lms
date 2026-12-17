import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ProfileForm } from '@/components/dashboard/ProfileForm';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect('/login');
  }

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      fullName: true,
      email: true,
      avatarUrl: true,
      phone: true,
      contactEmail: true,
      bio: true,
      timezone: true,
      emailVerified: true,
      status: true,
    },
  });

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Profile &amp; Account Settings</h1>
          <p className="text-sm text-[#475569]">Manage your identity, contact details, and timezone.</p>
        </div>
        <Badge variant={user.emailVerified ? 'success' : 'warning'}>
          {user.emailVerified ? 'Email Verified' : 'Email Unverified'}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
          <CardDescription>Account Status: {user.status}</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            initial={{
              fullName: user.fullName,
              avatarUrl: user.avatarUrl ?? '',
              phone: user.phone ?? '',
              contactEmail: user.contactEmail ?? user.email,
              bio: user.bio ?? '',
              timezone: user.timezone,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
