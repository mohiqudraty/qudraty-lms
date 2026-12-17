import { z } from 'zod';
import { ianaTimezoneSchema } from '@/lib/validation';

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email is required').transform((v) => v.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  timezone: ianaTimezoneSchema.optional().default('UTC'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Invalid verification token'),
});

export const requestPasswordResetSchema = z.object({
  email: z.string().trim().email('Valid email is required').transform((v) => v.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  avatarUrl: z
    .string()
    .trim()
    .url('Profile photo must be a valid URL')
    .or(z.literal(''))
    .optional(),
  phone: z.string().trim().max(32).optional(),
  contactEmail: z
    .string()
    .trim()
    .email('Contact email must be valid')
    .or(z.literal(''))
    .optional(),
  bio: z.string().trim().max(500).optional(),
  timezone: ianaTimezoneSchema.optional(),
});

export const updateAccountStatusSchema = z.object({
  targetUserId: z.string().min(1),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']),
  reason: z.string().trim().min(3).max(300),
});
