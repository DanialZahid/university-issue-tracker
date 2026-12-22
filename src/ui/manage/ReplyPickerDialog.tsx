'use client';

import type { ReactNode } from 'react';
import { removeSavedReply } from '@/actions/saved-replies';
import type { ReplySuggestion } from '@/automation/reply-suggestions';
import { Button } from '@/ui/common/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/ui/common/dialog';
import { ConfirmDelete } from './ConfirmDelete';

export type SavedReplyItem = { id: string; title: string; body: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suggestions: ReplySuggestion[];
  saved: SavedReplyItem[];
  onPick: (body: string) => void;
};

function ReplyRow({
  title,
  body,
  onUse,
  extra,
}: {
  title: string;
  body: string;
  onUse: () => void;
  extra?: ReactNode;
}) {
  return (
    <li className='space-y-2 rounded-lg border bg-card p-3'>
      <div className='flex items-center justify-between gap-2'>
        <p className='truncate text-sm font-medium'>{title}</p>
        <div className='flex shrink-0 items-center gap-1'>
          {extra}
          <Button type='button' size='sm' variant='outline' onClick={onUse}>
            Use
          </Button>
        </div>
      </div>
      <p className='line-clamp-3 text-sm text-muted-foreground'>{body}</p>
    </li>
  );
}

export function ReplyPickerDialog({
  open,
  onOpenChange,
  suggestions,
  saved,
  onPick,
}: Props) {
  const pick = (body: string) => {
    onPick(body);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[85vh] overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>Insert reply</DialogTitle>
          <DialogDescription>
            Pick a reply to start from. You can edit it before sending.
          </DialogDescription>
        </DialogHeader>
        <section className='space-y-2'>
          <h3 className='text-sm font-medium'>Suggested for this complaint</h3>
          <ul className='space-y-2'>
            {suggestions.map((s) => (
              <ReplyRow
                key={s.title}
                title={s.title}
                body={s.body}
                onUse={() => pick(s.body)}
              />
            ))}
          </ul>
        </section>
        <section className='space-y-2'>
          <h3 className='text-sm font-medium'>Your saved replies</h3>
          {saved.length === 0 ? (
            <p className='text-sm text-muted-foreground'>
              Nothing saved yet. Write a reply and choose Save reply to keep it.
            </p>
          ) : (
            <ul className='space-y-2'>
              {saved.map((r) => (
                <ReplyRow
                  key={r.id}
                  title={r.title}
                  body={r.body}
                  onUse={() => pick(r.body)}
                  extra={
                    <ConfirmDelete
                      id={r.id}
                      name={r.title}
                      description="This reply will be removed from your saved replies. This can't be undone."
                      action={removeSavedReply}
                    />
                  }
                />
              ))}
            </ul>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
