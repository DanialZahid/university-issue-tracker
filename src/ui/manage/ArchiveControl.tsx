'use client';

import { useActionState } from 'react';
import { Archive, ArchiveRestore } from 'lucide-react';
import { toggleArchive, type ManageActionState } from '@/actions/manage';
import { Button } from '@/ui/common/button';
import { Label } from '@/ui/common/label';
import { ActionMessage } from './ComplaintActions';
import { submitWithoutReset } from './form-submit';

const idle: ManageActionState = { status: 'idle' };

type Props = { ticketNumber: number; archived: boolean; resolved: boolean };

export function ArchiveControl({ ticketNumber, archived, resolved }: Props) {
  const [state, formAction, pending] = useActionState(toggleArchive, idle);

  if (!archived && !resolved) {
    return (
      <div className='space-y-3'>
        <Label>Archive</Label>
        <Button variant='outline' className='w-full' disabled>
          <Archive />
          Archive
        </Button>
        <p className='text-xs leading-relaxed text-muted-foreground'>
          Resolve this complaint first. Archived complaints leave the active
          queue but stay viewable.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submitWithoutReset(formAction)} className='space-y-3'>
      <Label>Archive</Label>
      <input type='hidden' name='ticketNumber' value={ticketNumber} />
      <input
        type='hidden'
        name='archive'
        value={archived ? 'restore' : 'archive'}
      />
      <Button
        type='submit'
        variant={archived ? 'default' : 'outline'}
        className='w-full'
        disabled={pending}
      >
        {archived ? <ArchiveRestore /> : <Archive />}
        {archived ? 'Restore from archive' : 'Archive'}
      </Button>
      <p className='text-xs leading-relaxed text-muted-foreground'>
        {archived
          ? 'Restoring makes it editable again.'
          : 'Archived complaints leave the active queue but stay viewable.'}
      </p>
      <ActionMessage state={state} />
    </form>
  );
}
