import type { Metadata } from 'next';
import Link from 'next/link';
import {
  CheckCircle2,
  ChartNoAxesCombined,
  Clock,
  FilePlus2,
  Hourglass,
  Inbox,
  MapPin,
  Tag,
  Timer,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import {
  getDailyTrend,
  getFilterOptions,
  getInsights,
  getStaffWorkload,
  managerScope,
} from '@/db/manage';
import { UserRole } from '@/generated/prisma/enums';
import { parseInsightsFilters } from '@/schemas/insights-filters';
import {
  BreakdownBars,
  InsightsFilters,
  PrintButton,
  StaffWorkload,
  TrendChart,
} from '@/ui/manage';
import { PageHeader } from '@/ui/shared/layout';
import { formatDate, formatDateTime, fromYmd } from '@/utils/date';
import { withQuery } from '@/utils/query';
import { requireManager } from '@/utils/session';

export const metadata: Metadata = { title: 'Insights' };

const HOUR_MS = 3_600_000;

function formatDuration(ms: number | null) {
  if (ms === null) return 'No data';
  const hours = ms / HOUR_MS;
  const [value, unit] = hours < 48 ? [hours, 'hours'] : [hours / 24, 'days'];
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${unit}`;
}

function Tile({
  icon: Icon,
  label,
  value,
  tone,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  tone: string;
  href?: string;
}) {
  const box =
    'flex break-inside-avoid items-center gap-4 rounded-xl border bg-card p-5 shadow-xs print:p-3';
  const content = (
    <>
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tone}`}
      >
        <Icon className='size-5' />
      </span>
      <div>
        <p className='text-2xl font-semibold tabular-nums'>
          {value.toLocaleString('en-US')}
        </p>
        <p className='text-sm text-muted-foreground'>{label}</p>
      </div>
    </>
  );
  return href ? (
    <Link
      href={href}
      className={`${box} outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring`}
    >
      {content}
    </Link>
  ) : (
    <div className={box}>{content}</div>
  );
}

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function InsightsPage({ searchParams }: Props) {
  const user = await requireManager();
  const filters = parseInsightsFilters(await searchParams);
  const isSuperuser = user.role === UserRole.SUPERUSER;
  const options = await getFilterOptions(user);
  // Heads get their own department from the options and cannot pick another.
  const selected = isSuperuser
    ? options.departments.find((d) => d.id === filters.department)
    : options.departments[0];
  const department = isSuperuser ? selected?.id : undefined;
  const scope = managerScope(user, department);

  const [insights, trend, workload] = await Promise.all([
    getInsights(scope, filters.from, filters.to),
    getDailyTrend(scope, filters.from, filters.to),
    getStaffWorkload(user, department),
  ]);

  const where = selected?.name ?? 'all departments';
  const period = `${formatDate(fromYmd(filters.from))} to ${formatDate(fromYmd(filters.to))}`;
  const queue = (extra: Record<string, string> = {}) =>
    withQuery('/manage', { department, ...extra });

  return (
    <>
      <p className='mb-4 hidden text-sm print:block'>
        University Complaint and Issue Tracking Platform. Period: {period}.
        Printed {formatDateTime(new Date())}.
      </p>
      <PageHeader
        icon={ChartNoAxesCombined}
        title='Insights'
        description={`Trends and open work across ${where}.`}
        actions={<PrintButton />}
      />
      <div className='space-y-6'>
        <InsightsFilters
          from={filters.from}
          to={filters.to}
          custom={filters.custom}
          department={department}
          departments={
            isSuperuser
              ? options.departments.map((d) => ({ value: d.id, label: d.name }))
              : []
          }
        />

        <section className='space-y-3'>
          <h2 className='text-sm font-medium text-muted-foreground'>
            Right now
          </h2>
          <div className='grid gap-4 sm:grid-cols-3'>
            <Tile
              icon={Inbox}
              label='Open'
              value={insights.openCount}
              tone='bg-amber-100 text-amber-700'
              href={queue()}
            />
            <Tile
              icon={TriangleAlert}
              label='Critical open'
              value={insights.criticalCount}
              tone='bg-red-100 text-red-700'
              href={queue({ priority: 'CRITICAL' })}
            />
            <Tile
              icon={Hourglass}
              label='Open 7 days or more'
              value={insights.overWeekCount}
              tone='bg-orange-100 text-orange-700'
            />
          </div>
        </section>

        <section className='space-y-3'>
          <h2 className='text-sm font-medium text-muted-foreground'>
            {period}
          </h2>
          <div className='grid gap-4 sm:grid-cols-3'>
            <Tile
              icon={FilePlus2}
              label='Submitted'
              value={trend.reduce((sum, p) => sum + p.submitted, 0)}
              tone='bg-sky-100 text-sky-700'
            />
            <Tile
              icon={CheckCircle2}
              label='Resolved'
              value={trend.reduce((sum, p) => sum + p.resolved, 0)}
              tone='bg-green-100 text-green-700'
            />
            <Tile
              icon={Timer}
              label='Average time to resolve'
              value={formatDuration(insights.averageResolveMs)}
              tone='bg-violet-100 text-violet-700'
            />
          </div>
        </section>

        <TrendChart points={trend} title='Daily trend' />
        <div className='grid gap-6 lg:grid-cols-2 print:grid-cols-2'>
          <BreakdownBars
            title='Open by category'
            icon={Tag}
            rows={insights.byCategory.map((r) => ({
              ...r,
              href: queue({ category: r.id }),
            }))}
          />
          <BreakdownBars
            title='Open by location'
            icon={MapPin}
            rows={insights.byLocation.map((r) => ({
              ...r,
              href: queue({ location: r.id }),
            }))}
          />
        </div>
        <BreakdownBars title='Open by age' icon={Clock} rows={insights.byAge} />
        <StaffWorkload rows={workload} showDepartment={isSuperuser} />
      </div>
    </>
  );
}
