'use server';

import { revalidatePath } from 'next/cache';
import { addAffectedVote } from '@/db/affected';
import { requireUser } from '@/utils/session';

export type VoteResult = { status: 'success' | 'error'; message: string };

const MESSAGES = {
  ok: { status: 'success', message: 'Your vote was counted.' },
  duplicate: {
    status: 'error',
    message: 'You have already voted on this issue.',
  },
  own: {
    status: 'error',
    message: 'You cannot vote on your own complaint.',
  },
  'not-found': {
    status: 'error',
    message: 'This issue is no longer open.',
  },
} as const satisfies Record<string, VoteResult>;

// Direct call from the board card; there are no other fields to carry.
export async function voteAffected(complaintId: string): Promise<VoteResult> {
  const user = await requireUser();
  if (!complaintId || complaintId.length > 40) {
    return { status: 'error', message: 'Invalid request.' };
  }
  const outcome = await addAffectedVote(user.id, complaintId);
  revalidatePath('/board');
  return MESSAGES[outcome];
}
