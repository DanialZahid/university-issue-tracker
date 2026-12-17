'use client';

import { useActionState, useEffect } from 'react';
import { toast } from 'sonner';
import { Archive, CheckCheck } from 'lucide-react';
import {
  archiveAllReadNotifications,
  markAllNotificationsRead,
  type NotificationActionState,
} from '@/actions/notifications';
import { Button } from '@/ui/common/button';

const idle: NotificationActionState = { status: 'idle' };

function Toasted({ state }: { state: NotificationActionState }) {
  useEffect(() => {
    if (state.status === 'success') toast.success(state.message);
    if (state.status === 'error') toast.error(state.message);
  }, [state]);
  return null;
}

export function MarkAllReadButton() {
  const [state, formAction, pending] = useActionState(
    markAllNotificationsRead,
    idle,
  );
  return (
    <form action={formAction}>
      <Button type='submit' variant='outline' size='sm' disabled={pending}>
        <CheckCheck />
        Mark all as read
      </Button>
      <Toasted state={state} />
    </form>
  );
}

export function ArchiveAllReadButton() {
  const [state, formAction, pending] = useActionState(
    archiveAllReadNotifications,
    idle,
  );
  return (
    <form action={formAction}>
      <Button type='submit' variant='outline' size='sm' disabled={pending}>
        <Archive />
        Archive read
      </Button>
      <Toasted state={state} />
    </form>
  );
}
