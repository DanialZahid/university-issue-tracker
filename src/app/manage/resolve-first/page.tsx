import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, ListOrdered } from 'lucide-react';
import { listDepartments } from '@/db/manage';
import { getResolveFirst } from '@/db/resolve-first';
import { UserRole } from '@/generated/prisma/enums';
import { queueFiltersSchema } from '@/schemas/queue-filters';
import { EmptyState } from '@/ui/common/EmptyState';
import { DepartmentSelect } from '@/ui/manage/DepartmentSelect';
import { PriorityBadge, StatusBadge, statusTone } from '@/ui/shared/complaint';
import { PageHeader } from '@/ui/shared/layout';
import { cn } from '@/utils/cn';
import { requireManager } from '@/utils/session';
import { formatTicketNumber } from '@/utils/ticket';

export const metadata: Metadata = { title: 'Resolve first' };

type Props = {
  searchParams: Promise<{ department?: string | string[] }>;
};

export default async function ResolveFirstPage({ searchParams }: Props) {
  const user = await requireManager();
  const isSuperuser = user.role === UserRole.SUPERUSER;
  const { department: raw } = await searchParams;
  const { department } = queueFiltersSchema.parse({
    department: isSuperuser ? raw : undefined,
  });

  const [{ items, total, waiting }, departments] = await Promise.all([
    getResolveFirst(user, department),
    isSuperuser ? listDepartments() : [],
  ]);

  return (
    <>
      <PageHeader
        icon={ListOrdered}
        title='Resolve first'
        description='Open complaints ranked by priority, age, similar reports, and evidence.'
      />
      <div className='space-y-6'>
        {isSuperuser && (
          <DepartmentSelect departments={departments} value={department} />
        )}

        <p className='flex flex-wrap gap-x-2 text-sm text-muted-foreground'>
          <span>
            <span className='font-semibold text-foreground'>
              {total.toLocaleString('en-US')}
            </span>{' '}
            ready to act on
          </span>
          {total > items.length && (
            <>
              <span aria-hidden='true'>·</span>
              <span>Showing the top {items.length}</span>
            </>
          )}
          {waiting > 0 && (
            <>
              <span aria-hidden='true'>·</span>
              <span>
                {waiting.toLocaleString('en-US')} waiting for the submitter
              </span>
            </>
          )}
        </p>

        {items.length === 0 ? (
          <EmptyState
            icon={ListOrdered}
            title='Nothing to resolve'
            description='Open complaints that are ready to act on will show up here.'
          />
        ) : (
          <ol className='space-y-3'>
            {items.map((c, index) => {
              const ticket = formatTicketNumber(c.ticketNumber);
              return (
                <li key={c.ticketNumber}>
                  <Link
                    href={`/manage/complaints/${ticket}`}
                    className='group relative flex items-center gap-3 overflow-hidden rounded-xl border bg-card py-4 pr-4 pl-6 transition-colors outline-none hover:bg-accent/40 focus-visible:ring-[3px] focus-visible:ring-ring/50'
                  >
                    <span
                      aria-hidden='true'
                      className={cn(
                        'absolute inset-y-0 left-0 w-1.5',
                        statusTone[c.status].bar,
                      )}
                    />
                    <span className='flex size-9 shrink-0 items-center justify-center self-start rounded-full bg-muted text-sm font-semibold tabular-nums'>
                      {index + 1}
                    </span>
                    <div className='min-w-0 flex-1'>
                      <div className='flex items-center justify-between gap-3'>
                        <span className='text-sm font-medium text-muted-foreground'>
                          {[
                            ticket,
                            c.location,
                            isSuperuser ? c.department : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        <StatusBadge status={c.status} />
                      </div>
                      <p className='mt-1 font-medium wrap-break-word'>
                        {c.title}
                      </p>
                      <div className='mt-2 flex flex-wrap items-center gap-2'>
                        <PriorityBadge priority={c.priority} />
                        {c.reasons.map((reason) => (
                          <span
                            key={reason}
                            className='rounded-full border px-2.5 py-1 text-[13px] leading-none text-muted-foreground'
                          >
                            {reason}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ChevronRight className='size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5' />
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </>
  );
}
