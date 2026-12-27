'use client';

import { UserRoundPlus } from 'lucide-react';
import { updateAssignee } from '@/actions/manage';
import { Button } from '@/ui/common/button';
import { Label } from '@/ui/common/label';
import { formatEffort } from '@/utils/effort';
import { AdminDialog } from './AdminDialog';

type StaffOption = {
  id: string;
  name: string;
  open: number;
  minutes: number;
};

type Props = {
  ticketNumber: number;
  assignee: { id: string; name: string } | null;
  // Active staff of the complaint's department, least loaded first.
  staff: StaffOption[];
  // Archived or resolved complaints keep their assignment.
  locked: boolean;
};

function Choice({
  value,
  checked,
  name,
  detail,
  tag,
}: {
  value: string;
  checked: boolean;
  name: string;
  detail: string;
  tag?: string;
}) {
  return (
    <label className='flex cursor-pointer items-center gap-3 rounded-lg border bg-card p-3 text-sm has-checked:border-blue-600 has-checked:bg-blue-50 has-focus-visible:ring-2 has-focus-visible:ring-ring'>
      <input
        type='radio'
        name='staffId'
        value={value}
        defaultChecked={checked}
        required
        className='size-4 shrink-0 accent-blue-600'
      />
      <span className='min-w-0 flex-1'>
        <span className='block font-medium wrap-break-word'>{name}</span>
        <span className='block text-muted-foreground'>{detail}</span>
      </span>
      {tag && (
        <span className='shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700'>
          {tag}
        </span>
      )}
    </label>
  );
}

export function AssignStaff({ ticketNumber, assignee, staff, locked }: Props) {
  const suggestedId = staff[0]?.id;
  // An assignee who is now inactive is not listed, so fall back to the suggestion.
  const selectedId = staff.some((s) => s.id === assignee?.id)
    ? assignee?.id
    : suggestedId;
  const nobody = !assignee && staff.length === 0;

  return (
    <div className='space-y-3'>
      <Label>Assigned staff</Label>
      <p className='text-base font-medium'>
        {assignee?.name ?? 'Not assigned'}
      </p>
      <AdminDialog
        trigger={
          <Button
            variant='outline'
            className='w-full'
            disabled={locked || nobody}
          >
            <UserRoundPlus />
            {assignee ? 'Change assignee' : 'Assign staff'}
          </Button>
        }
        title='Assign staff'
        description='Staff of this department, least loaded first.'
        action={updateAssignee}
        submitLabel='Save assignment'
      >
        <input type='hidden' name='ticketNumber' value={ticketNumber} />
        <input type='hidden' name='expected' value={assignee?.id ?? ''} />
        <div className='max-h-[50vh] space-y-2 overflow-y-auto p-0.5'>
          {staff.map((s) => (
            <Choice
              key={s.id}
              value={s.id}
              checked={s.id === selectedId}
              name={s.name}
              detail={
                s.open === 0
                  ? 'No open work'
                  : `${formatEffort(s.minutes)} · ${s.open} open`
              }
              tag={
                s.id === assignee?.id
                  ? 'Current'
                  : s.id === suggestedId
                    ? 'Suggested'
                    : undefined
              }
            />
          ))}
          {assignee && (
            <Choice
              value=''
              checked={false}
              name='Nobody'
              detail='Remove the current assignment.'
            />
          )}
        </div>
      </AdminDialog>
      <p className='text-xs leading-relaxed text-muted-foreground'>
        {locked
          ? 'Resolved and archived complaints cannot be reassigned.'
          : nobody
            ? 'This department has no active staff yet.'
            : 'Forwarding to another department removes the assignment.'}
      </p>
    </div>
  );
}
