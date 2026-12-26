'use client';

import { useTransition } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Check, Users } from 'lucide-react';
import { voteAffected } from '@/actions/board';
import { Button } from '@/ui/common/button';

type Props = {
  complaintId: string;
  count: number;
  voted: boolean;
  ownTicket: string | null;
};

export function AffectedButton({
  complaintId,
  count,
  voted,
  ownTicket,
}: Props) {
  const [pending, startTransition] = useTransition();

  function vote() {
    startTransition(async () => {
      const result = await voteAffected(complaintId);
      if (result.status === 'success') toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <div className='ml-auto flex items-center gap-3'>
      {count > 0 && (
        <span className='inline-flex items-center gap-1.5'>
          <Users className='size-3.5' />
          {count} affected
        </span>
      )}
      {ownTicket ? (
        <Link
          href={`/complaints/${ownTicket}`}
          className='text-xs font-medium text-primary hover:underline'
        >
          Your report
        </Link>
      ) : (
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={voted || pending}
          onClick={vote}
        >
          {voted ? <Check /> : <Users />}
          {pending ? 'Saving...' : voted ? 'Affected' : 'Affected too'}
        </Button>
      )}
    </div>
  );
}
