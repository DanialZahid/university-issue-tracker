'use client';

import Link from 'next/link';
import { Link2, Unlink } from 'lucide-react';
import { markDuplicate, removeDuplicate } from '@/actions/manage';
import type { DuplicateInfo, LinkedTicket } from '@/db/duplicates';
import { Button } from '@/ui/common/button';
import { statusLabels } from '@/utils/complaint-labels';
import { formatTicketNumber } from '@/utils/ticket';
import { AdminDialog } from './AdminDialog';

function Ticket({ ticketNumber, canOpen }: LinkedTicket) {
  const ticket = formatTicketNumber(ticketNumber);
  return canOpen ? (
    <Link
      href={`/manage/complaints/${ticket}`}
      className='font-medium text-foreground underline-offset-4 hover:underline'
    >
      {ticket}
    </Link>
  ) : (
    <span className='font-medium text-foreground'>{ticket}</span>
  );
}

type Props = {
  ticketNumber: number;
  info: DuplicateInfo;
  // Archived complaints are read-only.
  locked: boolean;
};

export function DuplicateCheck({ ticketNumber, info, locked }: Props) {
  const { original, copies, matches } = info;

  if (original) {
    return (
      <div className='space-y-2'>
        <p>
          Marked as a duplicate of <Ticket {...original} />.
        </p>
        {!locked && (
          <AdminDialog
            trigger={
              <Button variant='outline' size='sm'>
                <Unlink />
                Remove link
              </Button>
            }
            title='Remove duplicate link'
            description={`${formatTicketNumber(ticketNumber)} will be treated as a separate complaint again.`}
            action={removeDuplicate}
            submitLabel='Remove link'
            submitIcon={Unlink}
          >
            <input type='hidden' name='ticketNumber' value={ticketNumber} />
          </AdminDialog>
        )}
      </div>
    );
  }

  return (
    <div className='space-y-3'>
      {copies.length > 0 && (
        <p>
          Marked as duplicates of this one:{' '}
          {copies.map((copy, i) => (
            <span key={copy.ticketNumber}>
              {i > 0 && ', '}
              <Ticket {...copy} />
            </span>
          ))}
          .
        </p>
      )}
      {matches.map((match) => {
        const ticket = formatTicketNumber(match.ticketNumber);
        return (
          <div key={match.ticketNumber} className='space-y-1.5'>
            <p>
              <Ticket ticketNumber={match.ticketNumber} canOpen />
              {` · ${statusLabels[match.status]} · ${match.title}`}
            </p>
            {!locked && match.linkable && (
              <AdminDialog
                trigger={
                  <Button variant='outline' size='sm'>
                    <Link2 />
                    Mark as duplicate
                  </Button>
                }
                title='Mark as duplicate'
                description={`Link ${formatTicketNumber(ticketNumber)} to ${ticket} as the original. Status stays the same and the submitter is not notified.`}
                action={markDuplicate}
                submitLabel='Link complaints'
                submitIcon={Link2}
              >
                <input type='hidden' name='ticketNumber' value={ticketNumber} />
                <input type='hidden' name='original' value={ticket} />
              </AdminDialog>
            )}
          </div>
        );
      })}
      {copies.length === 0 && matches.length === 0 && (
        <p>No similar open complaints from the same place and category.</p>
      )}
    </div>
  );
}
