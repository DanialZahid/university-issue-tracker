'use client';

import { useActionState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Archive,
  Bell,
  Building2,
  CircleHelp,
  ClipboardCheck,
  Forward,
  MessageCircle,
  MessageSquarePlus,
  Undo2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  archiveNotification,
  markNotificationRead,
  type NotificationActionState,
} from '@/actions/notifications';
import type { NotificationRow } from '@/db/notifications';
import type { NotificationType } from '@/generated/prisma/enums';
import { Button } from '@/ui/common/button';
import { Hint } from '@/ui/common/Hint';
import { cn } from '@/utils/cn';
import { formatDateTime, formatRecent } from '@/utils/date';
import { formatTicketNumber } from '@/utils/ticket';
import { announceNotificationsChanged } from './changed-event';

const idle: NotificationActionState = { status: 'idle' };

const ICONS: Record<NotificationType, LucideIcon> = {
  COMPLAINT_RECEIVED: ClipboardCheck,
  STATUS_CHANGED: Bell,
  FORWARDED: Forward,
  DEPARTMENT_NEW_COMPLAINT: Building2,
  CRITICAL_ALERT: AlertTriangle,
  REPLY_ADDED: MessageCircle,
  INFO_REQUESTED: CircleHelp,
  SUBMITTER_UPDATE: MessageSquarePlus,
  COMPLAINT_WITHDRAWN: Undo2,
  AFFECTED_TOO: Users,
};

function ArchiveButton({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState(
    archiveNotification,
    idle,
  );
  useEffect(() => {
    if (state.status === 'error') toast.error(state.message);
    if (state.status === 'success') announceNotificationsChanged();
  }, [state]);

  return (
    <form action={formAction}>
      <input type='hidden' name='id' value={id} />
      <Hint label='Archive'>
        <Button
          type='submit'
          variant='ghost'
          size='icon-sm'
          aria-label='Archive notification'
          disabled={pending}
          className='text-muted-foreground hover:text-foreground'
        >
          <Archive />
        </Button>
      </Hint>
    </form>
  );
}

export function NotificationItem({
  item,
  archivable,
}: {
  item: NotificationRow;
  archivable: boolean;
}) {
  const [, startTransition] = useTransition();
  const Icon = ICONS[item.type];
  const href = item.complaint
    ? `/complaints/${formatTicketNumber(item.complaint.ticketNumber)}`
    : null;
  const unread = !item.readAt;

  const inner = (
    <>
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full',
          item.type === 'CRITICAL_ALERT'
            ? 'bg-destructive/10 text-destructive'
            : 'bg-primary/10 text-primary',
        )}
      >
        <Icon className='size-4.5' />
      </span>
      <div className='min-w-0 flex-1'>
        <p className={cn(unread ? 'font-medium' : 'text-foreground/90')}>
          {item.message}
        </p>
        <Hint label={formatDateTime(item.createdAt)}>
          <time
            dateTime={item.createdAt.toISOString()}
            className='text-xs text-muted-foreground'
          >
            {formatRecent(item.createdAt)}
          </time>
        </Hint>
      </div>
    </>
  );

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl border p-3',
        unread ? 'bg-primary/5' : 'bg-card',
      )}
    >
      {href ? (
        <Link
          href={href}
          onClick={() => {
            if (!unread) return;
            startTransition(async () => {
              await markNotificationRead(item.id);
              announceNotificationsChanged();
            });
          }}
          className='flex min-w-0 flex-1 items-start gap-3'
        >
          {inner}
        </Link>
      ) : (
        <div className='flex min-w-0 flex-1 items-start gap-3'>{inner}</div>
      )}
      {archivable && <ArchiveButton id={item.id} />}
    </div>
  );
}
