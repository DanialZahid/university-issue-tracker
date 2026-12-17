'use server';

import { revalidatePath } from 'next/cache';
import {
  addSubmitterUpdate,
  withdrawComplaint,
  type SubmitterOutcome,
} from '@/db/complaint';
import {
  submitterUpdateSchema,
  withdrawSchema,
} from '@/schemas/submitter-actions';
import { requireUser } from '@/utils/session';
import { formatTicketNumber } from '@/utils/ticket';
import type { ManageActionState } from '@/actions/manage';

const MESSAGES: Record<Exclude<SubmitterOutcome, 'ok'>, string> = {
  'not-found': 'This complaint was not found.',
  archived: 'This complaint is archived.',
  resolved: 'This complaint is already resolved.',
  conflict: 'This complaint just changed. Refresh and try again.',
};

function finish(
  outcome: SubmitterOutcome,
  ticketNumber: number,
  success: string,
): ManageActionState {
  if (outcome !== 'ok') return { status: 'error', message: MESSAGES[outcome] };
  revalidatePath(`/complaints/${formatTicketNumber(ticketNumber)}`);
  revalidatePath('/complaints');
  return { status: 'success', message: success };
}

function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? 'Invalid request.';
}

export async function sendComplaintUpdate(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireUser();
  const parsed = submitterUpdateSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    note: String(formData.get('note') ?? ''),
  });
  if (!parsed.success)
    return { status: 'error', message: firstIssue(parsed.error) };

  const { ticketNumber, note } = parsed.data;
  const outcome = await addSubmitterUpdate(ticketNumber, user.id, note);
  return finish(outcome, ticketNumber, 'Update sent.');
}

export async function withdrawMyComplaint(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const user = await requireUser();
  const parsed = withdrawSchema.safeParse({
    ticketNumber: formData.get('ticketNumber'),
    reason: String(formData.get('reason') ?? ''),
  });
  if (!parsed.success)
    return { status: 'error', message: firstIssue(parsed.error) };

  const { ticketNumber, reason } = parsed.data;
  const outcome = await withdrawComplaint(ticketNumber, user.id, reason);
  return finish(outcome, ticketNumber, 'Complaint withdrawn.');
}
