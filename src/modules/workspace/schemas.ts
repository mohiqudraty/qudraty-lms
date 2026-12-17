import { z } from 'zod';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createWorkspaceSchema = z.object({
  type: z.enum(['INDIVIDUAL', 'ACADEMY']),
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(slugRegex, 'Slug must contain lowercase letters, numbers, and hyphens only'),
  description: z.string().trim().max(500).optional(),
});

export const updateWorkspaceSettingsSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  logoUrl: z.string().trim().url('Logo must be a valid URL').or(z.literal('')).optional(),
});

export const inviteMemberSchema = z.object({
  workspaceId: z.string().min(1),
  email: z.string().trim().email('Valid email is required').transform((v) => v.toLowerCase()),
  role: z.enum(['ACADEMY_OWNER', 'ACADEMY_ADMIN', 'ACADEMY_INSTRUCTOR', 'ACADEMY_STAFF']),
  permissions: z
    .array(
      z.enum([
        'MANAGE_SCHEDULES',
        'MANAGE_ROSTERS',
        'MANAGE_COURSES',
        'POST_ANNOUNCEMENTS',
        'VIEW_ANALYTICS',
      ])
    )
    .optional()
    .default([]),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, 'Invalid invitation token'),
});

export const switchWorkspaceSchema = z.object({
  workspaceId: z.string().min(1),
});

export const updateMemberRoleSchema = z.object({
  workspaceId: z.string().min(1),
  membershipId: z.string().min(1),
  role: z.enum(['ACADEMY_OWNER', 'ACADEMY_ADMIN', 'ACADEMY_INSTRUCTOR', 'ACADEMY_STAFF']),
  permissions: z
    .array(
      z.enum([
        'MANAGE_SCHEDULES',
        'MANAGE_ROSTERS',
        'MANAGE_COURSES',
        'POST_ANNOUNCEMENTS',
        'VIEW_ANALYTICS',
      ])
    )
    .optional()
    .default([]),
});
