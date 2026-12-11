'use client';

import { Plus } from 'lucide-react';
import { addLocation } from '@/actions/admin';
import { Button } from '@/ui/common/button';
import { FormField } from '@/ui/common/FormField';
import { Input } from '@/ui/common/input';
import { AdminDialog } from './AdminDialog';

export function LocationDialog() {
  return (
    <AdminDialog
      trigger={
        <Button>
          <Plus />
          Add location
        </Button>
      }
      title='Add location'
      description='A new place appears on the submit form right away.'
      action={addLocation}
      submitLabel='Add location'
    >
      <FormField
        label='Name'
        htmlFor='locationName'
        required
        hint='Names can’t be changed later. For example: Library or Block D.'
      >
        <Input id='locationName' name='name' maxLength={40} required />
      </FormField>
    </AdminDialog>
  );
}
