'use server';

import { z } from 'zod';
import { draftDescription } from '@/ai/draft';
import { AiRetryableError, isAiEnabled } from '@/ai/gemini';
import { DRAFT_NOTE_MIN, LIMITS } from '@/schemas/complaint';
import { requireUser } from '@/utils/session';

const inputSchema = z.object({
  title: z.string().trim().min(LIMITS.title.min).max(LIMITS.title.max),
  note: z.string().trim().min(DRAFT_NOTE_MIN).max(LIMITS.description.max),
  category: z.string().trim().max(60),
  location: z.string().trim().max(100),
});

export type DraftResult =
  { ok: true; draft: string } | { ok: false; message: string };

export async function createDescriptionDraft(
  input: z.input<typeof inputSchema>,
): Promise<DraftResult> {
  await requireUser();
  const parsed = inputSchema.safeParse(input);
  if (!isAiEnabled() || !parsed.success) {
    return { ok: false, message: 'A draft is not available right now.' };
  }
  try {
    return { ok: true, draft: await draftDescription(parsed.data) };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof AiRetryableError
          ? 'The drafting service is busy. Try again in a minute.'
          : 'A draft could not be written. Your text is unchanged.',
    };
  }
}
