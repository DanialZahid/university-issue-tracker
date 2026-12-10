'use client';

import { useState, type ReactNode } from 'react';
import { saveCategory } from '@/actions/admin';
import { EFFORT_OPTIONS } from '@/schemas/admin';
import { FormField } from '@/ui/common/FormField';
import { Input } from '@/ui/common/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/common/select';
import { Textarea } from '@/ui/common/textarea';
import { DepartmentIcon } from '@/ui/shared/department';
import { formatEffort } from '@/utils/effort';
import { AdminDialog } from './AdminDialog';

type Category = {
  id: string;
  name: string;
  description: string;
  effortMinutes: number;
  departmentId: string;
};

type Props = {
  trigger: ReactNode;
  hint?: string;
  departments: { id: string; name: string }[];
  category?: Category;
};

function CategoryFields({
  departments,
  category,
}: Omit<Props, 'trigger' | 'hint'>) {
  const [department, setDepartment] = useState(
    category?.departmentId ?? departments[0]?.id ?? '',
  );
  const [effort, setEffort] = useState(String(category?.effortMinutes ?? 60));

  return (
    <>
      {category ? (
        <input type='hidden' name='id' value={category.id} />
      ) : (
        <FormField
          label='Name'
          htmlFor='categoryName'
          required
          hint='Names can’t be changed later. Automatic detection only knows the built-in categories, so submitters pick new ones by hand.'
        >
          <Input id='categoryName' name='name' maxLength={40} required />
        </FormField>
      )}
      <FormField
        label='Handled by'
        htmlFor='categoryDepartment'
        hint={
          category
            ? 'New complaints in this category go to this department.'
            : undefined
        }
      >
        <Select
          name='departmentId'
          value={department}
          onValueChange={setDepartment}
        >
          <SelectTrigger id='categoryDepartment' className='w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position='popper'>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                <span className='inline-flex items-center gap-2'>
                  <DepartmentIcon
                    name={d.name}
                    className='size-4 text-muted-foreground'
                  />
                  {d.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField
        label='Effort estimate'
        htmlFor='categoryEffort'
        hint='Typical time to resolve one complaint. Used for staff workload.'
      >
        <Select name='effortMinutes' value={effort} onValueChange={setEffort}>
          <SelectTrigger id='categoryEffort' className='w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position='popper'>
            {EFFORT_OPTIONS.map((minutes) => (
              <SelectItem key={minutes} value={String(minutes)}>
                {formatEffort(minutes)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField
        label='Description'
        htmlFor='categoryDescription'
        hint='Optional. Up to 200 characters.'
      >
        <Textarea
          id='categoryDescription'
          name='description'
          defaultValue={category?.description}
          maxLength={200}
          rows={3}
        />
      </FormField>
    </>
  );
}

export function CategoryDialog({ trigger, hint, ...props }: Props) {
  const editing = props.category;
  return (
    <AdminDialog
      trigger={trigger}
      hint={hint}
      title={editing ? editing.name : 'Add category'}
      description={
        editing
          ? 'Change who handles it, its effort estimate, or its description.'
          : 'A new category appears on the submit form right away.'
      }
      action={saveCategory}
      submitLabel={editing ? 'Save changes' : 'Add category'}
    >
      <CategoryFields {...props} />
    </AdminDialog>
  );
}
