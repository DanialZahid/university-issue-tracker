'use client';

import { useState, type ReactNode } from 'react';
import { saveStaff } from '@/actions/admin';
import { FormField } from '@/ui/common/FormField';
import { Input } from '@/ui/common/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/common/select';
import { DepartmentIcon } from '@/ui/shared/department';
import { AdminDialog } from './AdminDialog';

type Staff = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  openAssigned: number;
};

type Props = {
  trigger: ReactNode;
  hint?: string;
  departmentId: string;
  departments: { id: string; name: string }[];
  staff?: Staff;
};

function StaffFields({
  departmentId,
  departments,
  staff,
}: Omit<Props, 'trigger' | 'hint'>) {
  const [department, setDepartment] = useState(departmentId);
  const [active, setActive] = useState(
    staff?.isActive === false ? 'false' : 'true',
  );
  const locked = Boolean(staff && staff.openAssigned > 0);

  return (
    <>
      {staff && <input type='hidden' name='id' value={staff.id} />}
      <FormField label='Name' htmlFor='staffName' required>
        <Input
          id='staffName'
          name='name'
          defaultValue={staff?.name}
          maxLength={80}
          required
        />
      </FormField>
      <FormField label='University email' htmlFor='staffEmail' required>
        <Input
          id='staffEmail'
          name='email'
          type='email'
          defaultValue={staff?.email}
          required
        />
      </FormField>
      <FormField
        label='Department'
        htmlFor='staffDepartment'
        hint={
          locked
            ? 'Has open complaints, so the department is locked for now.'
            : undefined
        }
      >
        <Select
          name='departmentId'
          value={department}
          onValueChange={setDepartment}
          disabled={locked}
        >
          <SelectTrigger id='staffDepartment' className='w-full'>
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
        {locked && (
          <input type='hidden' name='departmentId' value={department} />
        )}
      </FormField>
      <FormField
        label='Status'
        htmlFor='staffStatus'
        hint='Inactive staff stay on past complaints but are not offered for new ones.'
      >
        <Select name='isActive' value={active} onValueChange={setActive}>
          <SelectTrigger id='staffStatus' className='w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position='popper'>
            <SelectItem value='true'>Active</SelectItem>
            <SelectItem value='false'>Inactive</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
    </>
  );
}

export function StaffDialog({ trigger, hint, ...props }: Props) {
  const editing = Boolean(props.staff);
  return (
    <AdminDialog
      trigger={trigger}
      hint={hint}
      title={editing ? 'Edit staff member' : 'Add staff member'}
      description={
        editing
          ? 'Changes apply to future assignments.'
          : 'Staff can be assigned to complaints in their department.'
      }
      action={saveStaff}
      submitLabel={editing ? 'Save changes' : 'Add staff member'}
    >
      <StaffFields {...props} />
    </AdminDialog>
  );
}
