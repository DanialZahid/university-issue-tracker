'use client';

import { useActionState, useEffect, useEffectEvent } from 'react';
import { CircleAlert, Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { addLocation } from '@/actions/admin';
import type { ManageActionState } from '@/actions/manage';
import { Button } from '@/ui/common/button';
import { Input } from '@/ui/common/input';

const idle: ManageActionState = { status: 'idle' };

export function AddLocationForm() {
  const [state, formAction, pending] = useActionState(addLocation, idle);
  const notify = useEffectEvent((message: string) => toast.success(message));
  useEffect(() => {
    if (state.status === 'success') notify(state.message);
  }, [state]);

  return (
    <form action={formAction} className='space-y-2'>
      <div className='flex gap-2'>
        <Input
          name='name'
          aria-label='New location name'
          placeholder='For example: Library'
          maxLength={40}
          required
          disabled={pending}
        />
        <Button type='submit' disabled={pending} className='shrink-0'>
          {pending ? <Loader2 className='animate-spin' /> : <Plus />}
          {pending ? 'Adding...' : 'Add location'}
        </Button>
      </div>
      {state.status === 'error' && (
        <p
          role='alert'
          className='flex items-center gap-1.5 text-sm text-destructive'
        >
          <CircleAlert className='size-4 shrink-0' />
          {state.message}
        </p>
      )}
    </form>
  );
}
