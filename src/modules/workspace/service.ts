import { db } from '@/lib/db';
import type { AuthenticatedSession } from '@/lib/auth';
import {
  assertCanAssignWorkspaceRole,
  requireAuth,
  requireWorkspacePermission,
} from '@/lib/authz';
import { generateOpaqueToken, hashToken } from '@/lib/crypto';
import { AppError } from '@/lib/errors';
import { parseOrThrow } from '@/lib/validation';
import { getEmailProvider } from '@/integrations/email/console-adapter';
import {
  acceptInvitationSchema,
  createWorkspaceSchema,
  inviteMemberSchema,
  switchWorkspaceSchema,
  updateMemberRoleSchema,
  updateWorkspaceSettingsSchema,
} from './schemas';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createWorkspace(session: AuthenticatedSession | null, rawInput: unknown) {
  const authed = requireAuth(session);
  const input = parseOrThrow(createWorkspaceSchema, rawInput);

  if (input.type === 'INDIVIDUAL') {
    const existingIndividual = await db.workspace.findFirst({
      where: { ownerId: authed.userId, type: 'INDIVIDUAL', deletedAt: null },
    });
    if (existingIndividual) {
      throw new AppError(
        'INVALID_STATE',
        'You already have an Individual Instructor Workspace.',
        409
      );
    }
  }

  const slugExists = await db.workspace.findUnique({ where: { slug: input.slug } });
  if (slugExists) {
    throw new AppError('INVALID_STATE', 'This workspace slug is already taken.', 409);
  }

  const workspace = await db.$transaction(async (tx) => {
    const created = await tx.workspace.create({
      data: {
        type: input.type,
        name: input.name,
        slug: input.slug,
        description: input.description ?? null,
        ownerId: authed.userId,
        memberships: {
          create: {
            userId: authed.userId,
            role: 'ACADEMY_OWNER',
            status: 'ACTIVE',
          },
        },
      },
    });

    await tx.authSession.update({
      where: { id: authed.sessionId },
      data: { activeWorkspaceId: created.id },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: created.id,
        action: 'WORKSPACE_CREATED',
        entityType: 'WORKSPACE',
        entityId: created.id,
        metadata: { type: created.type, slug: created.slug },
      },
    });

    return created;
  });

  return workspace;
}

export async function switchActiveWorkspace(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(switchWorkspaceSchema, rawInput);
  const { session: authed, membership } = requireWorkspacePermission(
    session,
    input.workspaceId,
    'workspace:view'
  );

  await db.authSession.update({
    where: { id: authed.sessionId },
    data: { activeWorkspaceId: membership.workspaceId },
  });

  return { activeWorkspaceId: membership.workspaceId, workspaceName: membership.workspaceName };
}

export async function updateWorkspaceSettings(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(updateWorkspaceSettingsSchema, rawInput);
  const { session: authed } = requireWorkspacePermission(
    session,
    input.workspaceId,
    'workspace:settings:edit'
  );

  const updated = await db.$transaction(async (tx) => {
    const ws = await tx.workspace.update({
      where: { id: input.workspaceId },
      data: {
        name: input.name,
        description: input.description ?? null,
        logoUrl: input.logoUrl || null,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: ws.id,
        action: 'WORKSPACE_SETTINGS_UPDATED',
        entityType: 'WORKSPACE',
        entityId: ws.id,
      },
    });

    return ws;
  });

  return updated;
}

export async function inviteWorkspaceMember(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(inviteMemberSchema, rawInput);
  const { session: authed, membership } = requireWorkspacePermission(
    session,
    input.workspaceId,
    'workspace:member:invite'
  );

  if (membership.workspaceType !== 'ACADEMY') {
    throw new AppError(
      'INVALID_STATE',
      'Inviting team members is only supported for Academy Workspaces.',
      409
    );
  }

  assertCanAssignWorkspaceRole(membership.role, input.role);

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

  const invitation = await db.$transaction(async (tx) => {
    const created = await tx.workspaceInvitation.create({
      data: {
        workspaceId: input.workspaceId,
        email: input.email,
        role: input.role,
        permissions: input.role === 'ACADEMY_STAFF' ? input.permissions : [],
        tokenHash,
        invitedById: authed.userId,
        expiresAt,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: input.workspaceId,
        action: 'WORKSPACE_MEMBER_INVITED',
        entityType: 'WORKSPACE_INVITATION',
        entityId: created.id,
        metadata: { email: input.email, role: input.role },
      },
    });

    return created;
  });

  const emailProvider = getEmailProvider();
  await emailProvider.sendTransactional({
    to: input.email,
    subject: `You are invited to join ${membership.workspaceName} on Qudraty LMS`,
    html: `<p>Accept your ${input.role} invitation with token: ${rawToken}</p>`,
  });

  return {
    invitationId: invitation.id,
    email: invitation.email,
    role: invitation.role,
    expiresAt: invitation.expiresAt,
    invitationToken: rawToken,
  };
}

