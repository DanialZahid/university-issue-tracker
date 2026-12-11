'use client';

import { useEffect, useEffectEvent, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { Input } from '@/ui/common/input';

const SEARCH_DELAY_MS = 350;

// Same look and behavior as the dashboard search: live, kept in the address.
export function UserSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();
  const urlQ = params.get('q') ?? '';
  const [text, setText] = useState(urlQ);

  function apply(value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set('q', value);
    else next.delete('q');
    next.delete('page');
    const qs = next.toString();
    startTransition(() =>
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }),
    );
  }
  const applyLater = useEffectEvent((value: string) => apply(value));
  useEffect(() => {
    const value = text.trim();
    if (value === urlQ) return;
    const id = setTimeout(() => applyLater(value), SEARCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [text, urlQ]);

  return (
    <form
      role='search'
      className='relative w-full sm:w-72'
      onSubmit={(e) => {
        e.preventDefault();
        apply(text.trim());
      }}
    >
      <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='Search name or email'
        aria-label='Search users'
        className='pr-9 pl-9'
      />
      {text && (
        <button
          type='button'
          aria-label='Clear search'
          onClick={() => setText('')}
          className='absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground'
        >
          <X className='size-3.5' />
        </button>
      )}
    </form>
  );
}
