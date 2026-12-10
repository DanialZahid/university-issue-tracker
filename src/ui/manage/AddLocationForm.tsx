'use client';

import { useActionState, useEffect, useEffectEvent } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { addLocation } from '@/actions/admin';
import type { ManageActionState } from '@/actions/manage';
import { Button } from '@/ui/common/button';
import { Input } from '@/ui/common/input';

const idle: ManageActionState = { status: 'idle' };

export function AddLocationForm() {
  const [state, formAction, pending] = useActionState(addLocation, idle);
  const notify = useEffectEvent((result: ManageActionState) => {
    if (result.status === 'success') toast.success(result.message);
    if (result.status === 'error') toast.error(result.message);
  });
  useEffect(() => {
    notify(state);
  }, [state]);

  return (
    <form action={formAction} className='flex w-full gap-2 sm:w-auto'>
      <Input
        name='name'
        aria-label='New location name'
        placeholder='For example: Library'
        maxLength={40}
        required
        disabled={pending}
        className='sm:w-64'
      />
      <Button type='submit' disabled={pending} className='shrink-0'>
        {pending ? <Loader2 className='animate-spin' /> : <Plus />}
        {pending ? 'Adding...' : 'Add location'}
      </Button>
    </form>
  );
}
