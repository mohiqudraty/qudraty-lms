'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import {
  clearSessionCookie,
  getCurrentSession,
  SESSION_COOKIE_NAME,
  setSessionCookie,
} from '@/lib/auth';
import { okResponse, toErrorResult, type ApiEnvelope } from '@/lib/errors';
import {
  loginUser,
  logoutUser,
  registerUser,
  requestPasswordReset,
  resetUserPassword,
  updateUserProfile,
  verifyUserEmail,
} from './service';

export async function registerAction(
  input: unknown
): Promise<ApiEnvelope<{ userId: string; email: string }>> {
  try {
    const result = await registerUser(input);
    await setSessionCookie(result.session.rawToken, result.session.expiresAt);
    revalidatePath('/');
    return okResponse({ userId: result.user.id, email: result.user.email });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function loginAction(
  input: unknown
): Promise<ApiEnvelope<{ userId: string; email: string }>> {
  try {
    const result = await loginUser(input);
    await setSessionCookie(result.session.rawToken, result.session.expiresAt);
    revalidatePath('/');
    return okResponse({ userId: result.user.id, email: result.user.email });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function logoutAction(): Promise<ApiEnvelope<{ loggedOut: boolean }>> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    await logoutUser(rawToken);
    await clearSessionCookie();
    revalidatePath('/');
    return okResponse({ loggedOut: true });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function verifyEmailAction(
  input: unknown
): Promise<ApiEnvelope<{ verified: boolean }>> {
  try {
    const result = await verifyUserEmail(input);
    revalidatePath('/settings');
    return okResponse(result);
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function requestPasswordResetAction(
  input: unknown
): Promise<ApiEnvelope<{ sent: boolean }>> {
  try {
    await requestPasswordReset(input);
    return okResponse({ sent: true });
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function resetPasswordAction(
  input: unknown
): Promise<ApiEnvelope<{ reset: boolean }>> {
  try {
    const result = await resetUserPassword(input);
    return okResponse(result);
  } catch (err) {
    return toErrorResult(err).body;
  }
}

export async function updateProfileAction(input: unknown): Promise<ApiEnvelope<{ updated: boolean }>> {
  try {
    const session = await getCurrentSession();
    await updateUserProfile(session, input);
    revalidatePath('/settings');
    revalidatePath('/workspace');
    return okResponse({ updated: true });
  } catch (err) {
    return toErrorResult(err).body;
  }
}
