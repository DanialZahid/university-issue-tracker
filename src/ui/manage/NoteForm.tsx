'use client';

import { useActionState, useState } from 'react';
import { MessageCircle, StickyNote } from 'lucide-react';
import { addComplaintNote, type ManageActionState } from '@/actions/manage';
import { Button } from '@/ui/common/button';
import { Label } from '@/ui/common/label';
import { Switch } from '@/ui/common/switch';
import { Textarea } from '@/ui/common/textarea';
import { ActionMessage } from './ComplaintActions';
import { submitWithoutReset } from './form-submit';

const idle: ManageActionState = { status: 'idle' };
const MAX = 1000;

export function NoteForm({ ticketNumber }: { ticketNumber: number }) {
  const [state, formAction, pending] = useActionState(addComplaintNote, idle);
  const [text, setText] = useState('');
  const [visible, setVisible] = useState(false);
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.status === 'success') setText('');
  }

  return (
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
        disabled={pending}
        placeholder={
          visible
            ? 'The submitter will see this.'
            : 'Only managers can see this.'
        }
      />
      <label className='flex items-center gap-2 text-sm text-muted-foreground'>
        <Switch
          checked={visible}
          onCheckedChange={setVisible}
          disabled={pending}
        />
        Visible to submitter
      </label>
      <Button
        type='submit'
        variant='outline'
        className='w-full'
        disabled={pending || !text.trim()}
      >
        {visible ? <MessageCircle /> : <StickyNote />}
        {pending ? 'Sending...' : visible ? 'Send reply' : 'Add note'}
      </Button>
      <ActionMessage state={state} />
    </form>
  );
}
