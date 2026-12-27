'use client';

import { useState } from 'react';
import { MessageSquarePlus, Send } from 'lucide-react';
import { sendComplaintUpdate } from '@/actions/submitter';
import { Button } from '@/ui/common/button';
import { FormField } from '@/ui/common/FormField';
import { Textarea } from '@/ui/common/textarea';
// Direct path: the manage barrel also exports server-only components.
import { AdminDialog } from '@/ui/manage/AdminDialog';

const MAX = 1000;

function UpdateField({ answering }: { answering: boolean }) {
  const [text, setText] = useState('');
  return (
    <FormField
      label={answering ? 'Your answer' : 'Your update'}
      htmlFor='submitterUpdate'
      count={{ current: text.length, max: MAX }}
    >
      <Textarea
        id='submitterUpdate'
        name='note'
        rows={5}
        maxLength={MAX}
        required
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </FormField>
  );
}

type Props = {
  ticketNumber: number;
  // True while the department waits for an answer.
  answering: boolean;
};

export function SubmitterUpdateDialog({ ticketNumber, answering }: Props) {
  return (
    <AdminDialog
      trigger={
        <Button variant={answering ? 'default' : 'outline'}>
          <MessageSquarePlus />
          {answering ? 'Answer the request' : 'Add an update'}
        </Button>
      }
      title={answering ? 'Answer the request' : 'Add an update'}
      description={
        answering
          ? 'Your answer goes to the department handling this complaint.'
          : 'Share something new with the department handling this complaint.'
      }
      action={sendComplaintUpdate}
      submitLabel='Send'
      submitIcon={Send}
    >
      <input type='hidden' name='ticketNumber' value={ticketNumber} />
      <UpdateField answering={answering} />
    </AdminDialog>
  );
}
