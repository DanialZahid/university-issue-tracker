import 'server-only';
import { prisma } from '@/db/client';
import { UserRole, type NotificationType } from '@/generated/prisma/enums';

type NewNotification = {
  userId: string;
  type: NotificationType;
  message: string;
  complaintId?: string;
};

// Never throws: a notification is a side effect of the real action, and the
// real action (the status change, the forward, the new complaint) must still
// succeed even if this fails.
export async function notify(entries: NewNotification[]) {
  if (entries.length === 0) return;
  try {
    await prisma.notification.createMany({ data: entries });
  } catch (err) {
    console.error('Failed to create notifications', err);
  }
}

export function departmentHeadIds(departmentId: string) {
  return prisma.user
    .findMany({
      where: { role: UserRole.DEPARTMENT_HEAD, departmentId },
      select: { id: true },
    })
    .then((rows) => rows.map((r) => r.id));
}

export function superuserIds() {
  return prisma.user
    .findMany({
      where: { role: UserRole.SUPERUSER },
      select: { id: true },
    })
    .then((rows) => rows.map((r) => r.id));
}

const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  message: true,
  createdAt: true,
  readAt: true,
  complaint: { select: { ticketNumber: true } },
} as const;

export type NotificationRow = Awaited<
  ReturnType<typeof getNotificationFeed>
>['items'][number];

export async function getUnreadCount(userId: string) {
  return prisma.notification.count({
    where: { userId, archivedAt: null, readAt: null },
  });
}

// The bell popover: unread count plus the most recent items (read or not).
export async function getNotificationFeed(userId: string, take = 8) {
  const [unreadCount, items] = await Promise.all([
    getUnreadCount(userId),
    prisma.notification.findMany({
      where: { userId, archivedAt: null },
      orderBy: { createdAt: 'desc' },
      take,
      select: NOTIFICATION_SELECT,
    }),
  ]);
  return { unreadCount, items };
}

export type NotificationTab = 'inbox' | 'archived';

const PAGE_SIZE = 20;

export async function listNotifications(
  userId: string,
  tab: NotificationTab,
  page: number,
) {
  const where =
    tab === 'archived'
      ? { userId, archivedAt: { not: null } }
      : { userId, archivedAt: null };

  const [total, inboxCount, archivedCount, unreadCount, items] =
    await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, archivedAt: null } }),
      prisma.notification.count({
        where: { userId, archivedAt: { not: null } },
      }),
      prisma.notification.count({
        where: { userId, archivedAt: null, readAt: null },
      }),
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: NOTIFICATION_SELECT,
      }),
    ]);

  return { total, inboxCount, archivedCount, unreadCount, items };
}

export { PAGE_SIZE as NOTIFICATIONS_PAGE_SIZE };

export async function markRead(userId: string, id: string) {
  await prisma.notification.updateMany({
    where: { id, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

// Called when a submitter opens a complaint's own page, so the reply
// indicator in their list views clears without them having to use the bell.
export async function markReplyNotificationsRead(
  userId: string,
  complaintId: string,
) {
  await prisma.notification.updateMany({
    where: {
      userId,
      complaintId,
      type: { in: ['REPLY_ADDED', 'INFO_REQUESTED'] },
      readAt: null,
    },
    data: { readAt: new Date() },
  });
}

export async function markAllRead(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, archivedAt: null, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function archiveOne(userId: string, id: string) {
  await prisma.notification.updateMany({
    where: { id, userId, archivedAt: null },
    data: { archivedAt: new Date(), readAt: new Date() },
  });
}

export async function archiveAllRead(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, archivedAt: null, readAt: { not: null } },
    data: { archivedAt: new Date() },
  });
}
