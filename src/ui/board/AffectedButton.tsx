'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { Check, Users } from 'lucide-react';
import { voteAffected } from '@/actions/board';
import { Button } from '@/ui/common/button';

type Props = {
  complaintId: string;
  count: number;
  voted: boolean;
  own: boolean;
};

export function AffectedButton({ complaintId, count, voted, own }: Props) {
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
      {own ? (
        <span className='text-xs'>Your report</span>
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
