export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { handleApiError, parseActorFromRequest } from '@/lib/api-helpers';
import { transitionRequestSchema } from '@/lib/schemas';
import { transitionRequest } from '@/lib/requests-service';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = parseActorFromRequest(request);
    const { id } = await context.params;
    const body = await request.json();
    const { action } = transitionRequestSchema.parse(body);

    const updated = await transitionRequest(id, action, actor);
    return NextResponse.json({ request: updated });
  } catch (error) {
    return handleApiError(error);
  }
}