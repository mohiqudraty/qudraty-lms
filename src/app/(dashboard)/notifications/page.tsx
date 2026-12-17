import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/modules/communication/actions';
import { listUserNotifications } from '@/modules/communication/service';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const actor = await getCurrentSession();
  if (!actor) redirect('/login');
  const { items, unreadCount } = await listUserNotifications(actor, { limit: 50 });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Notifications</h1>
          <p className="text-sm text-[#64748B]">
            Stay updated on enrollments, payments, live classes, grades, announcements, and certificates.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={unreadCount > 0 ? 'brand' : 'default'}>{unreadCount} Unread</Badge>
          {unreadCount > 0 && (
            <form action={markAllNotificationsReadAction}>
              <Button type="submit" size="sm" variant="secondary">
                Mark All Read
              </Button>
            </form>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Inbox</CardTitle>
          <CardDescription>Showing your latest {items.length} notifications.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#64748B]">No notifications yet.</p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4 ${
                  item.readAt ? 'border-[#E2E8F0] bg-white' : 'border-indigo-200 bg-indigo-50/40'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="default">{item.type}</Badge>
                    <Badge variant="brand">{item.channel}</Badge>
                    {!item.readAt && <Badge variant="warning">New</Badge>}
                  </div>
                  <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                  <p className="text-sm text-[#475569]">{item.body}</p>
                  <p className="text-xs text-[#94A3B8]">
                    {item.createdAt.toISOString().replace('T', ' ').slice(0, 16)} UTC
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {item.actionUrl && (
                    <Button size="sm" variant="secondary" asChild>
                      <Link href={item.actionUrl}>Open</Link>
                    </Button>
                  )}
                  {!item.readAt && (
                    <form action={markNotificationReadAction}>
                      <input type="hidden" name="notificationId" value={item.id} />
                      <Button type="submit" size="sm" variant="ghost">
                        Mark Read
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
