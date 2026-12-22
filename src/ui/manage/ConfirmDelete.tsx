'use client';

import { useActionState, useEffect, useEffectEvent, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { ManageActionState } from '@/actions/manage';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/ui/common/alert-dialog';
import { Button } from '@/ui/common/button';
import { Hint } from '@/ui/common/Hint';

type Props = {
  id: string;
  name: string;
  // Explains why delete is off, for example "Used by 4 complaints."
  blockedReason?: string;
  // Replaces the default explanation in the confirm dialog.
  description?: string;
  action: (
    prev: ManageActionState,
    formData: FormData,
  ) => Promise<ManageActionState>;
};

const idle: ManageActionState = { status: 'idle' };

// Lives inside the dialog, so its state resets each time the dialog opens.
function DeleteForm({
  id,
  action,
  onDone,
}: Pick<Props, 'id' | 'action'> & { onDone: () => void }) {
  const [state, formAction, pending] = useActionState(action, idle);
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
    <form action={formAction}>
      <input type='hidden' name='id' value={id} />
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
        <Button type='submit' variant='destructive' disabled={pending}>
          {pending ? <Loader2 className='animate-spin' /> : <Trash2 />}
          {pending ? 'Deleting...' : 'Delete'}
        </Button>
      </AlertDialogFooter>
    </form>
  );
}

export function ConfirmDelete({
  id,
  name,
  blockedReason,
  description,
  action,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Hint label={blockedReason ?? `Delete ${name}`}>
        {/* The span keeps the tooltip working while the button is disabled. */}
        <span className='inline-flex'>
          <Button
            variant='ghost'
            size='icon-sm'
            aria-label={`Delete ${name}`}
            disabled={Boolean(blockedReason)}
            onClick={() => setOpen(true)}
            className='text-muted-foreground hover:text-destructive'
          >
            <Trash2 />
          </Button>
        </span>
      </Hint>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {description ??
                "It won't appear on the submit form anymore. This can't be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <DeleteForm id={id} action={action} onDone={() => setOpen(false)} />
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
