'use client';

import {
  useActionState,
  useEffect,
  useEffectEvent,
  useState,
  type ReactNode,
} from 'react';
import { CircleAlert, Loader2, Save, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { ManageActionState } from '@/actions/manage';
import { Button } from '@/ui/common/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/ui/common/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/common/tooltip';
import { submitWithoutReset } from './form-submit';

type Action = (
  prev: ManageActionState,
  formData: FormData,
) => Promise<ManageActionState>;

type Props = {
  // Leave out when a parent controls `open` and renders its own button.
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  // Tooltip for icon-only triggers.
  hint?: string;
  title: string;
  description: string;
  action: Action;
  submitLabel: string;
  submitIcon?: LucideIcon;
  children: ReactNode;
};

const idle: ManageActionState = { status: 'idle' };

// The form lives inside the dialog content, so closing the dialog resets it.
function AdminForm({
  action,
  submitLabel,
  submitIcon: SubmitIcon = Save,
  onDone,
  children,
}: Omit<
  Props,
  'trigger' | 'hint' | 'title' | 'description' | 'open' | 'onOpenChange'
> & {
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, idle);
  const finish = useEffectEvent((message: string) => {
    toast.success(message);
    onDone();
  });
  useEffect(() => {
    if (state.status === 'success') finish(state.message);
  }, [state]);

  return (
    <form onSubmit={submitWithoutReset(formAction)} className='space-y-4'>
      <fieldset disabled={pending} className='space-y-4'>
        {children}
      </fieldset>
      {state.status === 'error' && (
        <p
          role='alert'
          className='flex items-center gap-1.5 text-sm text-destructive'
        >
          <CircleAlert className='size-4 shrink-0' />
          {state.message}
        </p>
      )}
      <DialogFooter>
        <Button type='submit' disabled={pending}>
          {pending ? <Loader2 className='animate-spin' /> : <SubmitIcon />}
          {pending ? 'Saving...' : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AdminDialog({
  trigger,
  hint,
  title,
  description,
  open: controlledOpen,
  onOpenChange,
  ...form
}: Props) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = controlledOpen ?? innerOpen;
  const setOpen = onOpenChange ?? setInnerOpen;
  const button = trigger ? (
    <DialogTrigger asChild>{trigger}</DialogTrigger>
  ) : null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {hint && button ? (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <AdminForm {...form} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
