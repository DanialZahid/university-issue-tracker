'use client';

import { useActionState, useEffect, useEffectEvent, useState } from 'react';
import { Loader2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import type { ManageActionState } from '@/actions/manage';
import { withdrawMyComplaint } from '@/actions/submitter';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/ui/common/alert-dialog';
import { Button } from '@/ui/common/button';
import { FormField } from '@/ui/common/FormField';
import { Textarea } from '@/ui/common/textarea';

const idle: ManageActionState = { status: 'idle' };
const MAX = 500;

// Lives inside the dialog, so its state resets each time the dialog opens.
function WithdrawForm({
  ticketNumber,
  onDone,
}: {
  ticketNumber: number;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    withdrawMyComplaint,
    idle,
  );
  const [reason, setReason] = useState('');
  const report = useEffectEvent((result: ManageActionState) => {
    if (result.status === 'success') {
      toast.success(result.message);
      onDone();
    } else if (result.status === 'error') {
      toast.error(result.message);
    }
  });
  useEffect(() => {
    report(state);
  }, [state]);

  return (
    <form action={formAction} className='space-y-4'>
      <input type='hidden' name='ticketNumber' value={ticketNumber} />
      <FormField
        label='Reason'
        htmlFor='withdrawReason'
        optional
        count={{ current: reason.length, max: MAX }}
      >
        <Textarea
          id='withdrawReason'
          name='reason'
          rows={3}
          maxLength={MAX}
          disabled={pending}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </FormField>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>Keep complaint</AlertDialogCancel>
        <Button type='submit' variant='destructive' disabled={pending}>
          {pending ? <Loader2 className='animate-spin' /> : <Undo2 />}
          {pending ? 'Saving...' : 'Withdraw'}
        </Button>
      </AlertDialogFooter>
    </form>
  );
}

export function WithdrawDialog({ ticketNumber }: { ticketNumber: number }) {
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant='outline'
          className='text-destructive hover:text-destructive'
        >
          <Undo2 />
          Withdraw complaint
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Withdraw this complaint?</AlertDialogTitle>
          <AlertDialogDescription>
            The department will see it as closed by you. You cannot reopen it,
            but you can submit a new complaint.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <WithdrawForm
          ticketNumber={ticketNumber}
          onDone={() => setOpen(false)}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}
