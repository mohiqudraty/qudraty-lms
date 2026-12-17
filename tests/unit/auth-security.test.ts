import { describe, expect, it } from 'vitest';
import type { AuthenticatedSession } from '@/lib/auth';
import {
  assertCanAssignWorkspaceRole,
  requireAuth,
  requirePlatformRole,
  requireWorkspacePermission,
} from '@/lib/authz';
import { generateOpaqueToken, hashPassword, hashToken, verifyPassword } from '@/lib/crypto';
import { AppError } from '@/lib/errors';

function makeSession(overrides: Partial<AuthenticatedSession> = {}): AuthenticatedSession {
  return {
    sessionId: 'sess_1',
    userId: 'user_1',
    email: 'user@example.com',
    fullName: 'Test User',
    avatarUrl: null,
    timezone: 'UTC',
    status: 'ACTIVE',
    emailVerified: new Date(),
    activeWorkspaceId: 'ws_a',
    platformRoles: ['STUDENT'],
    memberships: [
      {
        membershipId: 'mem_a',
        workspaceId: 'ws_a',
        workspaceName: 'Academy A',
        workspaceSlug: 'academy-a',
        workspaceType: 'ACADEMY',
        role: 'ACADEMY_STAFF',
        staffPermissions: ['MANAGE_SCHEDULES'],
      },
    ],
    expiresAt: new Date(Date.now() + 60_000),
    ...overrides,
  };
}

describe('Crypto utilities', () => {
  it('hashes and verifies passwords with unique random salts', async () => {
    const h1 = await hashPassword('StrongPass123!');
    const h2 = await hashPassword('StrongPass123!');
    expect(h1).not.toBe(h2);
    expect(await verifyPassword('StrongPass123!', h1)).toBe(true);
    expect(await verifyPassword('WrongPass123!', h1)).toBe(false);
  });

  it('produces deterministic SHA-256 hashes for opaque tokens', () => {
    const token = generateOpaqueToken(32);
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toBe(token);
  });
});

describe('Server-side Authorization (RBAC + Workspace Isolation + Anti-Escalation)', () => {
  it('blocks unauthenticated requests (401)', () => {
    expect(() => requireAuth(null)).toThrowError(AppError);
    try {
      requireAuth(null);
    } catch (e) {
      expect((e as AppError).statusCode).toBe(401);
    }
  });

  it('blocks suspended accounts (403)', () => {
    const suspended = makeSession({ status: 'SUSPENDED' });
    expect(() => requireAuth(suspended)).toThrowError(AppError);
  });

  it('enforces platform roles separately from workspace roles', () => {
    const student = makeSession({ platformRoles: ['STUDENT'] });
    expect(() => requirePlatformRole(student, ['SUPER_ADMIN', 'FINANCE_ADMIN'])).toThrowError(
      AppError
    );

    const finance = makeSession({ platformRoles: ['STUDENT', 'FINANCE_ADMIN'] });
    expect(requirePlatformRole(finance, ['FINANCE_ADMIN']).userId).toBe('user_1');
  });

  it('blocks cross-workspace access (403)', () => {
    const session = makeSession();
    expect(() => requireWorkspacePermission(session, 'ws_b', 'workspace:view')).toThrowError(
      /Cross-workspace access denied/i
    );
  });

  it('enforces granular Academy Staff permission bundles', () => {
    const staff = makeSession();
    expect(requireWorkspacePermission(staff, 'ws_a', 'schedule:manage').membership.role).toBe(
      'ACADEMY_STAFF'
    );
    expect(() => requireWorkspacePermission(staff, 'ws_a', 'workspace:settings:edit')).toThrowError(
      AppError
    );
    expect(() => requireWorkspacePermission(staff, 'ws_a', 'workspace:member:invite')).toThrowError(
      AppError
    );
  });

  it('prevents privilege escalation on workspace role assignments', () => {
    // Nobody can assign ACADEMY_OWNER
    expect(() => assertCanAssignWorkspaceRole('ACADEMY_OWNER', 'ACADEMY_OWNER')).toThrowError(
      /Privilege escalation denied/i
    );
    expect(() => assertCanAssignWorkspaceRole('ACADEMY_ADMIN', 'ACADEMY_OWNER')).toThrowError(
      /Privilege escalation denied/i
    );
    // Admin cannot promote another Admin or modify an Owner
    expect(() => assertCanAssignWorkspaceRole('ACADEMY_ADMIN', 'ACADEMY_ADMIN')).toThrowError(
      /Privilege escalation denied/i
    );
    expect(() =>
      assertCanAssignWorkspaceRole('ACADEMY_ADMIN', 'ACADEMY_STAFF', 'ACADEMY_OWNER')
    ).toThrowError(/Privilege escalation denied/i);
    // Owner can assign Admin, Instructor, Staff
    expect(() => assertCanAssignWorkspaceRole('ACADEMY_OWNER', 'ACADEMY_ADMIN')).not.toThrow();
    expect(() => assertCanAssignWorkspaceRole('ACADEMY_ADMIN', 'ACADEMY_INSTRUCTOR')).not.toThrow();
  });
});
