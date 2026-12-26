'use server';

import { revalidatePath } from 'next/cache';
import { priorityLabels } from '@/automation/priority-detection';
import {
  changeEffort,
  changePriority,
  changeStatus,
  addNote,
  assignStaff,
  forwardComplaint,
  requestInfo,
  setArchived,
  type UpdateOutcome,
} from '@/db/manage';
import { linkDuplicate, unlinkDuplicate } from '@/db/duplicates';
import {
  assignStaffSchema,
  effortUpdateSchema,
  priorityUpdateSchema,
  statusUpdateSchema,
  archiveSchema,
  forwardSchema,
  noteSchema,
  requestInfoSchema,
  duplicateSchema,
  unlinkDuplicateSchema,
} from '@/schemas/manage-actions';
import { statusLabels } from '@/utils/complaint-labels';
import { formatEffort } from '@/utils/effort';
import { requireManager } from '@/utils/session';
import { formatTicketNumber } from '@/utils/ticket';
import { redirect } from 'next/navigation';
import { UserRole } from '@/generated/prisma/enums';
import { withQuery } from '@/utils/query';
import { backQuery } from '@/schemas/queue-filters';

export type ManageActionState =
  { status: 'idle' } | { status: 'success' | 'error'; message: string };

const MESSAGES: Record<Exclude<UpdateOutcome, 'ok'>, string> = {
  unchanged: 'Nothing changed.',
  'not-found': 'This complaint was not found in your department.',
  archived: 'Restore this complaint from the archive first.',
  conflict: 'Someone else just changed this complaint. Refresh and try again.',
  invalid: 'That option is no longer available. Refresh and try again.',
  'not-resolved': 'Only resolved complaints can be archived.',
  resolved: 'This complaint is already resolved.',
  'already-requested':
    'You already asked for more information. Wait for the submitter to reply.',
};

function finish(
  outcome: UpdateOutcome,
  ticketNumber: number,
  success: string,
): ManageActionState {
  if (outcome !== 'ok') {
    return {
      status: outcome === 'unchanged' ? 'success' : 'error',
      message: MESSAGES[outcome],
    };
  }
  revalidatePath(`/manage/complaints/${formatTicketNumber(ticketNumber)}`);
  revalidatePath('/manage');
  return { status: 'success', message: success };
}

export async function updateStatus(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = statusUpdateSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    status: formData.get('status'),
    expected: formData.get('expected'),
  });
  if (!parsed.success) return { status: 'error', message: 'Invalid request.' };

  const { ticketNumber, status, expected } = parsed.data;
  const outcome = await changeStatus(user, ticketNumber, status, expected);
  return finish(
    outcome,
    ticketNumber,
    `Status set to ${statusLabels[status]}.`,
  );
}

export async function updatePriority(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = priorityUpdateSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    priority: formData.get('priority'),
    expected: formData.get('expected'),
  });
  if (!parsed.success) return { status: 'error', message: 'Invalid request.' };

  const { ticketNumber, priority, expected } = parsed.data;
  const outcome = await changePriority(user, ticketNumber, priority, expected);
  return finish(
    outcome,
    ticketNumber,
    `Priority set to ${priorityLabels[priority]}.`,
  );
}

export async function updateEffort(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = effortUpdateSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    effort: formData.get('effort'),
    expected: formData.get('expected'),
  });
  if (!parsed.success) return { status: 'error', message: 'Invalid request.' };

  const { ticketNumber, effort, expected } = parsed.data;
  const outcome = await changeEffort(user, ticketNumber, effort, expected);
  return finish(
    outcome,
    ticketNumber,
    `Effort estimate set to ${formatEffort(effort)}.`,
  );
}

export async function updateAssignee(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = assignStaffSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    staffId: formData.get('staffId'),
    expected: formData.get('expected'),
  });
  if (!parsed.success)
    return { status: 'error', message: 'Choose a staff member.' };

  const { ticketNumber, staffId, expected } = parsed.data;
  const outcome = await assignStaff(user, ticketNumber, staffId, expected);
  return finish(
    outcome,
    ticketNumber,
    staffId ? 'Staff member assigned.' : 'Assignment removed.',
  );
}

function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? 'Invalid request.';
}

export async function forwardToDepartment(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = forwardSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    departmentId: formData.get('departmentId'),
    expected: formData.get('expected'),
    reason: String(formData.get('reason') ?? ''),
  });
  if (!parsed.success)
    return { status: 'error', message: firstIssue(parsed.error) };

  const { ticketNumber, departmentId, expected, reason } = parsed.data;
  const outcome = await forwardComplaint(
    user,
    ticketNumber,
    departmentId,
    expected,
    reason,
  );

  // A head loses access once it leaves their department: back to the dashboard.
  if (outcome === 'ok' && user.role !== UserRole.SUPERUSER) {
    revalidatePath('/manage');
    redirect(
      withQuery('/manage', {
        ...backQuery(formData.get('back')),
        forwarded: formatTicketNumber(ticketNumber),
      }),
    );
  }
  return finish(outcome, ticketNumber, 'Complaint forwarded.');
}

export async function addComplaintNote(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = noteSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    note: String(formData.get('note') ?? ''),
    visibility: formData.get('visible') ? 'VISIBLE' : 'INTERNAL',
  });
  if (!parsed.success)
    return { status: 'error', message: firstIssue(parsed.error) };

  const { ticketNumber, note, visibility } = parsed.data;
  const outcome = await addNote(user, ticketNumber, note, visibility);
  return finish(
    outcome,
    ticketNumber,
    visibility === 'VISIBLE' ? 'Reply sent.' : 'Note added.',
  );
}

export async function requestMoreInfo(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = requestInfoSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    message: String(formData.get('message') ?? ''),
  });
  if (!parsed.success)
    return { status: 'error', message: firstIssue(parsed.error) };

  const { ticketNumber, message } = parsed.data;
  const outcome = await requestInfo(user, ticketNumber, message);
  return finish(outcome, ticketNumber, 'Request sent to the submitter.');
}

export async function toggleArchive(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = archiveSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    archive: formData.get('archive'),
  });
  if (!parsed.success) return { status: 'error', message: 'Invalid request.' };

  const { ticketNumber, archive } = parsed.data;
  const outcome = await setArchived(user, ticketNumber, archive === 'archive');
  return finish(
    outcome,
    ticketNumber,
    archive === 'archive' ? 'Complaint archived.' : 'Complaint restored.',
  );
}

export async function markDuplicate(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = duplicateSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    original: formData.get('original'),
  });
  if (!parsed.success) return { status: 'error', message: 'Invalid request.' };

  const { ticketNumber, original } = parsed.data;
  const outcome = await linkDuplicate(user, ticketNumber, original);
  return finish(outcome, ticketNumber, 'Marked as a duplicate.');
}

export async function removeDuplicate(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireManager();
  const parsed = unlinkDuplicateSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
  });
  if (!parsed.success) return { status: 'error', message: 'Invalid request.' };

  const { ticketNumber } = parsed.data;
  const outcome = await unlinkDuplicate(user, ticketNumber);
  return finish(outcome, ticketNumber, 'Duplicate link removed.');
}
