import { MessageCircle } from 'lucide-react';
import { Hint } from '@/ui/common/Hint';
import { cn } from '@/utils/cn';

type Props = { count: number; unread?: boolean; className?: string };

export function ReplyBadge({ count, unread, className }: Props) {
  if (count <= 0) return null;
  const noun = count === 1 ? 'reply' : 'replies';

  return (
    <Hint
      label={
        unread
          ? `${count} ${noun}, including one you have not seen yet.`
          : `${count} ${noun}.`
      }
    >
      <span
        className={cn(
          'relative inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
          unread
            ? 'bg-primary/10 text-primary'
            : 'bg-muted text-muted-foreground',
          className,
        )}
      >
        <MessageCircle className='size-3' />
        {count}
        {unread && (
          <span
            aria-hidden='true'
            className='absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary ring-2 ring-card'
          />
        )}
      </span>
    </Hint>
  );
}
