'use server';

import { revalidatePath } from 'next/cache';
import type { ManageActionState } from '@/actions/manage';
import { createSavedReply, deleteSavedReply } from '@/db/saved-replies';
import {
  SAVED_REPLY_LIMIT,
  deleteSavedReplySchema,
  savedReplySchema,
} from '@/schemas/saved-reply';
import { requireManager } from '@/utils/session';

function refresh() {
  revalidatePath('/manage/complaints/[ticket]', 'page');
}

export async function saveReply(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = savedReplySchema.safeParse({
    title: String(formData.get('title') ?? ''),
    body: String(formData.get('body') ?? ''),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message: parsed.error.issues[0]?.message ?? 'Invalid request.',
    };
  }
  const outcome = await createSavedReply(user.id, parsed.data);
  if (outcome === 'limit') {
    return {
      status: 'error',
      message: `You can keep up to ${SAVED_REPLY_LIMIT} saved replies. Delete one first.`,
    };
  }
  refresh();
  return { status: 'success', message: 'Reply saved.' };
}

export async function removeSavedReply(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = deleteSavedReplySchema.safeParse({ id: formData.get('id') });
  if (!parsed.success) return { status: 'error', message: 'Invalid request.' };
  const outcome = await deleteSavedReply(user.id, parsed.data.id);
  if (outcome === 'not-found') {
    return { status: 'error', message: 'This reply no longer exists.' };
  }
  refresh();
  return { status: 'success', message: 'Reply deleted.' };
}
