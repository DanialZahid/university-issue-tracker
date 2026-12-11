'use client';

import { useState } from 'react';
import { UserCog } from 'lucide-react';
import { changeUserRole } from '@/actions/admin';
import { Button } from '@/ui/common/button';
import { FormField } from '@/ui/common/FormField';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/common/select';
// Direct path: the layout barrel also exports server-only components.
import { RoleIcon } from '@/ui/shared/layout/RoleIcon';
import { AdminDialog } from './AdminDialog';

type Props = {
  userId: string;
  name: string;
  role: 'STUDENT' | 'FACULTY';
};

function RoleField({ role }: { role: Props['role'] }) {
  const [value, setValue] = useState<string>(role);
  return (
    <FormField
      label='Role'
      htmlFor='userRole'
      hint='Applies on their next page load. Department heads are set on the Departments page.'
    >
      <Select name='role' value={value} onValueChange={setValue}>
        <SelectTrigger id='userRole' className='w-full'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent position='popper'>
          {(['STUDENT', 'FACULTY'] as const).map((r) => (
            <SelectItem key={r} value={r}>
              <span className='inline-flex items-center gap-2'>
                <RoleIcon role={r} className='size-4 text-muted-foreground' />
                {r === 'STUDENT' ? 'Student' : 'Faculty'}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}

export function RoleDialog({ userId, name, role }: Props) {
  return (
    <AdminDialog
      trigger={
        <Button
          variant='ghost'
          size='icon-sm'
          aria-label={`Change role for ${name}`}
        >
          <UserCog />
        </Button>
      }
      hint='Change role'
      title='Change role'
      description={name}
      action={changeUserRole}
      submitLabel='Save role'
    >
      <input type='hidden' name='userId' value={userId} />
      <RoleField role={role} />
    </AdminDialog>
  );
}
