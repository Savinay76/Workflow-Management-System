import { extractedDraftSchema } from './schemas';
import type { ExtractedDraft } from './types';
import { WorkflowError } from './workflow';

interface GroqChatResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

export async function extractDraftWithGroq(
  prompt: string,
): Promise<ExtractedDraft> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new WorkflowError(
      'FORBIDDEN',
      'GROQ_API_KEY is not configured on the server.',
      503,
    );
  }

  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';

  const response = await fetch(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You extract structured workflow request drafts from free-form text. Respond ONLY with a JSON object containing "title" (concise, <=160 chars) and "description" (clear, actionable summary). Do not include markdown fences.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
      }),
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new WorkflowError(
      'FORBIDDEN',
      `Groq extraction failed with status ${response.status}.`,
      502,
      { providerStatus: response.status, body: errText.slice(0, 300) },
    );
  }

  const data = (await response.json()) as GroqChatResponse;
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new WorkflowError(
      'FORBIDDEN',
      'Groq returned an empty extraction response.',
      502,
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(content);
  } catch {
    throw new WorkflowError(
      'FORBIDDEN',
      'Groq returned invalid JSON.',
      502,
    );
  }

  const validated = extractedDraftSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new WorkflowError(
      'FORBIDDEN',
      'Extracted draft failed schema validation.',
      422,
      { issues: validated.error.flatten().fieldErrors },
    );
  }

  return validated.data;
}