export async function acceptWorkspaceInvitation(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const authed = requireAuth(session);
  const input = parseOrThrow(acceptInvitationSchema, rawInput);
  const tokenHash = hashToken(input.token);

  const invitation = await db.workspaceInvitation.findUnique({
    where: { tokenHash },
    include: { workspace: true },
  });

  if (
    !invitation ||
    invitation.revokedAt !== null ||
    invitation.acceptedAt !== null ||
    invitation.expiresAt.getTime() <= Date.now() ||
    invitation.workspace.deletedAt !== null
  ) {
    throw new AppError('BAD_REQUEST', 'Invitation is invalid, revoked, or expired.', 400);
  }

  if (invitation.email.toLowerCase() !== authed.email.toLowerCase()) {
    throw new AppError(
      'FORBIDDEN',
      'This invitation was issued to a different email address.',
      403
    );
  }

  // Defense-in-depth: never accept an owner role via invitation
  if (invitation.role === 'ACADEMY_OWNER') {
    throw new AppError('FORBIDDEN', 'Invalid invitation role.', 403);
  }

  const membership = await db.$transaction(async (tx) => {
    const upserted = await tx.workspaceMembership.upsert({
      where: {
        workspaceId_userId: {
          workspaceId: invitation.workspaceId,
          userId: authed.userId,
        },
      },
      update: {
        role: invitation.role,
        status: 'ACTIVE',
      },
      create: {
        workspaceId: invitation.workspaceId,
        userId: authed.userId,
        role: invitation.role,
        status: 'ACTIVE',
      },
    });

    await tx.workspaceStaffPermission.deleteMany({
      where: { membershipId: upserted.id },
    });

    if (invitation.role === 'ACADEMY_STAFF' && invitation.permissions.length > 0) {
      await tx.workspaceStaffPermission.createMany({
        data: invitation.permissions.map((permission) => ({
          membershipId: upserted.id,
          permission,
        })),
      });
    }

    await tx.workspaceInvitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date() },
    });

    await tx.authSession.update({
      where: { id: authed.sessionId },
      data: { activeWorkspaceId: invitation.workspaceId },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: invitation.workspaceId,
        action: 'WORKSPACE_INVITATION_ACCEPTED',
        entityType: 'WORKSPACE_MEMBERSHIP',
        entityId: upserted.id,
        metadata: { role: invitation.role },
      },
    });

    return upserted;
  });

  return membership;
}

export async function updateWorkspaceMemberRole(
  session: AuthenticatedSession | null,
  rawInput: unknown
) {
  const input = parseOrThrow(updateMemberRoleSchema, rawInput);
  const { session: authed, membership: actorMembership } = requireWorkspacePermission(
    session,
    input.workspaceId,
    'workspace:member:manage'
  );

  const target = await db.workspaceMembership.findFirst({
    where: { id: input.membershipId, workspaceId: input.workspaceId },
  });

  if (!target) {
    throw new AppError('NOT_FOUND', 'Workspace member not found.', 404);
  }

  assertCanAssignWorkspaceRole(actorMembership.role, input.role, target.role);

  const updated = await db.$transaction(async (tx) => {
    const member = await tx.workspaceMembership.update({
      where: { id: target.id },
      data: { role: input.role },
    });

    await tx.workspaceStaffPermission.deleteMany({
      where: { membershipId: target.id },
    });

    if (input.role === 'ACADEMY_STAFF' && input.permissions.length > 0) {
      await tx.workspaceStaffPermission.createMany({
        data: input.permissions.map((permission) => ({
          membershipId: target.id,
          permission,
        })),
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: authed.userId,
        workspaceId: input.workspaceId,
        action: 'WORKSPACE_MEMBER_ROLE_UPDATED',
        entityType: 'WORKSPACE_MEMBERSHIP',
        entityId: target.id,
        metadata: { previousRole: target.role, nextRole: input.role },
      },
    });

    return member;
  });

  return updated;
}

export async function getWorkspaceDetailsForMember(
  session: AuthenticatedSession | null,
  workspaceId: string
) {
  requireWorkspacePermission(session, workspaceId, 'workspace:view');

  const workspace = await db.workspace.findFirst({
    where: { id: workspaceId, deletedAt: null },
    include: {
      memberships: {
        where: { status: 'ACTIVE' },
        include: {
          user: { select: { id: true, fullName: true, email: true } },
          permissions: true,
        },
        orderBy: { createdAt: 'asc' },
      },
      invitations: {
        where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!workspace) {
    throw new AppError('NOT_FOUND', 'Workspace not found.', 404);
  }

  return workspace;
}
