export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { handleApiError, parseActorFromRequest } from '@/lib/api-helpers';
import { createRequestSchema, listRequestsQuerySchema } from '@/lib/schemas';
import { createDraftRequest, listRequests } from '@/lib/requests-service';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get('status') ?? undefined;
    const query = listRequestsQuerySchema.parse({ status: rawStatus });

    const requests = await listRequests(query.status);
    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = parseActorFromRequest(request);
    const body = await request.json();
    const input = createRequestSchema.parse(body);

    const created = await createDraftRequest(input, actor);
    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
