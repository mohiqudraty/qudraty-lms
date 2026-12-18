import { db } from '@/lib/db';
import {
  createSessionRecord,
  revokeAllUserSessions,
  revokeSessionByRawToken,
  type AuthenticatedSession,
} from '@/lib/auth';
import { requireAuth, requirePlatformRole } from '@/lib/authz';
import { generateOpaqueToken, hashPassword, hashToken, verifyPassword } from '@/lib/crypto';
import { AppError } from '@/lib/errors';
import { enforceRateLimit } from '@/lib/security';
import { parseOrThrow } from '@/lib/validation';
import { getEmailProvider } from '@/integrations/email/console-adapter';
import {
  loginSchema,
  registerSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  updateAccountStatusSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from './schemas';

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

export async function registerUser(rawInput: unknown) {
  const input = parseOrThrow(registerSchema, rawInput);

  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError('INVALID_STATE', 'An account with this email already exists.', 409);
  }

  const passwordHash = await hashPassword(input.password);
  const rawVerifyToken = generateOpaqueToken(32);
  const verifyTokenHash = hashToken(rawVerifyToken);

  const user = await db.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: input.email,
        fullName: input.fullName,
        passwordHash,
        timezone: input.timezone,
        status: 'ACTIVE',
        platformRoles: {
          create: { role: 'STUDENT' },
        },
        studentProfile: {
          create: {},
        },
      },
    });

    await tx.verificationToken.create({
      data: {
        userId: created.id,
        purpose: 'EMAIL_VERIFY',
        tokenHash: verifyTokenHash,
        expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: created.id,
        action: 'USER_REGISTERED',
        entityType: 'USER',
        entityId: created.id,
      },
    });

    return created;
  });

  const emailProvider = getEmailProvider();
  await emailProvider.sendTransactional({
    to: user.email,
    subject: 'Verify your Qudraty LMS email',
    html: `<p>Welcome to Qudraty LMS. Verify your email with token: ${rawVerifyToken}</p>`,
  });

  const session = await createSessionRecord({ userId: user.id });

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
    },
    session,
    // Returned only to service callers (used by integration tests / dev email adapter); never leaked on errors
    verificationToken: rawVerifyToken,
  };
}

export async function loginUser(rawInput: unknown) {
  const input = parseOrThrow(loginSchema, rawInput);
  enforceRateLimit({
    key: `auth:login:${input.email.toLowerCase()}`,
    maxRequests: 15,
    windowMs: 15 * 60 * 1000,
  });

  const user = await db.user.findUnique({
    where: { email: input.email },
    include: {
      memberships: {
        where: { status: 'ACTIVE', workspace: { deletedAt: null, isSuspended: false } },
        take: 1,
      },
    },
  });

  if (!user || !user.passwordHash) {
    throw new AppError('UNAUTHENTICATED', 'Invalid email or password.', 401);
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError('UNAUTHENTICATED', 'Invalid email or password.', 401);
  }

  if (user.status !== 'ACTIVE') {
    throw new AppError(
      'FORBIDDEN',
      `Account is ${user.status.toLowerCase()}. Please contact support.`,
      403
    );
  }

  const session = await createSessionRecord({
    userId: user.id,
    activeWorkspaceId: user.memberships[0]?.workspaceId ?? null,
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
    },
    session,
  };
}

export async function logoutUser(rawToken: string | undefined | null): Promise<void> {
  await revokeSessionByRawToken(rawToken);
}

export async function verifyUserEmail(rawInput: unknown) {
  const input = parseOrThrow(verifyEmailSchema, rawInput);
  const tokenHash = hashToken(input.token);

  const tokenRecord = await db.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (
    !tokenRecord ||
    tokenRecord.purpose !== 'EMAIL_VERIFY' ||
    tokenRecord.consumedAt !== null ||
    tokenRecord.expiresAt.getTime() <= Date.now()
  ) {
    throw new AppError('BAD_REQUEST', 'Verification token is invalid or expired.', 400);
  }

  await db.$transaction(async (tx) => {
    await tx.verificationToken.update({
      where: { id: tokenRecord.id },
      data: { consumedAt: new Date() },
    });
    await tx.user.update({
      where: { id: tokenRecord.userId },
      data: { emailVerified: new Date() },
    });
    await tx.auditLog.create({
      data: {
        actorId: tokenRecord.userId,
        action: 'EMAIL_VERIFIED',
        entityType: 'USER',
        entityId: tokenRecord.userId,
      },
    });
  });

  return { verified: true };
}

