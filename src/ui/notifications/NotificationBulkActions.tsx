'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { Archive, CheckCheck } from 'lucide-react';
import {
  archiveAllReadNotificationsNow,
  markAllNotificationsReadNow,
} from '@/actions/notifications';
import { Button } from '@/ui/common/button';

export function MarkAllReadButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type='button'
      variant='outline'
      size='sm'
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await markAllNotificationsReadNow();
          toast.success('All caught up.');
        })
      }
    >
      <CheckCheck />
      Mark all as read
    </Button>
  );
}

export function ArchiveAllReadButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type='button'
      variant='outline'
      size='sm'
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await archiveAllReadNotificationsNow();
          toast.success('Archived the read ones.');
        })
      }
    >
      <Archive />
      Archive read
    </Button>
  );
}
