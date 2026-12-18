import { z } from 'zod';
import { REQUEST_STATUSES, USER_ROLES } from './types';

export const userRoleSchema = z.enum(USER_ROLES);
export const requestStatusSchema = z.enum(REQUEST_STATUSES);

export const actorSchema = z.object({
  userId: z.string().trim().min(1, 'Actor userId is required').max(120),
  role: userRoleSchema,
});

export const createRequestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(160, 'Title must be at most 160 characters'),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(4000, 'Description must be at most 4000 characters'),
});

export const transitionRequestSchema = z.object({
  action: z.enum(['SUBMIT', 'APPROVE', 'REJECT', 'CANCEL']),
});

export const listRequestsQuerySchema = z.object({
  status: requestStatusSchema.optional(),
});

export const extractDraftInputSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(10, 'Provide at least 10 characters to extract a draft')
    .max(4000, 'Prompt must be at most 4000 characters'),
});

export const extractedDraftSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(4000),
});

export type ActorInput = z.infer<typeof actorSchema>;
export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type TransitionRequestInput = z.infer<typeof transitionRequestSchema>;
export type ExtractDraftInput = z.infer<typeof extractDraftInputSchema>;
