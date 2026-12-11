'use server';

import { revalidatePath } from 'next/cache';
import {
  addLocationRecord,
  deleteCategoryRecord,
  deleteLocationRecord,
  saveCategoryRecord,
  saveStaffMember,
  setUserRole,
  updateDepartmentHead,
  type AdminOutcome,
  type CatalogOutcome,
} from '@/db/admin';
import {
  categorySchema,
  headSchema,
  locationSchema,
  staffSchema,
} from '@/schemas/admin';
import { getRealSuperuser } from '@/utils/session';
import type { ManageActionState } from '@/actions/manage';

const MESSAGES: Record<Exclude<AdminOutcome | CatalogOutcome, 'ok'>, string> = {
  'name-taken': 'This name is already in use.',
  'in-use': "This is used by complaints, so it can't be deleted.",
  unchanged: 'Nothing changed.',
  'not-found': 'This record no longer exists. Refresh and try again.',
  'not-university': 'Use a university email address.',
  'head-taken': 'This person already heads another department.',
  'email-taken': 'A staff member with this email already exists.',
  'has-open-work':
    'This staff member has open complaints. Reassign them before moving departments.',
};

function finish(
  outcome: AdminOutcome | CatalogOutcome,
  success: string,
  path = '/manage/departments',
): ManageActionState {
  if (outcome !== 'ok') {
    return {
      status: outcome === 'unchanged' ? 'success' : 'error',
      message: MESSAGES[outcome],
    };
  }
  revalidatePath(path);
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

const CATALOG = '/manage/categories';

export async function saveCategory(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const blocked = await denied();
  if (blocked) return blocked;
  const parsed = categorySchema.safeParse({
    id: String(formData.get('id') ?? ''),
    name: String(formData.get('name') ?? ''),
    departmentId: formData.get('departmentId'),
    description: String(formData.get('description') ?? ''),
    effortMinutes: formData.get('effortMinutes'),
  });
  if (!parsed.success)
    return { status: 'error', message: firstIssue(parsed.error) };

  const outcome = await saveCategoryRecord(parsed.data);
  return finish(
    outcome,
    parsed.data.id ? 'Category saved.' : 'Category added.',
    CATALOG,
  );
}

export async function removeCategory(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const blocked = await denied();
  if (blocked) return blocked;
  const outcome = await deleteCategoryRecord(String(formData.get('id') ?? ''));
  return finish(outcome, 'Category deleted.', CATALOG);
}

export async function addLocation(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const blocked = await denied();
  if (blocked) return blocked;
  const parsed = locationSchema.safeParse({
    name: String(formData.get('name') ?? ''),
  });
  if (!parsed.success)
    return { status: 'error', message: firstIssue(parsed.error) };

  const outcome = await addLocationRecord(parsed.data.name);
  return finish(outcome, 'Location added.', CATALOG);
}

export async function removeLocation(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const blocked = await denied();
  if (blocked) return blocked;
  const outcome = await deleteLocationRecord(String(formData.get('id') ?? ''));
  return finish(outcome, 'Location deleted.', CATALOG);
}

export async function changeUserRole(
  _prev: ManageActionState,
  formData: FormData,
): Promise<ManageActionState> {
  const blocked = await denied();
  if (blocked) return blocked;
  const role = formData.get('role');
  if (role !== 'STUDENT' && role !== 'FACULTY') {
    return { status: 'error', message: 'Choose Student or Faculty.' };
  }
  const outcome = await setUserRole(String(formData.get('userId') ?? ''), role);
  if (outcome === 'in-use') {
    return {
      status: 'error',
      message:
        "Head and superuser roles are set elsewhere and can't be changed here.",
    };
  }
  return finish(outcome, 'Role saved.', '/manage/users');
}
