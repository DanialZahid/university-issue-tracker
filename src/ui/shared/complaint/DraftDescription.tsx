'use client';

import { useRef, useState } from 'react';
import { Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { createDescriptionDraft, type DraftResult } from '@/actions/draft';
import { DRAFT_NOTE_MIN, LIMITS } from '@/schemas/complaint';
import { Button } from '@/ui/common/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/common/dialog';
import { FormField } from '@/ui/common/FormField';
import { Textarea } from '@/ui/common/textarea';

type Props = {
  title: string;
  note: string;
  category: string;
  location: string;
  onUse: (draft: string) => void;
};

// The draft opens in a dialog, so the typed text is only replaced when the
// person chooses to use it.
export function DraftDescription({
  title,
  note,
  category,
  location,
  onUse,
}: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  // Answers to a closed or repeated request are ignored.
  const latest = useRef(0);

  const ready =
    title.trim().length >= LIMITS.title.min &&
    note.trim().length >= DRAFT_NOTE_MIN;

  async function write() {
    const request = ++latest.current;
    setBusy(true);
    setError('');
    let result: DraftResult;
    try {
      result = await createDescriptionDraft({
        title,
        note,
        category,
        location,
      });
    } catch {
      result = {
        ok: false,
        message: 'A draft could not be written. Your text is unchanged.',
      };
    }
    if (request !== latest.current) return;
    setBusy(false);
    if (result.ok) setDraft(result.draft);
    else setError(result.message);
  }

  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) {
      setDraft('');
      void write();
    } else {
      latest.current++;
      setBusy(false);
    }
  }

  return (
    <>
      <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
        <Button
          type='button'
          variant='outline'
          size='sm'
          className='border-violet-300 bg-violet-50 text-violet-800 hover:bg-violet-100 hover:text-violet-900'
          disabled={!ready}
          onClick={() => changeOpen(true)}
        >
          <Sparkles />
          Draft with AI
        </Button>
        <p className='text-sm text-muted-foreground'>
          {ready
            ? 'Turns your note into a clearer description.'
            : 'Add a title and a short note to use this.'}
        </p>
      </div>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Draft with AI</DialogTitle>
            <DialogDescription>
              Your title and note are sent to Google to write this. Check the
              draft and change anything that is wrong.
            </DialogDescription>
          </DialogHeader>
          {busy ? (
            <p
              role='status'
              className='flex items-center gap-2 py-6 text-sm text-muted-foreground'
            >
              <Loader2 className='size-4 animate-spin' />
              Writing your draft...
            </p>
          ) : (
            <>
              {error && (
                <p role='alert' className='text-sm text-destructive'>
                  {error}
                </p>
              )}
              {draft && (
                <FormField
                  label='Draft'
                  htmlFor='descriptionDraft'
                  count={{
                    current: draft.length,
                    max: LIMITS.description.max,
                  }}
                >
                  <Textarea
                    id='descriptionDraft'
                    rows={6}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={LIMITS.description.max}
                  />
                </FormField>
              )}
            </>
          )}
          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              disabled={busy}
              onClick={() => void write()}
            >
              <RotateCcw />
              Try again
            </Button>
            <Button
              type='button'
              disabled={busy || !draft.trim()}
              onClick={() => {
                onUse(draft);
                changeOpen(false);
              }}
            >
              Use this draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
