import { CalendarClock, MapPin, Tag } from 'lucide-react';
import { Hint } from '@/ui/common/Hint';
import { StatusBadge, statusTone } from '@/ui/shared/complaint';
import { cn } from '@/utils/cn';
import { formatDateTime, formatRecent, isoDate } from '@/utils/date';
import type { BoardItem } from '@/db/board';
import { AffectedButton } from './AffectedButton';

function BoardCard({ item }: { item: BoardItem }) {
  const place = [item.location.name, item.locationDetail]
    .filter(Boolean)
    .join(', ');

  return (
    <li className='relative overflow-hidden rounded-xl border bg-card py-4 pr-4 pl-6'>
      <span
        aria-hidden='true'
        className={cn(
          'absolute inset-y-0 left-0 w-1.5',
          statusTone[item.status].bar,
        )}
      />
      <div className='flex items-start justify-between gap-3'>
        <p className='font-medium'>{item.title}</p>
        <StatusBadge status={item.status} />
      </div>
      <div className='mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground'>
        <span className='inline-flex items-center gap-1.5'>
          <Tag className='size-3.5' />
          {item.category.name}
        </span>
        <span className='inline-flex items-center gap-1.5'>
          <MapPin className='size-3.5' />
          {place}
        </span>
        <Hint label={formatDateTime(item.createdAt)}>
          <time
            dateTime={isoDate(item.createdAt)}
            className='inline-flex items-center gap-1.5'
          >
            <CalendarClock className='size-3.5' />
            {formatRecent(item.createdAt)}
          </time>
        </Hint>
        <AffectedButton
          complaintId={item.id}
          count={item.affectedCount}
          voted={item.voted}
          ownTicket={item.ownTicket}
        />
      </div>
    </li>
  );
}

export function BoardList({ items }: { items: BoardItem[] }) {
  return (
    <ul className='space-y-3'>
      {items.map((item) => (
        <BoardCard key={item.id} item={item} />
      ))}
    </ul>
  );
}
