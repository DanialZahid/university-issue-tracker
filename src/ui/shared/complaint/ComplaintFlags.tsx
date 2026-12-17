import { CircleHelp, Undo2 } from 'lucide-react';
import { Hint } from '@/ui/common/Hint';
import { formatDateTime, formatRecent } from '@/utils/date';

const BADGE =
  'inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap';

type Props = {
  infoRequestedAt?: Date | null;
  withdrawnAt?: Date | null;
  // Who is looking: the submitter is the one who has to answer.
  audience: 'manager' | 'submitter';
};

// List badges for a complaint waiting on the submitter, or closed by them.
export function ComplaintFlags({
  infoRequestedAt,
  withdrawnAt,
  audience,
}: Props) {
  return (
    <>
      {infoRequestedAt && (
        <Hint
          label={`Asked ${formatRecent(infoRequestedAt)} (${formatDateTime(infoRequestedAt)}).`}
        >
          <span className={`${BADGE} bg-amber-100 text-amber-800`}>
            <CircleHelp className='size-3' />
            {audience === 'submitter' ? 'Needs your answer' : 'Awaiting info'}
          </span>
        </Hint>
      )}
      {withdrawnAt && (
        <Hint
          label={`Closed by the submitter on ${formatDateTime(withdrawnAt)}.`}
        >
          <span className={`${BADGE} bg-slate-100 text-slate-700`}>
            <Undo2 className='size-3' />
            Withdrawn
          </span>
        </Hint>
      )}
    </>
  );
}
