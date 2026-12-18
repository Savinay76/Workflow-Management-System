import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleApiError, parseActorFromRequest } from '@/lib/api-helpers';
import { extractDraftWithGroq } from '@/lib/groq-extractor';
import { WorkflowError } from '@/lib/workflow';

const extractSchema = z.object({
  prompt: z.string().trim().min(5, 'Prompt must be at least 5 characters.').max(2000),
});

export async function POST(request: Request) {
  try {
    const actor = parseActorFromRequest(request);
    if (actor.role !== 'Creator') {
      throw new WorkflowError(
        'FORBIDDEN',
        'Only Creator actors can extract workflow drafts.',
        403,
      );
    }

    const body = await request.json();
    const { prompt } = extractSchema.parse(body);
    const draft = await extractDraftWithGroq(prompt);

    return NextResponse.json({ draft }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
