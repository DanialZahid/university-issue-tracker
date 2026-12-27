import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { UserRole } from '@/generated/prisma/enums';
import { SearchX, Users } from 'lucide-react';
import {
  getUsersPage,
  isRoleFilter,
  USERS_PAGE_SIZE,
  type UserRow,
} from '@/db/admin';
import { EmptyState } from '@/ui/common/EmptyState';
import { Hint } from '@/ui/common/Hint';
import { LinkTabs } from '@/ui/common/LinkTabs';
import { PageNav } from '@/ui/common/PageNav';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/ui/common/table';
import { RoleDialog, UserSearch } from '@/ui/manage';
import { DepartmentIcon } from '@/ui/shared/department';
import { PageHeader } from '@/ui/shared/layout';
import { RoleIcon } from '@/ui/shared/layout/RoleIcon';
import { formatDate, formatDateTime, isoDate } from '@/utils/date';
import { withQuery } from '@/utils/query';
import { roleLabels } from '@/utils/role';
import { getRealSuperuser } from '@/utils/session';

export const metadata: Metadata = { title: 'Users and roles' };

type Props = {
  searchParams: Promise<{ role?: string; q?: string; page?: string }>;
};

const TABS = [
  { key: undefined, label: 'All', icon: <Users /> },
  { key: 'students', label: 'Students', icon: <RoleIcon role='STUDENT' /> },
  { key: 'faculty', label: 'Faculty', icon: <RoleIcon role='FACULTY' /> },
  { key: 'heads', label: 'Heads', icon: <RoleIcon role='DEPARTMENT_HEAD' /> },
  {
    key: 'superusers',
    label: 'Superusers',
    icon: <RoleIcon role='SUPERUSER' />,
  },
] as const;

function RoleCell({ user }: { user: UserRow }) {
  return (
    <span className='inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[13px] leading-none font-medium whitespace-nowrap text-primary'>
      <RoleIcon role={user.role} className='size-3.5' />
      {roleLabels[user.role]}
    </span>
  );
}

function RoleAction({ user }: { user: UserRow }) {
  if (user.role === UserRole.STUDENT || user.role === UserRole.FACULTY) {
    return <RoleDialog userId={user.id} name={user.name} role={user.role} />;
  }
  return (
    <Hint
      label={
        user.role === UserRole.SUPERUSER
          ? 'Set in the server settings.'
          : 'Set on the Departments page.'
      }
    >
      <span className='inline-flex size-8 items-center justify-center text-muted-foreground/50'>
        <RoleIcon role={user.role} className='size-4' />
      </span>
    </Hint>
  );
}

export default async function UsersPage({ searchParams }: Props) {
  // The real superuser only; "View as" can't open this page.
  if (!(await getRealSuperuser())) notFound();

  const raw = await searchParams;
  const role = isRoleFilter(raw.role) ? raw.role : undefined;
  const q = (raw.q ?? '').trim().slice(0, 80);
  const page = Math.max(1, Number.parseInt(raw.page ?? '1', 10) || 1);
  const { users, total, counts } = await getUsersPage({ q, role, page });
  const totalPages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));
  const query = { role, q: q || undefined };
  if (page > totalPages) {
    redirect(
      withQuery('/manage/users', {
        ...query,
        page: totalPages > 1 ? totalPages : undefined,
      }),
    );
  }

  return (
    <>
      <PageHeader
        icon={Users}
        title='Users and roles'
        description='Everyone who has signed in. Switch people between Student and Faculty here.'
      />
      <div className='space-y-6'>
        <LinkTabs
          label='Roles'
          tabs={TABS.map((t) => ({
            href: withQuery('/manage/users', {
              role: t.key,
              q: q || undefined,
            }),
            label: t.label,
            icon: t.icon,
            count: counts[t.key ?? 'all'],
            active: role === t.key,
          }))}
        />
        <UserSearch />
        {users.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title='No users found'
            description='Nobody matches this search. Try a different name or email.'
          />
        ) : (
          <>
            <p className='flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground'>
              <span>
                <span className='font-semibold text-foreground tabular-nums'>
                  {total.toLocaleString('en-US')}
                </span>{' '}
                {total === 1 ? 'user' : 'users'}
              </span>
              {totalPages > 1 && (
                <>
                  <span aria-hidden='true'>·</span>
                  <span className='tabular-nums'>
                    Page {page} of {totalPages.toLocaleString('en-US')}
                  </span>
                </>
              )}
            </p>
            <div className='overflow-x-auto rounded-xl border bg-card'>
              <Table>
                <TableHeader>
                  <TableRow className='bg-muted/50 hover:bg-muted/50'>
                    <TableHead className='pl-4'>User</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead className='text-right'>Complaints</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className='w-16 pr-4'>
                      <span className='sr-only'>Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className='min-w-64 py-3 pl-4'>
                        <div className='flex items-center gap-3'>
                          <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary'>
                            {u.name.trim().charAt(0).toUpperCase() || '?'}
                          </span>
                          <div className='min-w-0'>
                            <p className='truncate font-medium'>{u.name}</p>
                            <p className='truncate text-sm text-muted-foreground'>
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <RoleCell user={u} />
                      </TableCell>
                      <TableCell>
                        {u.departmentName ? (
                          <span className='inline-flex items-center gap-2'>
                            <DepartmentIcon
                              name={u.departmentName}
                              className='size-4 text-muted-foreground'
                            />
                            {u.departmentName}
                          </span>
                        ) : (
                          <span className='text-muted-foreground'>None</span>
                        )}
                      </TableCell>
                      <TableCell className='text-right tabular-nums'>
                        {u.complaintCount.toLocaleString('en-US')}
                      </TableCell>
                      <TableCell className='whitespace-nowrap'>
                        <Hint label={formatDateTime(u.joinedAt)}>
                          <time dateTime={isoDate(u.joinedAt)}>
                            {formatDate(u.joinedAt)}
                          </time>
                        </Hint>
                      </TableCell>
                      <TableCell className='pr-4'>
                        <div className='flex justify-end'>
                          <RoleAction user={u} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <PageNav
              page={page}
              totalPages={totalPages}
              basePath='/manage/users'
              query={query}
            />
          </>
        )}
      </div>
    </>
  );
}
