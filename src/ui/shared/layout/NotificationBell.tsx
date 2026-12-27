'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, CheckCheck, Inbox } from 'lucide-react';
import {
  fetchNotificationFeed,
  markAllNotificationsReadNow,
  markNotificationRead,
} from '@/actions/notifications';
import type { NotificationRow } from '@/db/notifications';
import { NOTIFICATIONS_CHANGED } from '@/ui/notifications/changed-event';
import { Badge } from '@/ui/common/badge';
import { Button } from '@/ui/common/button';
import { Hint } from '@/ui/common/Hint';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/common/popover';
import { cn } from '@/utils/cn';
import { formatRecent } from '@/utils/date';
import { formatTicketNumber } from '@/utils/ticket';

const POLL_MS = 60_000;

function notificationHref(item: NotificationRow): string | null {
  if (!item.complaint) return null;
  return `/complaints/${formatTicketNumber(item.complaint.ticketNumber)}`;
}

function Row({
  item,
  onOpen,
}: {
  item: NotificationRow;
  onOpen: (id: string) => void;
}) {
  const href = notificationHref(item);
  const body = (
    <>
      <p
        className={cn('text-sm', !item.readAt && 'font-medium text-foreground')}
      >
        {item.message}
      </p>
      <p className='mt-0.5 text-xs text-muted-foreground'>
        {formatRecent(item.createdAt)}
      </p>
    </>
  );
  const className = cn(
    'block rounded-lg px-3 py-2 transition-colors hover:bg-muted',
    !item.readAt && 'bg-primary/5',
  );

  if (!href) return <div className={className}>{body}</div>;
  return (
    <Link href={href} onClick={() => onOpen(item.id)} className={className}>
      {body}
    </Link>
  );
}

export function NotificationBell() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      const feed = await fetchNotificationFeed();
      setUnreadCount(feed.unreadCount);
      setItems(feed.items);
    });
  }, []);

  // On mount, every 60s while the tab is visible, and whenever the route changes
  // (opening a complaint may have just read one). A hidden tab does not poll, so
  // the database can sleep.
  useEffect(() => {
    load();
    const refresh = () => {
      if (document.visibilityState === 'visible') load();
    };
    const id = setInterval(refresh, POLL_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener(NOTIFICATIONS_CHANGED, load);
    };
  }, [load, pathname]);

  const handleOpen = (id: string) => {
    setOpen(false);
    setItems((prev) =>
      prev.map((i) =>
        i.id === id ? { ...i, readAt: i.readAt ?? new Date() } : i,
      ),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    startTransition(async () => {
      await markNotificationRead(id);
    });
  };

  const handleMarkAll = () => {
    setItems((prev) =>
      prev.map((i) => ({ ...i, readAt: i.readAt ?? new Date() })),
    );
    setUnreadCount(0);
    startTransition(async () => {
      await markAllNotificationsReadNow();
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Hint label='Notifications'>
        <PopoverTrigger asChild>
          <Button
            variant='ghost'
            size='icon'
            aria-label={
              unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : 'Notifications'
            }
            className='relative'
          >
            <Bell />
            {unreadCount > 0 && (
              <Badge
                variant='destructive'
                className='absolute -top-1 -right-1 h-4 min-w-4 justify-center rounded-full px-1 text-[10px] leading-none'
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
      </Hint>
      <PopoverContent align='end' className='w-80 p-0'>
        <div className='flex items-center justify-between border-b px-3 py-2.5'>
          <p className='text-sm font-medium'>Notifications</p>
          {unreadCount > 0 && (
            <button
              type='button'
              onClick={handleMarkAll}
              className='flex items-center gap-1 text-xs text-primary hover:underline'
            >
              <CheckCheck className='size-3.5' />
              Mark all as read
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <div className='flex flex-col items-center gap-2 px-4 py-8 text-center'>
            <Inbox className='size-6 text-muted-foreground' />
            <p className='text-sm text-muted-foreground'>Nothing here yet.</p>
          </div>
        ) : (
          <div className='max-h-80 space-y-0.5 overflow-y-auto p-1.5'>
            {items.map((item) => (
              <Row key={item.id} item={item} onOpen={handleOpen} />
            ))}
          </div>
        )}
        <div className='border-t p-1.5'>
          <Link
            href='/notifications'
            onClick={() => setOpen(false)}
            className='block rounded-lg px-3 py-2 text-center text-sm text-primary hover:bg-muted'
          >
            View all
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
