'use client';

import { useState } from 'react';
import { saveReply } from '@/actions/saved-replies';
import { FormField } from '@/ui/common/FormField';
import { Input } from '@/ui/common/input';
import { Textarea } from '@/ui/common/textarea';
import { AdminDialog } from './AdminDialog';

const TITLE_MAX = 60;
const BODY_MAX = 1000;

function ReplyFields({ initial }: { initial: string }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState(initial);
  return (
    <>
      <FormField
        label='Title'
        htmlFor='replyTitle'
        hint='Only you see this, to find the reply later.'
        count={{ current: title.length, max: TITLE_MAX }}
      >
        <Input
          id='replyTitle'
          name='title'
          maxLength={TITLE_MAX}
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </FormField>
      <FormField
        label='Reply'
        htmlFor='replyBody'
        count={{ current: body.length, max: BODY_MAX }}
      >
        <Textarea
          id='replyBody'
          name='body'
          rows={5}
          maxLength={BODY_MAX}
          required
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </FormField>
    </>
  );
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // The reply currently typed in the form, used as the starting text.
  text: string;
};

export function SaveReplyDialog({ open, onOpenChange, text }: Props) {
  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title='Save reply'
      description='Keep this reply to reuse on other complaints. Saved replies are private to you.'
      action={saveReply}
      submitLabel='Save reply'
    >
      <ReplyFields initial={text} />
    </AdminDialog>
  );
}
