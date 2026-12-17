import { redirect } from 'next/navigation';
import { getCurrentSession } from '@/lib/auth';
import { getWorkspaceDetailsForMember } from '@/modules/workspace/service';
import { WorkspaceManager } from '@/components/dashboard/WorkspaceManager';

export const dynamic = 'force-dynamic';

export default async function WorkspacePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect('/login');
  }

  let activeDetails = null;
  if (session.activeWorkspaceId) {
    const ws = await getWorkspaceDetailsForMember(session, session.activeWorkspaceId);
    activeDetails = {
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      type: ws.type,
      description: ws.description,
      members: ws.memberships.map((m) => ({
        id: m.id,
        fullName: m.user.fullName,
        email: m.user.email,
        role: m.role,
      })),
    };
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Multi-Workspace Management</h1>
        <p className="text-sm text-[#475569]">
          Manage your Individual Instructor Studio and Academy Workspaces with server-enforced RBAC.
        </p>
      </div>

      <WorkspaceManager
        activeWorkspaceId={session.activeWorkspaceId}
        memberships={session.memberships}
        activeWorkspaceDetails={activeDetails}
      />
    </div>
  );
}
