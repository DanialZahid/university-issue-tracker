import type { ComponentProps } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Building2,
  CircleDashed,
  CirclePause,
  Inbox,
  Pencil,
  Tags,
  UserPlus,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { getDepartmentsOverview, type DepartmentOverview } from '@/db/admin';
import { Button } from '@/ui/common/button';
import { Hint } from '@/ui/common/Hint';
import { HeadDialog, StaffDialog } from '@/ui/manage';
import { DepartmentIcon } from '@/ui/shared/department';
import { PageHeader } from '@/ui/shared/layout';
import { cn } from '@/utils/cn';
import { getRealSuperuser } from '@/utils/session';

export const metadata: Metadata = { title: 'Departments and staff' };

type Props = { searchParams: Promise<{ department?: string }> };

const slug = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');

// Spreads props so it can be a tooltip trigger.
function Pill({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      {...props}
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] leading-none font-medium whitespace-nowrap [&_svg]:size-3.5',
        className,
      )}
    />
  );
}

function DepartmentTabs({
  departments,
  activeId,
}: {
  departments: DepartmentOverview[];
  activeId: string;
}) {
  return (
    <nav
      aria-label='Departments'
      className='grid grid-cols-2 gap-2 sm:flex sm:flex-wrap'
    >
      {departments.map((d) => {
        const active = d.id === activeId;
        return (
          <Link
            key={d.id}
            href={`/manage/departments?department=${slug(d.name)}`}
            aria-current={active ? 'page' : undefined}
            scroll={false}
            className={cn(
              'flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:gap-2.5 sm:px-4',
              active
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <DepartmentIcon name={d.name} className='size-4' />
            <span className='truncate font-medium'>{d.name}</span>
            <span
              className={cn(
                'hidden rounded-full px-2 py-0.5 text-[13px] leading-none tabular-nums sm:inline',
                active ? 'bg-primary/15' : 'bg-muted',
              )}
            >
              {d.openCount.toLocaleString('en-US')}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
}) {
  return (
    <div className='min-w-0 rounded-lg border bg-card p-2.5 sm:p-3'>
      <p className='flex items-center gap-1 text-[13px] text-muted-foreground sm:gap-1.5 sm:text-sm'>
        <Icon className='size-4 shrink-0 text-primary' />
        {label}
      </p>
      <p className='mt-1 text-xl font-semibold tabular-nums'>
        {value.toLocaleString('en-US')}
      </p>
    </div>
  );
}

function StaffPills({
  staff: s,
  className,
}: {
  staff: DepartmentOverview['staff'][number];
  className: string;
}) {
  if (s.isActive && s.openAssigned === 0) return null;
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {!s.isActive && (
        <Pill className='bg-muted text-muted-foreground'>
          <CirclePause />
          Inactive
        </Pill>
      )}
      {s.openAssigned > 0 && (
        <Hint label='Open complaints assigned to them.'>
          <Pill className='bg-primary/10 text-primary'>
            <Inbox />
            {s.openAssigned.toLocaleString('en-US')} open
          </Pill>
        </Hint>
      )}
    </div>
  );
}

function HeadCard({ department: d }: { department: DepartmentOverview }) {
  return (
    <section className='space-y-4 rounded-xl border bg-card p-5 shadow-xs'>
      <h2 className='flex items-center gap-2 font-semibold'>
        <UserRound className='size-4 text-muted-foreground' />
        Department head
      </h2>
      <div className='flex items-center gap-3'>
        <span className='flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary'>
          {d.headName.trim().charAt(0).toUpperCase()}
        </span>
        <div className='min-w-0'>
          <p className='truncate font-medium'>{d.headName}</p>
          <p className='truncate text-sm text-muted-foreground'>
            {d.headEmail}
          </p>
        </div>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        {d.headSignedIn ? (
          <span className='text-sm text-muted-foreground'>
            Has signed in and has head access.
          </span>
        ) : (
          <Hint label='Head access starts when they first sign in.'>
            <Pill className='bg-amber-100 text-amber-800'>
              <CircleDashed />
              Not signed in yet
            </Pill>
          </Hint>
        )}
        <HeadDialog
          departmentId={d.id}
          departmentName={d.name}
          headName={d.headName}
          headEmail={d.headEmail}
        />
      </div>
    </section>
  );
}

function StaffCard({
  department: d,
  departments,
}: {
  department: DepartmentOverview;
  departments: { id: string; name: string }[];
}) {
  return (
    <section className='space-y-4 rounded-xl border bg-card p-5 shadow-xs'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='flex items-center gap-2 font-semibold'>
          <Users className='size-4 text-muted-foreground' />
          Staff
        </h2>
        <StaffDialog
          departmentId={d.id}
          departments={departments}
          trigger={
            <Button variant='outline' size='sm'>
              <UserPlus />
              Add staff
            </Button>
          }
        />
      </div>
      {d.staff.length === 0 ? (
        <p className='rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground'>
          No staff in this department yet.
        </p>
      ) : (
        <ul className='divide-y rounded-lg border'>
          {d.staff.map((s) => (
            <li key={s.id} className='flex items-center gap-3 px-3 py-2.5'>
              <div className='min-w-0 flex-1'>
                <p
                  className={cn(
                    'truncate font-medium',
                    !s.isActive && 'text-muted-foreground',
                  )}
                >
                  {s.name}
                </p>
                <p className='truncate text-sm text-muted-foreground'>
                  {s.email}
                </p>
                <StaffPills staff={s} className='mt-1.5 sm:hidden' />
              </div>
              <StaffPills staff={s} className='hidden sm:flex' />
              <StaffDialog
                departmentId={d.id}
                departments={departments}
                staff={s}
                hint='Edit staff member'
                trigger={
                  <Button
                    variant='ghost'
                    size='icon-sm'
                    aria-label={`Edit ${s.name}`}
                  >
                    <Pencil />
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function DepartmentsPage({ searchParams }: Props) {
  // The real superuser only; "View as" can't open this page.
  if (!(await getRealSuperuser())) notFound();

  const { department: wanted } = await searchParams;
  const overview = await getDepartmentsOverview();
  const active = overview.find((d) => slug(d.name) === wanted) ?? overview[0];
  const departments = overview.map((d) => ({ id: d.id, name: d.name }));

  return (
    <>
      <PageHeader
        icon={Building2}
        title='Departments and staff'
        description='Choose a department to set its head and manage its staff.'
      />
      {active ? (
        <div className='space-y-6'>
          <DepartmentTabs departments={overview} activeId={active.id} />
          <div className='grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'>
            <div className='min-w-0 space-y-6'>
              <HeadCard department={active} />
              <div className='grid grid-cols-3 gap-3'>
                <Stat icon={Inbox} label='Open' value={active.openCount} />
                <Stat
                  icon={Tags}
                  label='Categories'
                  value={active.categoryCount}
                />
                <Stat
                  icon={Users}
                  label='Active staff'
                  value={active.staff.filter((s) => s.isActive).length}
                />
              </div>
            </div>
            <div className='min-w-0'>
              <StaffCard department={active} departments={departments} />
            </div>
          </div>
        </div>
      ) : (
        <p className='text-muted-foreground'>No departments found.</p>
      )}
    </>
  );
}
