'use server';

import { revalidatePath } from 'next/cache';
import {
  saveStaffMember,
  updateDepartmentHead,
  type AdminOutcome,
} from '@/db/admin';
import { headSchema, staffSchema } from '@/schemas/admin';
import { getRealSuperuser } from '@/utils/session';
import type { ManageActionState } from '@/actions/manage';

const MESSAGES: Record<Exclude<AdminOutcome, 'ok'>, string> = {
  unchanged: 'Nothing changed.',
  'not-found': 'This record no longer exists. Refresh and try again.',
  'not-university': 'Use a university email address.',
  'head-taken': 'This person already heads another department.',
  'email-taken': 'A staff member with this email already exists.',
  'has-open-work':
    'This staff member has open complaints. Reassign them before moving departments.',
};

function finish(outcome: AdminOutcome, success: string): ManageActionState {
  if (outcome !== 'ok') {
    return {
      status: outcome === 'unchanged' ? 'success' : 'error',
      message: MESSAGES[outcome],
    };
  }
  revalidatePath('/manage/departments');
  return { status: 'success', message: success };
}

// The real superuser account only, so the "View as" demo can never grant this.
async function denied(): Promise<ManageActionState | null> {
  const user = await getRealSuperuser();
  return user
    ? null
    : { status: 'error', message: 'Only the superuser can do this.' };
}

function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? 'Invalid request.';
}

export async function saveDepartmentHead(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const blocked = await denied();
  if (blocked) return blocked;
  const parsed = headSchema.safeParse({
    departmentId: formData.get('departmentId'),
    headName: String(formData.get('headName') ?? ''),
    headEmail: String(formData.get('headEmail') ?? ''),
  });
  if (!parsed.success)
    return { status: 'error', message: firstIssue(parsed.error) };

  const outcome = await updateDepartmentHead(parsed.data);
  return finish(outcome, 'Department head saved.');
}

export async function saveStaff(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const blocked = await denied();
  if (blocked) return blocked;
  const parsed = staffSchema.safeParse({
    id: String(formData.get('id') ?? ''),
    departmentId: formData.get('departmentId'),
    name: String(formData.get('name') ?? ''),
    email: String(formData.get('email') ?? ''),
    isActive: formData.get('isActive') ?? 'true',
  });
  if (!parsed.success)
    return { status: 'error', message: firstIssue(parsed.error) };

  const outcome = await saveStaffMember(parsed.data);
  return finish(
    outcome,
    parsed.data.id ? 'Staff member saved.' : 'Staff member added.',
  );
}
