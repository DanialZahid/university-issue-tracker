import type { ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '@/utils/cn';

export type LinkTab = {
  href: string;
  label: string;
  icon?: ReactNode;
  count?: number;
  active: boolean;
};

// Tabs as links, so the open tab stays in the address and survives a refresh.
export function LinkTabs({ tabs, label }: { tabs: LinkTab[]; label: string }) {
  return (
    <nav
      aria-label={label}
      className='grid grid-cols-2 gap-2 sm:flex sm:flex-wrap'
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? 'page' : undefined}
          scroll={false}
          className={cn(
            'flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:gap-2.5 sm:px-4 [&_svg]:size-4 [&_svg]:shrink-0',
            tab.active
              ? 'border-primary/30 bg-primary/10 text-primary'
              : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          {tab.icon}
          <span className='truncate font-medium'>{tab.label}</span>
          {tab.count !== undefined && (
            <span
              className={cn(
                'hidden rounded-full px-2 py-0.5 text-[13px] leading-none tabular-nums sm:inline',
                tab.active ? 'bg-primary/15' : 'bg-muted',
              )}
            >
              {tab.count.toLocaleString('en-US')}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
