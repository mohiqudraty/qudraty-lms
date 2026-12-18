import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth';
import { toErrorResult } from '@/lib/errors';
import { assertSameOrigin } from '@/lib/security';
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/modules/communication/service';

export async function GET(request: Request) {
  try {
    const actor = await getCurrentSession();
    if (!actor) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
    const data = await listUserNotifications(actor, { unreadOnly });
    return NextResponse.json(data);
  } catch (err) {
    const res = toErrorResult(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await getCurrentSession();
    if (!actor) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const body = (await request.json().catch(() => ({}))) as {
      notificationId?: string;
      markAll?: boolean;
    };
    if (body.markAll) {
      const result = await markAllNotificationsRead(actor);
      return NextResponse.json(result);
    }
    if (!body.notificationId) {
      return NextResponse.json({ error: 'notificationId or markAll is required.' }, { status: 400 });
    }
    const updated = await markNotificationRead(actor, body.notificationId);
    return NextResponse.json({ notification: updated });
  } catch (err) {
    const res = toErrorResult(err);
    return NextResponse.json(res.body, { status: res.status });
  }
}
