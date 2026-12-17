import type { ReactNode } from 'react';
import { CircleHelp } from 'lucide-react';

type Props = {
  title: string;
  // The question that was asked.
  message?: string | null;
  meta?: ReactNode;
  action?: ReactNode;
};

// Stands out on purpose: someone is blocked until this is answered.
export function InfoRequestBanner({ title, message, meta, action }: Props) {
  return (
    <div
      role='status'
      className='flex flex-col gap-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center'
    >
      <span className='flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-200 text-amber-800'>
        <CircleHelp className='size-5' />
      </span>
      <div className='min-w-0 flex-1'>
        <p className='font-semibold'>{title}</p>
        {message && (
          <p className='mt-0.5 text-sm whitespace-pre-wrap'>{message}</p>
        )}
        {meta && <p className='mt-1 text-xs text-amber-900/80'>{meta}</p>}
      </div>
      {action && <div className='shrink-0'>{action}</div>}
    </div>
  );
}
