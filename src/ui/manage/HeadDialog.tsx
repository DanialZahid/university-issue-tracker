'use client';

import { UserPen } from 'lucide-react';
import { saveDepartmentHead } from '@/actions/admin';
import { Button } from '@/ui/common/button';
import { FormField } from '@/ui/common/FormField';
import { Input } from '@/ui/common/input';
import { AdminDialog } from './AdminDialog';

type Props = {
  departmentId: string;
  departmentName: string;
  headName: string;
  headEmail: string;
};

export function HeadDialog({
  departmentId,
  departmentName,
  headName,
  headEmail,
}: Props) {
  return (
    <AdminDialog
      trigger={
        <Button variant='outline' size='sm'>
          <UserPen />
          Change head
        </Button>
      }
      title={`${departmentName} head`}
      description='Access moves right away. The previous head becomes a regular Student or Faculty account.'
      action={saveDepartmentHead}
      submitLabel='Save head'
    >
      <input type='hidden' name='departmentId' value={departmentId} />
      <FormField label='Name' htmlFor='headName' required>
        <Input
          id='headName'
          name='headName'
          defaultValue={headName}
          maxLength={80}
          required
        />
      </FormField>
      <FormField
        label='University email'
        htmlFor='headEmail'
        required
        hint='They get head access with this Google account.'
      >
        <Input
          id='headEmail'
          name='headEmail'
          type='email'
          defaultValue={headEmail}
          required
        />
      </FormField>
    </AdminDialog>
  );
}
