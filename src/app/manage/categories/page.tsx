import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MapPin, Pencil, Plus, Tags } from 'lucide-react';
import { removeCategory, removeLocation } from '@/actions/admin';
import {
  getCategoriesOverview,
  getDepartmentOptions,
  getLocationsOverview,
  type CategoryOverview,
  type LocationOverview,
} from '@/db/admin';
import { Button } from '@/ui/common/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/ui/common/table';
import { LinkTabs } from '@/ui/common/LinkTabs';
import { AddLocationForm, CategoryDialog, ConfirmDelete } from '@/ui/manage';
import { DepartmentIcon } from '@/ui/shared/department';
import { PageHeader } from '@/ui/shared/layout';
import { NO_PLACE } from '@/schemas/complaint';
import { formatEffort } from '@/utils/effort';
import { getRealSuperuser } from '@/utils/session';

export const metadata: Metadata = { title: 'Categories and locations' };

type Props = { searchParams: Promise<{ tab?: string }> };

function usedBy(count: number) {
  return `Used by ${count.toLocaleString('en-US')} ${count === 1 ? 'complaint' : 'complaints'}.`;
}

function CategoriesPanel({
  categories,
  departments,
}: {
  categories: CategoryOverview[];
  departments: { id: string; name: string }[];
}) {
  return (
    <section className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='text-sm text-muted-foreground'>
          New complaints go to the department that handles their category.
        </p>
        <CategoryDialog
          departments={departments}
          trigger={
            <Button size='sm'>
              <Plus />
              Add category
            </Button>
          }
        />
      </div>
      <div className='overflow-x-auto rounded-xl border bg-card'>
        <Table>
          <TableHeader>
            <TableRow className='bg-muted/50 hover:bg-muted/50'>
              <TableHead className='pl-4'>Category</TableHead>
              <TableHead>Handled by</TableHead>
              <TableHead>Effort</TableHead>
              <TableHead className='text-right'>Open</TableHead>
              <TableHead className='text-right'>Total</TableHead>
              <TableHead className='w-24 pr-4'>
                <span className='sr-only'>Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((c) => (
              <TableRow key={c.id}>
                <TableCell className='max-w-md min-w-56 py-3 pl-4 whitespace-normal'>
                  <p className='font-medium'>{c.name}</p>
                  {c.description && (
                    <p className='mt-0.5 text-sm text-muted-foreground'>
                      {c.description}
                    </p>
                  )}
                </TableCell>
                <TableCell>
                  <span className='inline-flex items-center gap-2'>
                    <DepartmentIcon
                      name={c.departmentName}
                      className='size-4 text-muted-foreground'
                    />
                    {c.departmentName}
                  </span>
                </TableCell>
                <TableCell>{formatEffort(c.effortMinutes)}</TableCell>
                <TableCell className='text-right tabular-nums'>
                  {c.openCount.toLocaleString('en-US')}
                </TableCell>
                <TableCell className='text-right tabular-nums'>
                  {c.totalCount.toLocaleString('en-US')}
                </TableCell>
                <TableCell className='pr-4'>
                  <div className='flex justify-end gap-1'>
                    <CategoryDialog
                      departments={departments}
                      category={c}
                      hint='Edit category'
                      trigger={
                        <Button
                          variant='ghost'
                          size='icon-sm'
                          aria-label={`Edit ${c.name}`}
                        >
                          <Pencil />
                        </Button>
                      }
                    />
                    <ConfirmDelete
                      id={c.id}
                      name={c.name}
                      action={removeCategory}
                      blockedReason={
                        c.totalCount > 0 ? usedBy(c.totalCount) : undefined
                      }
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

function LocationsPanel({ locations }: { locations: LocationOverview[] }) {
  return (
    <section className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='text-sm text-muted-foreground'>
          Places submitters can pick. Names are fixed because automatic
          detection matches them, and places in use can&apos;t be deleted.
        </p>
        <AddLocationForm />
      </div>
      <ul className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
        {locations.map((l) => (
          <li
            key={l.id}
            className='flex items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs'
          >
            <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
              <MapPin className='size-4' />
            </span>
            <div className='min-w-0 flex-1'>
              <p className='truncate font-medium'>{l.name}</p>
              <p className='text-sm text-muted-foreground'>
                {l.totalCount === 0
                  ? 'Not used yet'
                  : `${l.totalCount.toLocaleString('en-US')} ${l.totalCount === 1 ? 'complaint' : 'complaints'}`}
              </p>
            </div>
            <ConfirmDelete
              id={l.id}
              name={l.name}
              action={removeLocation}
              blockedReason={
                l.name === NO_PLACE
                  ? 'Built-in option, always available.'
                  : l.totalCount > 0
                    ? usedBy(l.totalCount)
                    : undefined
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function CategoriesPage({ searchParams }: Props) {
  // The real superuser only; "View as" can't open this page.
  if (!(await getRealSuperuser())) notFound();

  const showLocations = (await searchParams).tab === 'locations';
  const [categories, locations, departments] = await Promise.all([
    getCategoriesOverview(),
    getLocationsOverview(),
    getDepartmentOptions(),
  ]);

  return (
    <>
      <PageHeader
        icon={Tags}
        title='Categories and locations'
        description='Choose who handles each category and which places submitters can pick.'
      />
      <div className='space-y-6'>
        <LinkTabs
          label='Categories and locations'
          tabs={[
            {
              href: '/manage/categories',
              label: 'Categories',
              icon: <Tags />,
              count: categories.length,
              active: !showLocations,
            },
            {
              href: '/manage/categories?tab=locations',
              label: 'Locations',
              icon: <MapPin />,
              count: locations.length,
              active: showLocations,
            },
          ]}
        />
        {showLocations ? (
          <LocationsPanel locations={locations} />
        ) : (
          <CategoriesPanel categories={categories} departments={departments} />
        )}
      </div>
    </>
  );
}
