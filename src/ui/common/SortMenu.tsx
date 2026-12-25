'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { SortKey } from '@/schemas/queue-filters';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/common/select';
import { Hint } from '@/ui/common/Hint';
import { cn } from '@/utils/cn';

type Dir = 'asc' | 'desc';
// The board also sorts by how many people are affected.
export type SortValue = SortKey | 'affected';
export type SortOption = { value: SortValue; label: string; firstDir: Dir };

// Department is left out: it isn't shown on cards or the compact list, only
// the table, which already sorts through its own column headers.
export const SORT_MENU_OPTIONS: SortOption[] = [
  { value: 'ticket', label: 'Ticket number', firstDir: 'asc' },
  { value: 'priority', label: 'Priority', firstDir: 'desc' },
  { value: 'status', label: 'Status', firstDir: 'asc' },
  { value: 'age', label: 'Age', firstDir: 'desc' },
];

const DEFAULT_VALUE = 'default';

type Props = {
  sort?: SortValue;
  dir?: Dir;
  options?: SortOption[];
};

export function SortMenu({ sort, dir, options = SORT_MENU_OPTIONS }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function go(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    next.delete('page');
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const active = options.find((o) => o.value === sort);
  const currentDir: Dir | undefined = active ? (dir ?? 'asc') : undefined;
  const Icon = !active
    ? ArrowUpDown
    : currentDir === 'asc'
      ? ArrowUp
      : ArrowDown;

  return (
    <div className='flex items-center gap-1.5'>
      <Select
        value={sort ?? DEFAULT_VALUE}
        onValueChange={(value) => {
          if (value === DEFAULT_VALUE) {
            go({ sort: null, dir: null });
            return;
          }
          const option = options.find((o) => o.value === value);
          if (!option) return;
          go({ sort: option.value, dir: option.firstDir });
        }}
      >
        <SelectTrigger aria-label='Sort by' className='w-36 bg-card'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent position='popper'>
          <SelectItem value={DEFAULT_VALUE}>Default order</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {active && (
        <Hint
          label={
            currentDir === 'asc'
              ? 'Sorted ascending, click to reverse'
              : 'Sorted descending, click to reverse'
          }
        >
          <button
            type='button'
            aria-label='Reverse sort direction'
            onClick={() => go({ dir: currentDir === 'asc' ? 'desc' : 'asc' })}
            className={cn(
              'inline-flex size-9 items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon className='size-4' />
          </button>
        </Hint>
      )}
    </div>
  );
}
