import { cookies } from 'next/headers';
import type {
  AccountStatus,
  PlatformRole,
  StaffPermission,
  WorkspaceRole,
  WorkspaceType,
} from '@prisma/client';
import { db } from './db';
import { generateOpaqueToken, hashToken } from './crypto';
import { AppError } from './errors';

export const SESSION_COOKIE_NAME = 'qudraty_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface SessionWorkspaceMembership {
  membershipId: string;
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  workspaceType: WorkspaceType;
  role: WorkspaceRole;
  staffPermissions: StaffPermission[];
}

export interface AuthenticatedSession {
  sessionId: string;
  userId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  timezone: string;
  status: AccountStatus;
  emailVerified: Date | null;
  activeWorkspaceId: string | null;
  platformRoles: PlatformRole[];
  memberships: SessionWorkspaceMembership[];
  expiresAt: Date;
}

export async function createSessionRecord(input: {
  userId: string;
  activeWorkspaceId?: string | null;
  userAgent?: string | null;
  ipAddress?: string | null;
  ttlMs?: number;
}): Promise<{ rawToken: string; expiresAt: Date; sessionId: string }> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + (input.ttlMs ?? SESSION_TTL_MS));

  const session = await db.authSession.create({
    data: {
      userId: input.userId,
      tokenHash,
      activeWorkspaceId: input.activeWorkspaceId ?? null,
      expiresAt,
      userAgent: input.userAgent ?? null,
      ipAddress: input.ipAddress ?? null,
    },
  });

  return { rawToken, expiresAt, sessionId: session.id };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function resolveSessionByRawToken(
  rawToken: string | undefined | null
): Promise<AuthenticatedSession | null> {
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const record = await db.authSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          platformRoles: true,
          memberships: {
            where: { status: 'ACTIVE', workspace: { deletedAt: null, isSuspended: false } },
            include: {
              workspace: true,
              permissions: true,
            },
          },
        },
      },
    },
  });

  if (!record) return null;
  if (record.revokedAt !== null) return null;
  if (record.expiresAt.getTime() <= Date.now()) return null;

  if (record.user.status !== 'ACTIVE') {
    throw new AppError(
      'FORBIDDEN',
      `Account is ${record.user.status.toLowerCase()}. Contact platform support.`,
      403
    );
  }

  const memberships: SessionWorkspaceMembership[] = record.user.memberships.map((m) => ({
    membershipId: m.id,
    workspaceId: m.workspaceId,
    workspaceName: m.workspace.name,
    workspaceSlug: m.workspace.slug,
    workspaceType: m.workspace.type,
    role: m.role,
    staffPermissions: m.permissions.map((p) => p.permission),
  }));

  const validActiveWorkspace =
    record.activeWorkspaceId && memberships.some((m) => m.workspaceId === record.activeWorkspaceId)
      ? record.activeWorkspaceId
      : (memberships[0]?.workspaceId ?? null);

  return {
    sessionId: record.id,
    userId: record.user.id,
    email: record.user.email,
    fullName: record.user.fullName,
    avatarUrl: record.user.avatarUrl,
    timezone: record.user.timezone,
    status: record.user.status,
    emailVerified: record.user.emailVerified,
    activeWorkspaceId: validActiveWorkspace,
    platformRoles: record.user.platformRoles.map((r) => r.role),
    memberships,
    expiresAt: record.expiresAt,
  };
}

export async function getCurrentSession(): Promise<AuthenticatedSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveSessionByRawToken(rawToken);
}

export async function revokeSessionByRawToken(rawToken: string | undefined | null): Promise<void> {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  await db.authSession.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await db.authSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
