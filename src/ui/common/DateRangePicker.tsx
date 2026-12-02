'use client';

import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import type { DateRange } from 'react-day-picker';
import { Button } from '@/ui/common/button';
import { Calendar } from '@/ui/common/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/common/popover';
import { cn } from '@/utils/cn';
import { formatDate, fromYmd, toYmd } from '@/utils/date';

type Props = {
  from?: string;
  to?: string;
  onChange: (from: string | null, to: string | null) => void;
};

const PRESETS = [
  { label: 'Today', days: 1 },
  { label: 'Last 7 days', days: 7 },
  { label: 'Last 14 days', days: 14 },
  { label: 'Last 30 days', days: 30 },
  { label: 'Last 45 days', days: 45 },
  { label: 'Last 60 days', days: 60 },
  { label: 'Last 90 days', days: 90 },
];

function presetRange(days: number) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (days - 1));
  return { from: toYmd(start), to: toYmd(end) };
}

export function formatRange(from: string, to: string): string {
  if (from === to) {
    return from === toYmd(new Date()) ? 'Today' : formatDate(fromYmd(from));
  }
  return `${formatDate(fromYmd(from))} to ${formatDate(fromYmd(to))}`;
}

export function DateRangePicker({ from, to, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();
  const selected =
    from && to ? { from: fromYmd(from), to: fromYmd(to) } : undefined;

  function apply(start: string, end: string) {
    onChange(start, end);
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(selected);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant='outline'
          aria-label='Date range'
          className={cn(
            'w-full justify-start bg-card font-normal sm:w-auto',
            !selected && 'text-muted-foreground',
          )}
        >
          <CalendarDays />
          {from && to ? formatRange(from, to) : 'Any date'}
        </Button>
      </PopoverTrigger>
      <PopoverContent align='start' className='w-auto p-0'>
        <div className='flex flex-col sm:flex-row'>
          <div className='grid grid-cols-2 gap-1 border-b p-2 sm:flex sm:flex-col sm:border-r sm:border-b-0'>
            {PRESETS.map((p) => {
              const range = presetRange(p.days);
              const active = range.from === from && range.to === to;
              return (
                <Button
                  key={p.days}
                  variant={active ? 'secondary' : 'ghost'}
                  size='sm'
                  aria-pressed={active}
                  className='justify-start first:col-span-2'
                  onClick={() => apply(range.from, range.to)}
                >
                  {p.label}
                </Button>
              );
            })}
          </div>
          <div>
            <Calendar
              mode='range'
              selected={draft}
              onSelect={setDraft}
              defaultMonth={draft?.from}
              disabled={{ after: new Date() }}
            />
            <div className='flex justify-end gap-2 border-t p-2'>
              {selected && (
                <Button
                  variant='ghost'
                  size='sm'
                  onClick={() => {
                    onChange(null, null);
                    setOpen(false);
                  }}
                >
                  Clear
                </Button>
              )}
              <Button
                size='sm'
                disabled={!draft?.from}
                onClick={() =>
                  draft?.from &&
                  apply(toYmd(draft.from), toYmd(draft.to ?? draft.from))
                }
              >
                Apply
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
