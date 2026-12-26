'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/ui/common/button';
import { DateRangePicker, formatRange } from '@/ui/common/DateRangePicker';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/common/select';
import { cn } from '@/utils/cn';

type Props = {
  from: string;
  to: string;
  custom: boolean;
  department?: string;
  departments: { value: string; label: string }[];
};

const ANY = 'any';

export function InsightsFilters({
  from,
  to,
  custom,
  department,
  departments,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  function setParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === ANY) next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    startTransition(() =>
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }),
    );
  }

  const chips: {
    key: string;
    label: string;
    clear: Record<string, null>;
  }[] = [];
  if (custom) {
    chips.push({
      key: 'date',
      label: `Period: ${formatRange(from, to)}`,
      clear: { from: null, to: null },
    });
  }
  const selected = departments.find((d) => d.value === department);
  if (selected) {
    chips.push({
      key: 'department',
      label: `Department: ${selected.label}`,
      clear: { department: null },
    });
  }

  return (
    <div
      className={cn(
        'space-y-3 transition-opacity print:hidden',
        pending && 'opacity-60',
      )}
    >
      <div className='flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center'>
        <DateRangePicker
          from={from}
          to={to}
          onChange={(f, t) => setParams({ from: f, to: t })}
        />
        {departments.length > 0 && (
          <Select
            value={selected?.value ?? ANY}
            onValueChange={(v) => setParams({ department: v })}
          >
            <SelectTrigger
              aria-label='Department'
              className='w-full bg-card sm:w-44'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position='popper'>
              <SelectItem value={ANY}>All departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.value} value={d.value}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {chips.length > 0 && (
        <div className='flex flex-wrap items-center gap-2'>
          <span className='text-sm text-muted-foreground'>Active filters:</span>
          {chips.map((chip) => (
            <span
              key={chip.key}
              className='inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 py-0.5 pr-1 pl-2.5 text-xs font-medium text-primary'
            >
              {chip.label}
              <button
                type='button'
                aria-label={`Remove ${chip.label}`}
                onClick={() => setParams(chip.clear)}
                className='rounded-full p-0.5 hover:bg-primary/15'
              >
                <X className='size-3' />
              </button>
            </span>
          ))}
          <Button
            variant='outline'
            size='sm'
            onClick={() =>
              setParams({ from: null, to: null, department: null })
            }
          >
            <X />
            Clear all
          </Button>
        </div>
      )}
    </div>
  );
}
