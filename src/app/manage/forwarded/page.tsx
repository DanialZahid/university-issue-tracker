import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ArrowRightLeft } from 'lucide-react';
import {
  attachReplyCounts,
  forwardedOutScope,
  getFilterOptions,
  getQueueCounts,
  listQueue,
} from '@/db/manage';
import { UserRole } from '@/generated/prisma/enums';
import {
  DEFAULT_PAGE_SIZE,
  FORWARDED_SIZE_COOKIE,
  PAGE_SIZES,
  queueFiltersSchema,
} from '@/schemas/queue-filters';
import { ResultsBar } from '@/ui/common/ResultsBar';
import { VIEW_COOKIES, parseView } from '@/ui/shared/complaint/list-view';
import { EmptyState } from '@/ui/common/EmptyState';
import { PageNav } from '@/ui/common/PageNav';
import { PageHeader } from '@/ui/shared/layout';
import {
  MINE_STATUS_OPTIONS,
  QueueFilters,
  QueueStats,
  QueueTable,
} from '@/ui/manage';
import { withQuery } from '@/utils/query';
import { requireManager } from '@/utils/session';

export const metadata: Metadata = { title: 'Forwarded out' };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ForwardedOutPage({ searchParams }: Props) {
  const user = await requireManager();
  const raw = await searchParams;
  const store = await cookies();
  const savedSize = store.get(FORWARDED_SIZE_COOKIE)?.value;
  const view = parseView(store.get(VIEW_COOKIES.forwarded)?.value, 'table');
  const filters = queueFiltersSchema.parse({
    status: 'ANY',
    size: savedSize,
    ...Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
    ),
  });

  const isSuperuser = user.role === UserRole.SUPERUSER;
  const scope = forwardedOutScope(user, filters.department);

  const [counts, queue, options] = await Promise.all([
    getQueueCounts(scope, filters),
    listQueue(scope, filters, { newestFirst: true }),
    getFilterOptions(user),
  ]);
  const items = await attachReplyCounts(queue.items);

  const query = {
    status: filters.status === 'ANY' ? undefined : filters.status,
    priority: filters.priority,
    category: filters.category,
    location: filters.location,
    info: filters.info,
    department: isSuperuser ? filters.department : undefined,
    q: filters.q || undefined,
    from: filters.from,
    to: filters.to,
    sort: filters.sort,
    dir: filters.sort ? filters.dir : undefined,
    size: filters.size === DEFAULT_PAGE_SIZE ? undefined : String(filters.size),
  };

  const totalPages = Math.max(1, Math.ceil(queue.total / filters.size));
  const rawSize = raw['size'];
  if (typeof rawSize === 'string' && rawSize !== query.size) {
    redirect(
      withQuery('/manage/forwarded', {
        ...query,
        page: filters.page > 1 ? filters.page : undefined,
      }),
    );
  }
  if (filters.page > totalPages) {
    redirect(
      withQuery('/manage/forwarded', {
        ...query,
        page: totalPages > 1 ? totalPages : undefined,
      }),
    );
  }

  const toOption = (o: { id: string; name: string }) => ({
    value: o.id,
    label: o.name,
  });

  const needsDepartment = isSuperuser && !filters.department;

  return (
    <>
      <PageHeader
        icon={ArrowRightLeft}
        title='Forwarded out'
        description='Complaints this department sent to another department, so you can still track them.'
      />
      <div className='space-y-6'>
        {isSuperuser && (
          <QueueFilters
            categories={options.categories.map(toOption)}
            locations={options.locations.map(toOption)}
            departments={options.departments.map(toOption)}
            statusOptions={MINE_STATUS_OPTIONS}
            defaultStatus='ANY'
          />
        )}
        {needsDepartment ? (
          <EmptyState
            icon={ArrowRightLeft}
            title='Pick a department'
            description='Choose a department above to see what it has forwarded elsewhere.'
          />
        ) : (
          <>
            {!isSuperuser && (
              <QueueFilters
                categories={options.categories.map(toOption)}
                locations={options.locations.map(toOption)}
                departments={[]}
                statusOptions={MINE_STATUS_OPTIONS}
                defaultStatus='ANY'
              />
            )}
            <QueueStats
              counts={counts}
              query={query}
              active={{ status: filters.status, priority: filters.priority }}
            />
            {queue.items.length === 0 ? (
              <EmptyState
                icon={ArrowRightLeft}
                title='Nothing forwarded out'
                description='Complaints this department forwards to another department will show up here.'
              />
            ) : (
              <>
                <ResultsBar
                  id='results'
                  page={filters.page}
                  pageSize={filters.size}
                  total={queue.total}
                  basePath='/manage/forwarded'
                  query={query}
                  sizes={PAGE_SIZES}
                  defaultSize={DEFAULT_PAGE_SIZE}
                  sizeCookie={FORWARDED_SIZE_COOKIE}
                  view={{ value: view, cookie: VIEW_COOKIES.forwarded }}
                  sort={{ value: filters.sort, dir: filters.dir }}
                />
                <QueueTable
                  view={view}
                  items={items}
                  showDepartment
                  sort={filters.sort}
                  dir={filters.dir}
                  query={query}
                  basePath='/manage/forwarded'
                />
                <PageNav
                  page={filters.page}
                  totalPages={totalPages}
                  basePath='/manage/forwarded'
                  query={query}
                  anchor='results'
                />
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
