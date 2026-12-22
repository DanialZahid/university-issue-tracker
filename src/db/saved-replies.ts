import 'server-only';
import { prisma } from '@/db/client';
import { SAVED_REPLY_LIMIT } from '@/schemas/saved-reply';

export type SavedReplyOutcome = 'ok' | 'limit' | 'not-found';

// Saved replies are private to the manager who wrote them.
export function listSavedReplies(userId: string) {
  return prisma.savedReply.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, title: true, body: true },
  });
}

export async function createSavedReply(
  userId: string,
  data: { title: string; body: string },
): Promise<SavedReplyOutcome> {
  const count = await prisma.savedReply.count({ where: { userId } });
  if (count >= SAVED_REPLY_LIMIT) return 'limit';
  await prisma.savedReply.create({ data: { ...data, userId } });
  return 'ok';
}

export async function deleteSavedReply(
  userId: string,
  id: string,
): Promise<SavedReplyOutcome> {
  const { count } = await prisma.savedReply.deleteMany({
    where: { id, userId },
  });
  return count === 0 ? 'not-found' : 'ok';
}
