'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useEffectEvent, useState, useTransition } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '@/ui/common/button';
import { Input } from '@/ui/common/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/common/select';
import { DateRangePicker } from '@/ui/common/DateRangePicker';
import { cn } from '@/utils/cn';

type Option = { value: string; label: string };

const ANY = 'any';
const NEWEST = 'newest';

const STATUS_OPTIONS: Option[] = [
  { value: ANY, label: 'Any status' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In progress' },
];

const SORT_OPTIONS: Option[] = [
  { value: NEWEST, label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
];
const SEARCH_DELAY_MS = 350;

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className='w-full bg-card sm:w-48'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position='popper'>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function BoardFilters({
  categories,
  locations,
}: {
  categories: Option[];
  locations: Option[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  function setParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === '' || value === ANY || value === NEWEST)
        next.delete(key);
      else next.set(key, value);
    }
    next.delete('page');
    const qs = next.toString();
    startTransition(() =>
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }),
    );
  }

  const urlQ = params.get('q') ?? '';
  const [text, setText] = useState(urlQ);
  const [syncedQ, setSyncedQ] = useState(urlQ);
  if (urlQ !== syncedQ) {
    // Cleared from outside (Clear all): empty the box too.
    setSyncedQ(urlQ);
    if (urlQ === '') setText('');
  }

  const applySearch = useEffectEvent((value: string) =>
    setParams({ q: value }),
  );
  useEffect(() => {
    const value = text.trim();
    if (value === urlQ) return;
    const id = setTimeout(() => applySearch(value), SEARCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [text, urlQ]);

  const category = params.get('category');
  const location = params.get('location');
  const status = params.get('status');
  const sort = params.get('sort');
  const from = params.get('from');
  const to = params.get('to');
  const active = Boolean(
    urlQ || category || location || status || sort || (from && to),
  );

  return (
    <div
      className={cn(
        'flex flex-col gap-3 transition-opacity sm:flex-row sm:flex-wrap sm:items-center',
        pending && 'opacity-60',
      )}
    >
      <form
        role='search'
        className='relative w-full sm:w-72'
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ q: text.trim() });
        }}
      >
        <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='Search issue titles'
          aria-label='Search issues'
          className='bg-card pr-9 pl-9'
        />
        {text && (
          <button
            type='button'
            aria-label='Clear search'
            onClick={() => {
              setText('');
              setParams({ q: null });
            }}
            className='absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground'
          >
            <X className='size-3.5' />
          </button>
        )}
      </form>
      <FilterSelect
        label='Status'
        value={status ?? ANY}
        options={STATUS_OPTIONS}
        onChange={(v) => setParams({ status: v })}
      />
      <FilterSelect
        label='Category'
        value={category ?? ANY}
        options={[{ value: ANY, label: 'Any category' }, ...categories]}
        onChange={(v) => setParams({ category: v })}
      />
      <FilterSelect
        label='Location'
        value={location ?? ANY}
        options={[{ value: ANY, label: 'Any location' }, ...locations]}
        onChange={(v) => setParams({ location: v })}
      />
      <DateRangePicker
        from={from ?? undefined}
        to={to ?? undefined}
        onChange={(f, t) => setParams({ from: f, to: t })}
      />
      <FilterSelect
        label='Sort by'
        value={sort ?? NEWEST}
        options={SORT_OPTIONS}
        onChange={(v) => setParams({ sort: v })}
      />
      {active && (
        <Button
          variant='outline'
          size='sm'
          onClick={() => {
            setText('');
            router.replace(pathname, { scroll: false });
          }}
        >
          <X />
          Clear all
        </Button>
      )}
    </div>
  );
}
