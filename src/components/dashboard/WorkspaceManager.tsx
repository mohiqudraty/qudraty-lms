'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  acceptWorkspaceInvitationAction,
  createWorkspaceAction,
  inviteWorkspaceMemberAction,
  switchWorkspaceAction,
  updateWorkspaceSettingsAction,
} from '@/modules/workspace/actions';

interface WorkspaceManagerProps {
  activeWorkspaceId: string | null;
  memberships: {
    workspaceId: string;
    workspaceName: string;
    workspaceSlug: string;
    workspaceType: 'INDIVIDUAL' | 'ACADEMY';
    role: string;
  }[];
  activeWorkspaceDetails: {
    id: string;
    name: string;
    slug: string;
    type: 'INDIVIDUAL' | 'ACADEMY';
    description: string | null;
    members: { id: string; fullName: string; email: string; role: string }[];
  } | null;
}

export function WorkspaceManager({
  activeWorkspaceId,
  memberships,
  activeWorkspaceDetails,
}: WorkspaceManagerProps) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const [wsType, setWsType] = useState<'INDIVIDUAL' | 'ACADEMY'>('ACADEMY');
  const [wsName, setWsName] = useState('');
  const [wsSlug, setWsSlug] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'ACADEMY_ADMIN' | 'ACADEMY_INSTRUCTOR' | 'ACADEMY_STAFF'>(
    'ACADEMY_INSTRUCTOR'
  );
  const [acceptToken, setAcceptToken] = useState('');

  const [editName, setEditName] = useState(activeWorkspaceDetails?.name ?? '');
  const [editDesc, setEditDesc] = useState(activeWorkspaceDetails?.description ?? '');

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    const res = await createWorkspaceAction({ type: wsType, name: wsName, slug: wsSlug });
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: res.error.message });
      return;
    }
    setFeedback({ kind: 'ok', msg: `Workspace "${wsName}" created and activated.` });
    setWsName('');
    setWsSlug('');
    router.refresh();
  }

  async function handleSwitch(workspaceId: string) {
    const res = await switchWorkspaceAction({ workspaceId });
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: res.error.message });
      return;
    }
    setFeedback({ kind: 'ok', msg: `Switched active workspace to ${res.data.workspaceName}.` });
    router.refresh();
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspaceDetails) return;
    const res = await inviteWorkspaceMemberAction({
      workspaceId: activeWorkspaceDetails.id,
      email: inviteEmail,
      role: inviteRole,
      permissions: inviteRole === 'ACADEMY_STAFF' ? ['MANAGE_SCHEDULES', 'MANAGE_ROSTERS'] : [],
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: res.error.message });
      return;
    }
    setFeedback({ kind: 'ok', msg: `Invitation sent to ${res.data.email} as ${res.data.role}.` });
    setInviteEmail('');
    router.refresh();
  }

  async function handleAcceptInvite(e: React.FormEvent) {
    e.preventDefault();
    const res = await acceptWorkspaceInvitationAction({ token: acceptToken });
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: res.error.message });
      return;
    }
    setFeedback({ kind: 'ok', msg: `Joined workspace as ${res.data.role}.` });
    setAcceptToken('');
    router.refresh();
  }

  async function handleUpdateSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspaceDetails) return;
    const res = await updateWorkspaceSettingsAction({
      workspaceId: activeWorkspaceDetails.id,
      name: editName,
      description: editDesc,
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: res.error.message });
      return;
    }
    setFeedback({ kind: 'ok', msg: `Updated settings for ${res.data.name}.` });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-md border px-4 py-2.5 text-xs font-semibold ${
            feedback.kind === 'ok'
              ? 'border-[#047857]/30 bg-[#ECFDF5] text-[#047857]'
              : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Authorized Workspaces Switcher */}
      <Card>
        <CardHeader>
          <CardTitle>Your Authorized Workspaces ({memberships.length})</CardTitle>
          <CardDescription>
            Switch active workspace context. Your role is scoped independently per workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {memberships.length === 0 ? (
            <p className="text-sm text-[#64748B]">
              You do not belong to any workspace yet. Create an Individual Instructor Workspace,
              register an Academy, or accept an invitation below.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {memberships.map((m) => {
                const isActive = m.workspaceId === activeWorkspaceId;
                return (
                  <div
                    key={m.workspaceId}
                    className={`flex items-center justify-between rounded-lg border p-3.5 ${
                      isActive ? 'border-2 border-[#2563EB] bg-[#EFF6FF]' : 'border-[#E2E8F0] bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant={m.workspaceType === 'ACADEMY' ? 'brand' : 'default'}>
                          {m.workspaceType}
                        </Badge>
                        <Badge variant="success">{m.role}</Badge>
                      </div>
                      <p className="mt-1.5 text-sm font-bold">{m.workspaceName}</p>
                      <p className="font-mono text-xs text-[#64748B]">/{m.workspaceSlug}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={isActive ? 'secondary' : 'default'}
                      disabled={isActive}
                      onClick={() => handleSwitch(m.workspaceId)}
                    >
                      {isActive ? 'Active' : 'Switch'}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active Workspace Details, Settings & Invitations */}
      {activeWorkspaceDetails && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Workspace Settings — {activeWorkspaceDetails.name}</CardTitle>
              <CardDescription>Update workspace profile (requires Owner or Admin role).</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdateSettings} className="space-y-3">
                <Input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Workspace Name"
                />
                <Input
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Short description"
                />
                <Button type="submit" size="sm">
                  Save Workspace Settings
                </Button>
              </form>

              <h4 className="mt-6 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Active Members ({activeWorkspaceDetails.members.length})
              </h4>
              <ul className="mt-2 space-y-2">
                {activeWorkspaceDetails.members.map((mem) => (
                  <li
                    key={mem.id}
                    className="flex items-center justify-between rounded border border-[#E2E8F0] px-3 py-2 text-xs"
                  >
                    <span>
                      <strong>{mem.fullName}</strong> ({mem.email})
                    </span>
                    <Badge>{mem.role}</Badge>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {activeWorkspaceDetails.type === 'ACADEMY' && (
            <Card>
              <CardHeader>
                <CardTitle>Invite Academy Member</CardTitle>
                <CardDescription>
                  Send a secure, expiring invitation token (Owner/Admin only; Owner cannot be assigned).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleInvite} className="space-y-3">
                  <Input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="instructor@academy.edu"
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) =>
                      setInviteRole(
                        e.target.value as 'ACADEMY_ADMIN' | 'ACADEMY_INSTRUCTOR' | 'ACADEMY_STAFF'
                      )
                    }
                    className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
                  >
                    <option value="ACADEMY_INSTRUCTOR">Academy Instructor</option>
                    <option value="ACADEMY_STAFF">Academy Staff (Scoped Permissions)</option>
                    <option value="ACADEMY_ADMIN">Academy Administrator (Owner Only)</option>
                  </select>
                  <Button type="submit" size="sm">
                    Send Invitation
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Create New Workspace + Accept Invitation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Create Workspace</CardTitle>
            <CardDescription>Launch an Individual Instructor Studio or multi-instructor Academy.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateWorkspace} className="space-y-3">
              <select
                value={wsType}
                onChange={(e) => setWsType(e.target.value as 'INDIVIDUAL' | 'ACADEMY')}
                className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-sm"
              >
                <option value="ACADEMY">Academy Workspace</option>
                <option value="INDIVIDUAL">Individual Instructor Workspace</option>
              </select>
              <Input
                required
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                placeholder="e.g. Apex Tech Academy"
              />
              <Input
                required
                value={wsSlug}
                onChange={(e) => setWsSlug(e.target.value)}
                placeholder="e.g. apex-tech-academy"
              />
              <Button type="submit" size="sm">
                Create Workspace
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Join Academy via Invitation</CardTitle>
            <CardDescription>Paste an invitation token issued to your account email.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAcceptInvite} className="space-y-3">
              <Input
                required
                value={acceptToken}
                onChange={(e) => setAcceptToken(e.target.value)}
                placeholder="Invitation token"
              />
              <Button type="submit" variant="secondary" size="sm">
                Accept Invitation
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
