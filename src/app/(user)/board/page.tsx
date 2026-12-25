import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Megaphone, SearchX } from 'lucide-react';
import { getBoardOptions, listBoard } from '@/db/board';
import { BOARD_PAGE_SIZE, boardFiltersSchema } from '@/schemas/board-filters';
import { BoardList } from '@/ui/board';
import { EmptyState } from '@/ui/common/EmptyState';
import { PageNav } from '@/ui/common/PageNav';
import { ResultsBar } from '@/ui/common/ResultsBar';
import type { SortOption } from '@/ui/common/SortMenu';
import { QueueFilters } from '@/ui/manage';
import { PageHeader } from '@/ui/shared/layout';
import { withQuery } from '@/utils/query';
import { requireUser } from '@/utils/session';

export const metadata: Metadata = { title: 'Campus issue board' };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const STATUS_OPTIONS = [
  { value: 'ANY', label: 'Any status' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In progress' },
];

// The board has no priority or ticket numbers, so it sorts by age or votes.
const SORT_OPTIONS: SortOption[] = [
  { value: 'age', label: 'Age', firstDir: 'desc' },
  { value: 'affected', label: 'Most affected', firstDir: 'desc' },
];

const toOption = (o: { id: string; name: string }) => ({
  value: o.id,
  label: o.name,
});

export default async function BoardPage({ searchParams }: Props) {
  const user = await requireUser();
  const raw = await searchParams;
  const filters = boardFiltersSchema.parse(
    Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
    ),
  );

  const [{ total, items }, options] = await Promise.all([
    listBoard(filters, user.id),
    getBoardOptions(),
  ]);

  const query = {
    q: filters.q || undefined,
    status: filters.status,
    category: filters.category,
    location: filters.location,
    from: filters.from,
    to: filters.to,
    sort: filters.sort,
    dir: filters.sort ? filters.dir : undefined,
  };
  const totalPages = Math.max(1, Math.ceil(total / BOARD_PAGE_SIZE));
  if (filters.page > totalPages) {
    redirect(
      withQuery('/board', {
        ...query,
        page: totalPages > 1 ? totalPages : undefined,
      }),
    );
  }
  const filtered = Boolean(
    query.q || query.status || query.category || query.location || query.from,
  );

  return (
    <>
      <PageHeader
        title='Campus issue board'
        description='Open issues reported across campus. Names and safety reports are never shown.'
        icon={Megaphone}
      />
      <div className='space-y-6'>
        <QueueFilters
          categories={options.categories.map(toOption)}
          locations={options.locations.map(toOption)}
          departments={[]}
          statusOptions={STATUS_OPTIONS}
          defaultStatus='ANY'
          showInfo={false}
          showPriority={false}
          searchPlaceholder='Search issue titles'
          searchLabel='Search issues'
        />
        <ResultsBar
          id='results'
          page={filters.page}
          pageSize={BOARD_PAGE_SIZE}
          total={total}
          basePath='/board'
          query={query}
          noun={['issue', 'issues']}
          sort={{ value: filters.sort, dir: filters.dir }}
          sortOptions={SORT_OPTIONS}
        />
        {items.length === 0 ? (
          <EmptyState
            icon={filtered ? SearchX : Megaphone}
            title={filtered ? 'No issues match' : 'No open issues'}
            description={
              filtered
                ? 'Try a different search or clear the filters.'
                : 'Nothing is open on campus right now.'
            }
          />
        ) : (
          <BoardList items={items} />
        )}
        <PageNav
          page={filters.page}
          totalPages={totalPages}
          basePath='/board'
          query={query}
          anchor='results'
        />
      </div>
    </>
  );
}
