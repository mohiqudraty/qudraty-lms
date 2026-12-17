import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { replyDirectMessageAction } from '@/modules/communication/actions';
import { listUserDirectMessageThreads } from '@/modules/communication/service';

export const dynamic = 'force-dynamic';

export default async function MessagesPage() {
  const actor = await getCurrentSession();
  if (!actor) redirect('/login');
  const threads = await listUserDirectMessageThreads(actor);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Messages</h1>
        <p className="text-sm text-[#64748B]">
          Direct conversations with your instructors, academy staff, and Qudraty LMS support.
        </p>
      </div>

      {threads.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-[#64748B]">
            No message threads yet. Enrolled students and instructors can start scoped conversations from course offerings or support.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {threads.map((thread) => {
            const other =
              thread.participantAId === actor.userId ? thread.participantB : thread.participantA;
            const latest = thread.messages[0];
            return (
              <Card key={thread.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">{thread.subject}</CardTitle>
                    <Badge variant="brand">{thread.contextType}</Badge>
                  </div>
                  <CardDescription>Conversation with {other.fullName}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {latest && (
                    <div className="rounded-md bg-[#F8FAFC] p-3 text-sm text-[#334155]">
                      <p>{latest.body}</p>
                      <p className="mt-1 text-xs text-[#94A3B8]">
                        {latest.createdAt.toISOString().replace('T', ' ').slice(0, 16)} UTC
                      </p>
                    </div>
                  )}
                  <form action={replyDirectMessageAction} className="flex gap-2">
                    <input type="hidden" name="threadId" value={thread.id} />
                    <input
                      name="body"
                      required
                      placeholder="Write a reply..."
                      className="flex-1 rounded-md border border-[#CBD5E1] px-3 py-1.5 text-sm"
                    />
                    <Button type="submit" size="sm">
                      Send
                    </Button>
                  </form>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
