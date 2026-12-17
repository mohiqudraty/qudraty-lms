'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentSession } from '@/lib/auth';
import { okResponse, toErrorResult, type ApiEnvelope } from '@/lib/errors';
import {
  acceptWorkspaceInvitation,
  createWorkspace,
  inviteWorkspaceMember,
  switchActiveWorkspace,
  updateWorkspaceMemberRole,
  updateWorkspaceSettings,
} from './service';

export async function createWorkspaceAction(
  input: unknown
): Promise<ApiEnvelope<{ workspaceId: string; slug: string }>> {
  try {
    const session = await getCurrentSession();
    const ws = await createWorkspace(session, input);
    revalidatePath('/workspace');
    return okResponse({ workspaceId: ws.id, slug: ws.slug });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function switchWorkspaceAction(
  input: unknown
): Promise<ApiEnvelope<{ activeWorkspaceId: string; workspaceName: string }>> {
  try {
    const session = await getCurrentSession();
    const result = await switchActiveWorkspace(session, input);
    revalidatePath('/workspace');
    return okResponse(result);
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function updateWorkspaceSettingsAction(
  input: unknown
): Promise<ApiEnvelope<{ workspaceId: string; name: string }>> {
  try {
    const session = await getCurrentSession();
    const ws = await updateWorkspaceSettings(session, input);
    revalidatePath('/workspace');
    return okResponse({ workspaceId: ws.id, name: ws.name });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function inviteWorkspaceMemberAction(
  input: unknown
): Promise<ApiEnvelope<{ invitationId: string; email: string; role: string }>> {
  try {
    const session = await getCurrentSession();
    const result = await inviteWorkspaceMember(session, input);
    revalidatePath('/workspace');
    return okResponse({
      invitationId: result.invitationId,
      email: result.email,
      role: result.role,
    });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function acceptWorkspaceInvitationAction(
  input: unknown
): Promise<ApiEnvelope<{ workspaceId: string; role: string }>> {
  try {
    const session = await getCurrentSession();
    const membership = await acceptWorkspaceInvitation(session, input);
    revalidatePath('/workspace');
    return okResponse({ workspaceId: membership.workspaceId, role: membership.role });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function updateWorkspaceMemberRoleAction(
  input: unknown
): Promise<ApiEnvelope<{ membershipId: string; role: string }>> {
  try {
    const session = await getCurrentSession();
    const updated = await updateWorkspaceMemberRole(session, input);
    revalidatePath('/workspace');
    return okResponse({ membershipId: updated.id, role: updated.role });
  } catch (err) {
    return toErrorResult(err).body;
  }
}
