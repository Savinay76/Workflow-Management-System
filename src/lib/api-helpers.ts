export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { actorSchema } from './schemas';
import type { ApiErrorPayload, User } from './types';
import { WorkflowError } from './workflow';

export function errorResponse(
  code: string,
  message: string,
  status: number,
  details?: Record<string, unknown>,
) {
  const payload: ApiErrorPayload = {
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  };
  return NextResponse.json(payload, { status });
}

export function parseActorFromRequest(request: Request): User {
  const rawUserId = request.headers.get('x-user-id') ?? '';
  const rawRole = request.headers.get('x-user-role') ?? '';

  const parsed = actorSchema.safeParse({
    userId: rawUserId,
    role: rawRole,
  });

  if (!parsed.success) {
    throw new WorkflowError(
      'FORBIDDEN',
      'Missing or invalid actor headers (x-user-id, x-user-role).',
      400,
      { issues: parsed.error.flatten().fieldErrors },
    );
  }

  return {
    id: parsed.data.userId,
    role: parsed.data.role,
  };
}

export function handleApiError(error: unknown) {
  if (error instanceof WorkflowError) {
    return errorResponse(
      error.code,
      error.message,
      error.statusCode,
      error.details,
    );
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'statusCode' in error &&
    typeof (error as { statusCode?: unknown }).statusCode === 'number'
  ) {
    const wf = error as WorkflowError;
    return errorResponse(wf.code, wf.message, wf.statusCode, wf.details);
  }

  if (error instanceof SyntaxError) {
    return errorResponse(
      'BAD_JSON',
      'Request body must be valid JSON.',
      400,
    );
  }

  if (error instanceof ZodError) {
    return errorResponse(
      'VALIDATION_ERROR',
      'Request payload validation failed.',
      400,
      { issues: error.flatten().fieldErrors },
    );
  }

  const errObj = error as { code?: string; message?: string; detail?: string };
  console.error('Unhandled API error:', {
    code: errObj?.code,
    message: errObj?.message,
    detail: errObj?.detail,
    error,
  });

  return errorResponse(
    'INTERNAL_ERROR',
    errObj?.message || 'An unexpected server error occurred.',
    500,
    errObj?.code ? { pgCode: errObj.code, detail: errObj.detail } : undefined,
  );
}