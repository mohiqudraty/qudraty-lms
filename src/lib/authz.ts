import type { PlatformRole, StaffPermission, WorkspaceRole } from '@prisma/client';
import type { AuthenticatedSession, SessionWorkspaceMembership } from './auth';
import { AppError } from './errors';

export type WorkspaceAction =
  | 'workspace:view'
  | 'workspace:settings:edit'
  | 'workspace:member:invite'
  | 'workspace:member:manage'
  | 'workspace:payout:manage'
  | 'course:manage'
  | 'schedule:manage'
  | 'roster:manage'
  | 'announcement:post'
  | 'analytics:view';

const ROLE_DEFAULT_ACTIONS: Record<WorkspaceRole, WorkspaceAction[]> = {
  ACADEMY_OWNER: [
    'workspace:view',
    'workspace:settings:edit',
    'workspace:member:invite',
    'workspace:member:manage',
    'workspace:payout:manage',
    'course:manage',
    'schedule:manage',
    'roster:manage',
    'announcement:post',
    'analytics:view',
  ],
  ACADEMY_ADMIN: [
    'workspace:view',
    'workspace:settings:edit',
    'workspace:member:invite',
    'workspace:member:manage',
    'course:manage',
    'schedule:manage',
    'roster:manage',
    'announcement:post',
    'analytics:view',
  ],
  ACADEMY_INSTRUCTOR: ['workspace:view', 'course:manage', 'schedule:manage', 'roster:manage', 'announcement:post'],
  ACADEMY_STAFF: ['workspace:view'],
};

const STAFF_PERMISSION_MAP: Record<StaffPermission, WorkspaceAction> = {
  MANAGE_SCHEDULES: 'schedule:manage',
  MANAGE_ROSTERS: 'roster:manage',
  MANAGE_COURSES: 'course:manage',
  POST_ANNOUNCEMENTS: 'announcement:post',
  VIEW_ANALYTICS: 'analytics:view',
};

export function requireAuth(session: AuthenticatedSession | null): AuthenticatedSession {
  if (!session) {
    throw new AppError('UNAUTHENTICATED', 'Authentication is required.', 401);
  }
  if (session.status !== 'ACTIVE') {
    throw new AppError('FORBIDDEN', 'Account is not active.', 403);
  }
  return session;
}

export function hasPlatformRole(
  session: AuthenticatedSession,
  allowedRoles: readonly PlatformRole[]
): boolean {
  return session.platformRoles.some((r) => allowedRoles.includes(r));
}

export function requirePlatformRole(
  session: AuthenticatedSession | null,
  allowedRoles: readonly PlatformRole[]
): AuthenticatedSession {
  const authed = requireAuth(session);
  if (!hasPlatformRole(authed, allowedRoles)) {
    throw new AppError('FORBIDDEN', 'Insufficient platform permissions.', 403);
  }
  return authed;
}

export function requireWorkspacePermission(
  session: AuthenticatedSession | null,
  workspaceId: string,
  action: WorkspaceAction
): { session: AuthenticatedSession; membership: SessionWorkspaceMembership } {
  const authed = requireAuth(session);
  const membership = authed.memberships.find((m) => m.workspaceId === workspaceId);

  if (!membership) {
    throw new AppError(
      'FORBIDDEN',
      'Cross-workspace access denied: you are not an active member of this workspace.',
      403
    );
  }

  const allowedActions = new Set<WorkspaceAction>(ROLE_DEFAULT_ACTIONS[membership.role]);
  if (membership.role === 'ACADEMY_STAFF') {
    for (const perm of membership.staffPermissions) {
      allowedActions.add(STAFF_PERMISSION_MAP[perm]);
    }
  }

  if (!allowedActions.has(action)) {
    throw new AppError(
      'FORBIDDEN',
      `Workspace role ${membership.role} is not authorized for ${action}.`,
      403
    );
  }

  return { session: authed, membership };
}

export function assertCanAssignWorkspaceRole(
  actorRole: WorkspaceRole,
  targetRole: WorkspaceRole,
  existingTargetRole?: WorkspaceRole
): void {
  // Never allow inviting or promoting anyone to ACADEMY_OWNER via member management
  if (targetRole === 'ACADEMY_OWNER') {
    throw new AppError(
      'FORBIDDEN',
      'Privilege escalation denied: ACADEMY_OWNER cannot be assigned via invitations or role updates.',
      403
    );
  }

  // Nobody except ACADEMY_OWNER can modify an existing ACADEMY_OWNER
  if (existingTargetRole === 'ACADEMY_OWNER' && actorRole !== 'ACADEMY_OWNER') {
    throw new AppError(
      'FORBIDDEN',
      'Privilege escalation denied: only the Academy Owner can manage owner membership.',
      403
    );
  }

  // Only ACADEMY_OWNER or ACADEMY_ADMIN can manage members
  if (actorRole !== 'ACADEMY_OWNER' && actorRole !== 'ACADEMY_ADMIN') {
    throw new AppError('FORBIDDEN', 'Only Academy Owner or Administrator can manage members.', 403);
  }

  // ACADEMY_ADMIN cannot create/promote another ACADEMY_ADMIN if restricted to Owner?
  // Allow ACADEMY_OWNER to assign ACADEMY_ADMIN, INSTRUCTOR, STAFF; restrict ACADEMY_ADMIN to INSTRUCTOR & STAFF
  if (actorRole === 'ACADEMY_ADMIN' && targetRole === 'ACADEMY_ADMIN') {
    throw new AppError(
      'FORBIDDEN',
      'Privilege escalation denied: only Academy Owner can assign Academy Administrator role.',
      403
    );
  }
}
