'use client';

import { useState } from 'react';
import { CircleHelp, Send } from 'lucide-react';
import { requestMoreInfo } from '@/actions/manage';
import { Button } from '@/ui/common/button';
import { FormField } from '@/ui/common/FormField';
import { Hint } from '@/ui/common/Hint';
import { Label } from '@/ui/common/label';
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
  return (
    <div className='space-y-3'>
      <Label>Request more information</Label>
      {pendingSince ? (
        <div className='flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950'>
          <CircleHelp className='mt-0.5 size-4 shrink-0 text-amber-700' />
          <div className='text-sm'>
            <p className='font-medium'>Waiting for the submitter</p>
            <p className='text-amber-900/80'>
              Asked{' '}
              <Hint label={formatDateTime(pendingSince)}>
                <time dateTime={isoDate(pendingSince)}>
                  {formatRecent(pendingSince)}
                </time>
              </Hint>
              . You can ask again once they answer.
            </p>
          </div>
        </div>
      ) : (
        <>
          <AdminDialog
            trigger={
              <Button variant='outline' className='w-full' disabled={locked}>
                <CircleHelp />
                Ask the submitter
              </Button>
            }
            title='Request more information'
            description='Ask the submitter a question. They are notified and the complaint shows that you are waiting for an answer.'
            action={requestMoreInfo}
            submitLabel='Send request'
            submitIcon={Send}
          >
            <input type='hidden' name='ticketNumber' value={ticketNumber} />
            <MessageField />
          </AdminDialog>
          <p className='text-xs leading-relaxed text-muted-foreground'>
            {locked
              ? 'Resolved and archived complaints cannot ask for more information.'
              : 'Ask a question when you need details to act on this complaint.'}
          </p>
        </>
      )}
    </div>
  );
}
