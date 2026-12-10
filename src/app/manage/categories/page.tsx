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
import { TabsContent, TabsList, TabsTrigger } from '@/ui/common/tabs';
import {
  AddLocationForm,
  CategoryDialog,
  ConfirmDelete,
  UrlTabs,
} from '@/ui/manage';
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
    <section className='space-y-4 rounded-xl border bg-card p-5 shadow-xs'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='text-sm text-muted-foreground'>
          The department a category belongs to handles its new complaints.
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
      <div className='overflow-x-auto rounded-lg border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Category</TableHead>
              <TableHead>Handled by</TableHead>
              <TableHead>Effort</TableHead>
              <TableHead className='text-right'>Open</TableHead>
              <TableHead className='text-right'>Total</TableHead>
              <TableHead className='w-24'>
                <span className='sr-only'>Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((c) => (
              <TableRow key={c.id}>
                <TableCell className='max-w-md min-w-56 whitespace-normal'>
                  <p className='font-medium'>{c.name}</p>
                  {c.description && (
                    <p className='text-sm text-muted-foreground'>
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
                <TableCell>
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
    <section className='space-y-4 rounded-xl border bg-card p-5 shadow-xs'>
      <div className='max-w-xl space-y-2'>
        <p className='text-sm text-muted-foreground'>
          Places submitters can choose. Names can&apos;t be changed because
          automatic detection matches them, and places in use can&apos;t be
          deleted.
        </p>
        <AddLocationForm />
      </div>
      <ul className='grid gap-2 sm:grid-cols-2 xl:grid-cols-3'>
        {locations.map((l) => (
          <li
            key={l.id}
            className='flex items-center gap-3 rounded-lg border px-3 py-2'
          >
            <MapPin className='size-4 shrink-0 text-muted-foreground' />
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

  const { tab } = await searchParams;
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
      <UrlTabs value={tab === 'locations' ? 'locations' : 'categories'}>
        <TabsList>
          <TabsTrigger value='categories' className='px-3'>
            <Tags />
            Categories ({categories.length})
          </TabsTrigger>
          <TabsTrigger value='locations' className='px-3'>
            <MapPin />
            Locations ({locations.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value='categories'>
          <CategoriesPanel categories={categories} departments={departments} />
        </TabsContent>
        <TabsContent value='locations'>
          <LocationsPanel locations={locations} />
        </TabsContent>
      </UrlTabs>
    </>
  );
}
