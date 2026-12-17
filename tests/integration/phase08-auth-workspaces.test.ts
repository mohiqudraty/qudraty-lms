import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';

try {
  process.loadEnvFile?.('.env');
} catch {
  // .env optional when env vars are already injected
}
import { createSessionRecord, resolveSessionByRawToken } from '@/lib/auth';
import { requireWorkspacePermission } from '@/lib/authz';
import { AppError } from '@/lib/errors';
import {
  loginUser,
  registerUser,
  requestPasswordReset,
  resetUserPassword,
  updateAccountStatus,
  verifyUserEmail,
} from '@/modules/identity/service';
import {
  acceptWorkspaceInvitation,
  createWorkspace,
  inviteWorkspaceMember,
  switchActiveWorkspace,
  updateWorkspaceSettings,
} from '@/modules/workspace/service';

const runSuffix = `p8-${Date.now()}`;
const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];

afterAll(async () => {
  if (createdWorkspaceIds.length > 0) {
    await db.workspace.deleteMany({ where: { id: { in: createdWorkspaceIds } } });
  }
  if (createdUserIds.length > 0) {
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await db.$disconnect();
});

describe('Phase 08 Integration — Auth, Sessions, Account Status & Multi-Workspace RBAC', () => {
  it('supports registration, email verification, password reset (revoking prior sessions), and session expiry', async () => {
    const email = `student_${runSuffix}@qudraty.test`;
    const reg = await registerUser({
      fullName: 'Amina Test',
      email,
      password: 'Password123!',
      timezone: 'Asia/Dhaka',
    });
    createdUserIds.push(reg.user.id);

    // Active session resolves with STUDENT platform role
    const activeSession = await resolveSessionByRawToken(reg.session.rawToken);
    expect(activeSession?.email).toBe(email);
    expect(activeSession?.platformRoles).toContain('STUDENT');

    // Verify email works once and blocks token reuse
    const verified = await verifyUserEmail({ token: reg.verificationToken });
    expect(verified.verified).toBe(true);
    await expect(verifyUserEmail({ token: reg.verificationToken })).rejects.toThrow(AppError);

    // Expired session returns null
    const expired = await createSessionRecord({ userId: reg.user.id, ttlMs: -1000 });
    expect(await resolveSessionByRawToken(expired.rawToken)).toBeNull();

    // Password reset updates password and revokes prior session
    const resetReq = await requestPasswordReset({ email });
    expect(resetReq.resetToken).toBeTruthy();
    await resetUserPassword({ token: resetReq.resetToken, newPassword: 'NewPassword456!' });

    // Prior session must now be revoked
    expect(await resolveSessionByRawToken(reg.session.rawToken)).toBeNull();

    // Old password fails, new password succeeds
    await expect(loginUser({ email, password: 'Password123!' })).rejects.toThrow(AppError);
    const relogin = await loginUser({ email, password: 'NewPassword456!' });
    expect(relogin.user.id).toBe(reg.user.id);
  });

  it('enforces multi-workspace creation, invitations, switching, cross-workspace isolation, and anti-escalation', async () => {
    const ownerEmail = `owner_${runSuffix}@qudraty.test`;
    const memberEmail = `member_${runSuffix}@qudraty.test`;
    const outsiderEmail = `outsider_${runSuffix}@qudraty.test`;

    const ownerReg = await registerUser({
      fullName: 'Farhana Owner',
      email: ownerEmail,
      password: 'Password123!',
    });
    const memberReg = await registerUser({
      fullName: 'Nadia Member',
      email: memberEmail,
      password: 'Password123!',
    });
    const outsiderReg = await registerUser({
      fullName: 'Outsider User',
      email: outsiderEmail,
      password: 'Password123!',
    });
    createdUserIds.push(ownerReg.user.id, memberReg.user.id, outsiderReg.user.id);

    let ownerSession = await resolveSessionByRawToken(ownerReg.session.rawToken);
    const outsiderSession = await resolveSessionByRawToken(outsiderReg.session.rawToken);

    // Owner creates Individual Workspace and Academy Workspace
    const indivWs = await createWorkspace(ownerSession, {
      type: 'INDIVIDUAL',
      name: 'Farhana Studio',
      slug: `farhana-studio-${runSuffix}`,
    });
    createdWorkspaceIds.push(indivWs.id);

    // Second Individual Workspace is blocked
    await expect(
      createWorkspace(ownerSession, {
        type: 'INDIVIDUAL',
        name: 'Duplicate Studio',
        slug: `dup-studio-${runSuffix}`,
      })
    ).rejects.toThrow(AppError);

    const academyWs = await createWorkspace(ownerSession, {
      type: 'ACADEMY',
      name: 'Apex Academy',
      slug: `apex-academy-${runSuffix}`,
    });
    createdWorkspaceIds.push(academyWs.id);

    // Refresh owner session to load both memberships
    ownerSession = await resolveSessionByRawToken(ownerReg.session.rawToken);
    expect(ownerSession?.memberships.length).toBe(2);

    // Switch active workspace back to Individual Studio
    const switched = await switchActiveWorkspace(ownerSession, { workspaceId: indivWs.id });
    expect(switched.activeWorkspaceId).toBe(indivWs.id);

    // Update Academy settings
    const updatedWs = await updateWorkspaceSettings(ownerSession, {
      workspaceId: academyWs.id,
      name: 'Apex Tech Academy',
      description: 'Verified multi-instructor academy',
    });
    expect(updatedWs.name).toBe('Apex Tech Academy');

    // Cross-workspace access denied for outsider
    expect(() =>
      requireWorkspacePermission(outsiderSession, academyWs.id, 'workspace:view')
    ).toThrow(/Cross-workspace access denied/i);

    // Privilege escalation: Owner cannot invite someone as ACADEMY_OWNER
    await expect(
      inviteWorkspaceMember(ownerSession, {
        workspaceId: academyWs.id,
        email: memberEmail,
        role: 'ACADEMY_OWNER',
      })
    ).rejects.toThrow(/Privilege escalation denied/i);

    // Valid invitation for member as ACADEMY_INSTRUCTOR
    const invite = await inviteWorkspaceMember(ownerSession, {
      workspaceId: academyWs.id,
      email: memberEmail,
      role: 'ACADEMY_INSTRUCTOR',
    });

    // Outsider cannot accept an invitation issued to memberEmail
    await expect(
      acceptWorkspaceInvitation(outsiderSession, { token: invite.invitationToken })
    ).rejects.toThrow(/different email address/i);

    // Invalid token rejected
    await expect(
      acceptWorkspaceInvitation(outsiderSession, { token: 'invalid_token_1234567890' })
    ).rejects.toThrow(AppError);

    // Member accepts invitation and joins Academy as ACADEMY_INSTRUCTOR
    const memberSessionBefore = await resolveSessionByRawToken(memberReg.session.rawToken);
    const membership = await acceptWorkspaceInvitation(memberSessionBefore, {
      token: invite.invitationToken,
    });
    expect(membership.role).toBe('ACADEMY_INSTRUCTOR');

    // Member (Instructor) cannot invite other members or edit workspace settings
    const memberSessionAfter = await resolveSessionByRawToken(memberReg.session.rawToken);
    await expect(
      inviteWorkspaceMember(memberSessionAfter, {
        workspaceId: academyWs.id,
        email: outsiderEmail,
        role: 'ACADEMY_STAFF',
      })
    ).rejects.toThrow(AppError);
  });

  it('enforces account suspension by Super Admin and revokes active sessions immediately', async () => {
    const adminEmail = `superadmin_${runSuffix}@qudraty.test`;
    const targetEmail = `target_${runSuffix}@qudraty.test`;

    const adminReg = await registerUser({
      fullName: 'Super Admin',
      email: adminEmail,
      password: 'Password123!',
    });
    const targetReg = await registerUser({
      fullName: 'Suspended User',
      email: targetEmail,
      password: 'Password123!',
    });
    createdUserIds.push(adminReg.user.id, targetReg.user.id);

    // Grant SUPER_ADMIN platform role in DB for test
    await db.userPlatformRole.create({
      data: { userId: adminReg.user.id, role: 'SUPER_ADMIN' },
    });

    const adminSession = await resolveSessionByRawToken(adminReg.session.rawToken);
    await updateAccountStatus(adminSession, {
      targetUserId: targetReg.user.id,
      status: 'SUSPENDED',
      reason: 'Policy violation test',
    });

    // Active session revoked -> returns null
    expect(await resolveSessionByRawToken(targetReg.session.rawToken)).toBeNull();
    // Subsequent login blocked with 403 FORBIDDEN
    await expect(loginUser({ email: targetEmail, password: 'Password123!' })).rejects.toThrow(
      /suspended/i
    );
  });
});
