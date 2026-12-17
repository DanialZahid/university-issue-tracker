'use server';

import { revalidatePath } from 'next/cache';
import {
  getNotificationFeed,
  markAllRead,
  markRead,
  archiveOne,
  archiveAllRead,
} from '@/db/notifications';
import { requireUser } from '@/utils/session';

// Polled by the bell (direct call, not a form action).
export async function fetchNotificationFeed() {
  const user = await requireUser();
  return getNotificationFeed(user.id);
}

export type NotificationActionState =
  { status: 'idle' } | { status: 'success' | 'error'; message: string };

function ok(message: string): NotificationActionState {
  return { status: 'success', message };
}

// Fire-and-forget: opening an item marks it read without blocking navigation.
export async function markNotificationRead(id: string) {
  const user = await requireUser();
  await markRead(user.id, id);
  revalidatePath('/notifications');
}

// Direct call: no fields to carry, so no form/useActionState wrapper (also
// used by the bell popover, which never wants a toast).
export async function markAllNotificationsReadNow() {
  const user = await requireUser();
  await markAllRead(user.id);
  revalidatePath('/notifications');
}

export async function archiveAllReadNotificationsNow() {
  const user = await requireUser();
  await archiveAllRead(user.id);
  revalidatePath('/notifications');
}

export async function archiveNotification(
  _prev: NotificationActionState,
  formData: FormData,
): Promise<NotificationActionState> {
  const user = await requireUser();
  const id = String(formData.get('id') ?? '');
  if (!id) return { status: 'error', message: 'Invalid request.' };
  await archiveOne(user.id, id);
  revalidatePath('/notifications');
  return ok('Archived.');
}
