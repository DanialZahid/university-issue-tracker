import type { ComponentProps } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  Building2,
  CircleDashed,
  CirclePause,
  Inbox,
  Pencil,
  UserPlus,
  UserRound,
  Users,
} from 'lucide-react';
import { getDepartmentsOverview, type DepartmentOverview } from '@/db/admin';
import { Button } from '@/ui/common/button';
import { Hint } from '@/ui/common/Hint';
import { HeadDialog, StaffDialog } from '@/ui/manage';
import { DepartmentIcon } from '@/ui/shared/department';
import { PageHeader } from '@/ui/shared/layout';
import { getRealSuperuser } from '@/utils/session';

export const metadata: Metadata = { title: 'Departments and staff' };

function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`;
}

// Spreads props so it can be a tooltip trigger.
function Pill({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      {...props}
      className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] leading-none font-medium whitespace-nowrap [&_svg]:size-3.5 ${className}`}
    />
  );
}

function DepartmentCard({
  department: d,
  departments,
}: {
  department: DepartmentOverview;
  departments: { id: string; name: string }[];
}) {
  return (
    <section className='flex min-w-0 flex-col gap-5 rounded-xl border bg-card p-5 shadow-xs'>
      <div className='flex items-center gap-3'>
        <span className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary'>
          <DepartmentIcon name={d.name} className='size-5' />
        </span>
        <div className='min-w-0'>
          <h2 className='truncate text-lg font-semibold'>{d.name}</h2>
          <p className='text-sm text-muted-foreground'>
            {plural(d.openCount, 'open complaint')} ·{' '}
            {plural(d.categoryCount, 'category', 'categories')} ·{' '}
            {plural(d.staff.length, 'staff member')}
          </p>
        </div>
      </div>

      <div className='flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3'>
        <div className='flex min-w-0 items-center gap-3'>
          <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-background text-muted-foreground ring-1 ring-border'>
            <UserRound className='size-4' />
          </span>
          <div className='min-w-0'>
            <p className='text-sm text-muted-foreground'>Department head</p>
            <p className='flex flex-wrap items-center gap-2 font-medium'>
              <span className='truncate'>{d.headName}</span>
              {!d.headSignedIn && (
                <Hint label='Head access starts when they first sign in.'>
                  <Pill className='bg-amber-100 text-amber-800'>
                    <CircleDashed />
                    Not signed in yet
                  </Pill>
                </Hint>
              )}
            </p>
            <p className='truncate text-sm text-muted-foreground'>
              {d.headEmail}
            </p>
          </div>
        </div>
        <HeadDialog
          departmentId={d.id}
          departmentName={d.name}
          headName={d.headName}
          headEmail={d.headEmail}
        />
      </div>

      <div className='space-y-2'>
        <div className='flex items-center justify-between gap-2'>
          <h3 className='flex items-center gap-2 text-sm font-medium'>
            <Users className='size-4 text-muted-foreground' />
            Staff
          </h3>
          <StaffDialog
            departmentId={d.id}
            departments={departments}
            trigger={
              <Button variant='ghost' size='sm'>
                <UserPlus />
                Add staff
              </Button>
            }
          />
        </div>
        {d.staff.length === 0 ? (
          <p className='rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground'>
            No staff in this department yet.
          </p>
        ) : (
          <ul className='divide-y rounded-lg border'>
            {d.staff.map((s) => (
              <li key={s.id} className='flex items-center gap-3 px-3 py-2.5'>
                <div className='min-w-0 flex-1'>
                  <p
                    className={
                      s.isActive
                        ? 'truncate font-medium'
                        : 'truncate font-medium text-muted-foreground'
                    }
                  >
                    {s.name}
                  </p>
                  <p className='truncate text-sm text-muted-foreground'>
                    {s.email}
                  </p>
                </div>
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
                      {s.openAssigned} open
                    </Pill>
                  </Hint>
                )}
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
      </div>
    </section>
  );
}

export default async function DepartmentsPage() {
  // The real superuser only; "View as" can't open this page.
  if (!(await getRealSuperuser())) notFound();

  const overview = await getDepartmentsOverview();
  const departments = overview.map((d) => ({ id: d.id, name: d.name }));

  return (
    <>
      <PageHeader
        icon={Building2}
        title='Departments and staff'
        description='Set who heads each department and keep staff lists current.'
      />
      <div className='grid gap-6 lg:grid-cols-2'>
        {overview.map((d) => (
          <DepartmentCard key={d.id} department={d} departments={departments} />
        ))}
      </div>
    </>
  );
}
