'use client';

import { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { requestMoreInfo } from '@/actions/manage';
import { Button } from '@/ui/common/button';
import { FormField } from '@/ui/common/FormField';
import { Hint } from '@/ui/common/Hint';
import { Textarea } from '@/ui/common/textarea';
import { formatDateTime, formatRecent, isoDate } from '@/utils/date';
import { AdminDialog } from './AdminDialog';

const MAX = 500;

function MessageField() {
  const [text, setText] = useState('');
  return (
    <FormField
      label='What do you need to know?'
      htmlFor='infoMessage'
      hint='The submitter sees this and can answer from their complaint page.'
      count={{ current: text.length, max: MAX }}
    >
      <Textarea
        id='infoMessage'
        name='message'
        rows={4}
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
  // Set while a request is waiting for the submitter's answer.
  pendingSince: Date | null;
  // Archived or resolved complaints cannot ask for more information.
  locked: boolean;
};

export function RequestInfoDialog({
  ticketNumber,
  pendingSince,
  locked,
}: Props) {
  if (pendingSince) {
    return (
      <p className='rounded-lg bg-muted p-3 text-sm text-muted-foreground'>
        Waiting for the submitter to answer since{' '}
        <Hint label={formatDateTime(pendingSince)}>
          <time dateTime={isoDate(pendingSince)} className='font-medium'>
            {formatRecent(pendingSince)}
          </time>
        </Hint>
        .
      </p>
    );
  }

  return (
    <AdminDialog
      trigger={
        <Button variant='outline' className='w-full' disabled={locked}>
          <CircleHelp />
          Request more information
        </Button>
      }
      title='Request more information'
      description='Ask the submitter a question. They are notified and the complaint shows that you are waiting for an answer.'
      action={requestMoreInfo}
      submitLabel='Send request'
    >
      <input type='hidden' name='ticketNumber' value={ticketNumber} />
      <MessageField />
    </AdminDialog>
  );
}