export async function requestPasswordReset(rawInput: unknown) {
  const input = parseOrThrow(requestPasswordResetSchema, rawInput);
  const user = await db.user.findUnique({ where: { email: input.email } });

  // Always return generic success to prevent email enumeration
  if (!user || user.status !== 'ACTIVE') {
    return { sent: true, resetToken: null as string | null };
  }

  const rawResetToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawResetToken);

  await db.verificationToken.create({
    data: {
      userId: user.id,
      purpose: 'PASSWORD_RESET',
      tokenHash,
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    },
  });

  const emailProvider = getEmailProvider();
  await emailProvider.sendTransactional({
    to: user.email,
    subject: 'Reset your Qudraty LMS password',
    html: `<p>Use this one-time token to reset your password: ${rawResetToken}</p>`,
  });

  return { sent: true, resetToken: rawResetToken };
}

export async function resetUserPassword(rawInput: unknown) {
  const input = parseOrThrow(resetPasswordSchema, rawInput);
  const tokenHash = hashToken(input.token);

  const tokenRecord = await db.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (
    !tokenRecord ||
    tokenRecord.purpose !== 'PASSWORD_RESET' ||
    tokenRecord.consumedAt !== null ||
    tokenRecord.expiresAt.getTime() <= Date.now()
  ) {
    throw new AppError('BAD_REQUEST', 'Password reset token is invalid or expired.', 400);
  }

  const newHash = await hashPassword(input.newPassword);

  await db.$transaction(async (tx) => {
    await tx.verificationToken.update({
      where: { id: tokenRecord.id },
      data: { consumedAt: new Date() },
    });
    await tx.user.update({
      where: { id: tokenRecord.userId },
      data: { passwordHash: newHash },
    });
    await tx.auditLog.create({
      data: {
        actorId: tokenRecord.userId,
        action: 'PASSWORD_RESET_COMPLETED',
        entityType: 'USER',
        entityId: tokenRecord.userId,
      },
    });
  });

  // Security: revoke all existing sessions so stolen sessions cannot persist after reset
  await revokeAllUserSessions(tokenRecord.userId);

  return { reset: true };
}

export async function updateUserProfile(session: AuthenticatedSession | null, rawInput: unknown) {
  const authed = requireAuth(session);
  const input = parseOrThrow(updateProfileSchema, rawInput);

  const updated = await db.user.update({
    where: { id: authed.userId },
    data: {
      fullName: input.fullName,
      avatarUrl: input.avatarUrl || null,
      phone: input.phone || null,
      contactEmail: input.contactEmail || null,
      bio: input.bio || null,
      ...(input.timezone ? { timezone: input.timezone } : {}),
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      avatarUrl: true,
      phone: true,
      contactEmail: true,
      bio: true,
      timezone: true,
    },
  });

  return updated;
}

export async function updateAccountStatus(session: AuthenticatedSession | null, rawInput: unknown) {
  const admin = requirePlatformRole(session, ['SUPER_ADMIN']);
  const input = parseOrThrow(updateAccountStatusSchema, rawInput);

  if (input.targetUserId === admin.userId && input.status !== 'ACTIVE') {
    throw new AppError('INVALID_STATE', 'Super Admin cannot suspend their own account.', 409);
  }

  const updated = await db.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: input.targetUserId },
      data: { status: input.status },
      select: { id: true, email: true, status: true },
    });

    await tx.auditLog.create({
      data: {
        actorId: admin.userId,
        action: 'ACCOUNT_STATUS_CHANGED',
        entityType: 'USER',
        entityId: user.id,
        metadata: { status: input.status, reason: input.reason },
      },
    });

    return user;
  });

  if (input.status !== 'ACTIVE') {
    await revokeAllUserSessions(input.targetUserId);
  }

  return updated;
}
