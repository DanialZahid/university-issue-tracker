'use client';

import { useActionState, useState } from 'react';
import {
  BookmarkPlus,
  MessageCircle,
  MessageSquareText,
  StickyNote,
} from 'lucide-react';
import { addComplaintNote, type ManageActionState } from '@/actions/manage';
import type { ReplySuggestion } from '@/automation/reply-suggestions';
import { Button } from '@/ui/common/button';
import { Label } from '@/ui/common/label';
import { Switch } from '@/ui/common/switch';
import { Textarea } from '@/ui/common/textarea';
import { ActionMessage } from './ComplaintActions';
import { ReplyPickerDialog, type SavedReplyItem } from './ReplyPickerDialog';
import { SaveReplyDialog } from './SaveReplyDialog';
import { submitWithoutReset } from './form-submit';

const idle: ManageActionState = { status: 'idle' };
const MAX = 1000;

type Props = {
  ticketNumber: number;
  suggestions: ReplySuggestion[];
  savedReplies: SavedReplyItem[];
  archived: boolean;
};

export function NoteForm({
  ticketNumber,
  suggestions,
  savedReplies,
  archived,
}: Props) {
  const [state, formAction, pending] = useActionState(addComplaintNote, idle);
  const [text, setText] = useState('');
  const [visible, setVisible] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [handled, setHandled] = useState(state);
  const locked = archived || pending;
  if (state !== handled) {
    setHandled(state);
    if (state.status === 'success') setText('');
  }

  return (
    <>
      <form onSubmit={submitWithoutReset(formAction)} className='space-y-3'>
        <input type='hidden' name='ticketNumber' value={ticketNumber} />
        {visible && <input type='hidden' name='visible' value='1' />}
        <div className='flex items-baseline justify-between gap-2'>
          <Label htmlFor='note'>{visible ? 'Reply' : 'Internal note'}</Label>
          <span className='text-xs text-muted-foreground tabular-nums'>
            {text.length}/{MAX}
          </span>
        </div>
        <Textarea
          id='note'
          name='note'
          rows={3}
          maxLength={MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={locked}
          placeholder={
            visible
              ? 'The submitter will see this.'
              : 'Only managers can see this.'
          }
        />
        {visible && (
          <div className='space-y-2'>
            <div className='grid grid-cols-2 gap-2'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                disabled={locked}
                onClick={() => setPickerOpen(true)}
              >
                <MessageSquareText />
                Insert reply
              </Button>
              <Button
                type='button'
                variant='outline'
                size='sm'
                disabled={locked || !text.trim()}
                onClick={() => setSaveOpen(true)}
              >
                <BookmarkPlus />
                Save reply
              </Button>
            </div>
            <p className='text-xs leading-relaxed text-muted-foreground'>
              Start from a suggested or saved reply, then edit it before
              sending.
            </p>
          </div>
        )}
        <label className='flex items-center gap-2 text-sm text-muted-foreground'>
          <Switch
            checked={visible}
            onCheckedChange={setVisible}
            disabled={locked}
          />
          Visible to submitter
        </label>
        <Button
          type='submit'
          variant='outline'
          className='w-full'
          disabled={locked || !text.trim()}
        >
          {visible ? <MessageCircle /> : <StickyNote />}
          {pending ? 'Sending...' : visible ? 'Send reply' : 'Add note'}
        </Button>
        {archived && (
          <p className='text-xs leading-relaxed text-muted-foreground'>
            Restore this complaint to add a note or reply.
          </p>
        )}
        <ActionMessage state={state} />
      </form>
      {/* Outside the form: React forwards submit events from portals to it. */}
      <ReplyPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        suggestions={suggestions}
        saved={savedReplies}
        onPick={(body) => setText(body.slice(0, MAX))}
      />
      <SaveReplyDialog open={saveOpen} onOpenChange={setSaveOpen} text={text} />
    </>
  );
}
