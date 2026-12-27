import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Archive, Bell, Inbox } from 'lucide-react';
import { listNotifications, NOTIFICATIONS_PAGE_SIZE } from '@/db/notifications';
import { EmptyState } from '@/ui/common/EmptyState';
import { LinkTabs } from '@/ui/common/LinkTabs';
import { PageNav } from '@/ui/common/PageNav';
import {
  ArchiveAllReadButton,
  MarkAllReadButton,
} from '@/ui/notifications/NotificationBulkActions';
import { NotificationItem } from '@/ui/notifications/NotificationItem';
import { PageHeader } from '@/ui/shared/layout';
import { requireUser } from '@/utils/session';
import { withQuery } from '@/utils/query';

export const metadata: Metadata = { title: 'Notifications' };

type Props = { searchParams: Promise<{ tab?: string; page?: string }> };

export default async function NotificationsPage({ searchParams }: Props) {
  const user = await requireUser();
  const raw = await searchParams;
  const tab = raw.tab === 'archived' ? 'archived' : 'inbox';
  const page = Math.max(1, Number.parseInt(raw.page ?? '1', 10) || 1);

  const { total, inboxCount, archivedCount, unreadCount, items } =
    await listNotifications(user.id, tab, page);
  const totalPages = Math.max(1, Math.ceil(total / NOTIFICATIONS_PAGE_SIZE));
  if (page > totalPages) {
    redirect(
      withQuery('/notifications', {
        tab: tab === 'archived' ? 'archived' : undefined,
        page: totalPages > 1 ? totalPages : undefined,
      }),
    );
  }

  return (
    <>
      <PageHeader
        icon={Bell}
        title='Notifications'
        description='Updates on the complaints you submitted or manage.'
        actions={
          tab === 'inbox' ? (
            <div className='flex gap-2'>
              {unreadCount > 0 && <MarkAllReadButton />}
              <ArchiveAllReadButton />
            </div>
          ) : undefined
        }
      />
      <div className='space-y-6'>
        <LinkTabs
          label='Notifications'
          tabs={[
            {
              href: withQuery('/notifications', { tab: undefined }),
              label: 'Inbox',
              icon: <Inbox />,
              count: inboxCount,
              active: tab === 'inbox',
            },
            {
              href: withQuery('/notifications', { tab: 'archived' }),
              label: 'Archived',
              icon: <Archive />,
              count: archivedCount,
              active: tab === 'archived',
            },
          ]}
        />
        {items.length === 0 ? (
          <EmptyState
            icon={tab === 'inbox' ? Inbox : Archive}
            title={
              tab === 'inbox' ? 'Nothing here yet' : 'No archived notifications'
            }
            description={
              tab === 'inbox'
                ? 'Updates on your complaints will show up here.'
                : 'Notifications you archive from the inbox land here.'
            }
          />
        ) : (
          <>
            <div className='space-y-2'>
              {items.map((item) => (
                <NotificationItem
                  key={item.id}
                  item={item}
                  archivable={tab === 'inbox'}
                />
              ))}
            </div>
            <PageNav
              page={page}
              totalPages={totalPages}
              basePath='/notifications'
              query={{ tab: tab === 'archived' ? 'archived' : undefined }}
            />
          </>
        )}
      </div>
    </>
  );
}
