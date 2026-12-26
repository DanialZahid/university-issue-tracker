import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/common/card';
import { TruncatedText } from '@/ui/common/TruncatedText';

type Row = { name: string; count: number; href?: string; rest?: boolean };
type Props = { title: string; icon: LucideIcon; rows: Row[]; limit?: number };

export function BreakdownBars({ title, icon: Icon, rows, limit = 8 }: Props) {
  const shown = rows.slice(0, limit);
  const rest = rows.slice(limit).reduce((sum, r) => sum + r.count, 0);
  // "All others", not "Other": a real category is already called Other.
  const all: Row[] =
    rest > 0
      ? [...shown, { name: 'All others', count: rest, rest: true }]
      : shown;
  // The combined row gets no bar: it would dwarf the real ones.
  const max = Math.max(1, ...shown.map((r) => r.count));
  const empty = all.every((r) => r.count === 0);
  const grid = 'grid grid-cols-[11rem_1fr_3rem] items-center gap-3 text-sm';

  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <Icon className='size-5' />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className='text-sm text-muted-foreground'>No open complaints.</p>
        ) : (
          <ul className='space-y-3'>
            {all.map((r, i) => {
              const bar = (
                <>
                  <TruncatedText className='text-muted-foreground'>
                    {r.name}
                  </TruncatedText>
                  {r.rest ? (
                    <span />
                  ) : (
                    <span className='h-2.5 overflow-hidden rounded-full bg-muted'>
                      <span
                        className='block h-full rounded-full'
                        style={{
                          width: `${(r.count / max) * 100}%`,
                          backgroundColor: '#2a78d6',
                        }}
                      />
                    </span>
                  )}
                  <span className='text-right font-semibold tabular-nums'>
                    {r.count.toLocaleString('en-US')}
                  </span>
                </>
              );
              return (
                <li key={`${i}-${r.name}`}>
                  {r.href ? (
                    <Link
                      href={r.href}
                      className={`${grid} -mx-2 rounded-md px-2 py-0.5 outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring`}
                    >
                      {bar}
                    </Link>
                  ) : (
                    <div className={`${grid} py-0.5`}>{bar}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
