import 'server-only';
import { prisma } from '@/db/client';
import { Prisma } from '@/generated/prisma/client';
import { UserRole } from '@/generated/prisma/enums';
import type { CategoryInput, HeadInput, StaffInput } from '@/schemas/admin';
import { NO_PLACE } from '@/schemas/complaint';
import {
  isStudentEmail,
  isSuperuserEmail,
  isUniversityEmail,
} from '@/utils/auth-policy';

const OPEN = { status: { not: 'RESOLVED' } } as const;

export async function getDepartmentsOverview() {
  const [departments, openCounts] = await Promise.all([
    prisma.department.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        headName: true,
        headEmail: true,
        _count: { select: { categories: true } },
        staff: {
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
            _count: { select: { assignedComplaints: { where: OPEN } } },
          },
        },
      },
    }),
    prisma.complaint.groupBy({
      by: ['departmentId'],
      where: OPEN,
      _count: { _all: true },
    }),
  ]);

  const headUsers = await prisma.user.findMany({
    where: { email: { in: departments.map((d) => d.headEmail) } },
    select: { email: true },
  });
  const signedIn = new Set(headUsers.map((u) => u.email));
  const open = new Map(openCounts.map((c) => [c.departmentId, c._count._all]));

  return departments.map((d) => ({
    id: d.id,
    name: d.name,
    headName: d.headName,
    headEmail: d.headEmail,
    headSignedIn: signedIn.has(d.headEmail),
    categoryCount: d._count.categories,
    openCount: open.get(d.id) ?? 0,
    staff: d.staff.map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      isActive: s.isActive,
      openAssigned: s._count.assignedComplaints,
    })),
  }));
}

export type DepartmentOverview = Awaited<
  ReturnType<typeof getDepartmentsOverview>
>[number];

export type AdminOutcome =
  | 'ok'
  | 'unchanged'
  | 'not-found'
  | 'not-university'
  | 'head-taken'
  | 'email-taken'
  | 'has-open-work';

function fallbackRole(email: string) {
  return isStudentEmail(email) ? UserRole.STUDENT : UserRole.FACULTY;
}

// Moves head access right away: the old head's account loses it and the new
// head's account (if they have signed in before) gains it. Superusers keep
// their role either way.
export async function updateDepartmentHead({
  departmentId,
  headName,
  headEmail,
}: HeadInput): Promise<AdminOutcome> {
  const department = await prisma.department.findUnique({
    where: { id: departmentId },
  });
  if (!department) return 'not-found';

  const emailChanged = department.headEmail !== headEmail;
  if (!emailChanged && department.headName === headName) return 'unchanged';
  if (emailChanged && !isUniversityEmail(headEmail)) return 'not-university';

  if (emailChanged) {
    const other = await prisma.department.findUnique({ where: { headEmail } });
    if (other) return 'head-taken';
  }

  await prisma.$transaction(async (tx) => {
    await tx.department.update({
      where: { id: departmentId },
      data: { headName, headEmail },
    });
    if (!emailChanged) return;

    const oldHead = await tx.user.findUnique({
      where: { email: department.headEmail },
    });
    if (oldHead && !isSuperuserEmail(oldHead.email)) {
      await tx.user.update({
        where: { id: oldHead.id },
        data: { role: fallbackRole(oldHead.email), departmentId: null },
      });
    }

    const newHead = await tx.user.findUnique({ where: { email: headEmail } });
    if (newHead && !isSuperuserEmail(newHead.email)) {
      await tx.user.update({
        where: { id: newHead.id },
        data: { role: UserRole.DEPARTMENT_HEAD, departmentId },
      });
    }
  });
  return 'ok';
}

export async function saveStaffMember({
  id,
  departmentId,
  name,
  email,
  isActive,
}: StaffInput): Promise<AdminOutcome> {
  const department = await prisma.department.findUnique({
    where: { id: departmentId },
    select: { id: true },
  });
  if (!department) return 'not-found';

  const existing = id
    ? await prisma.staffMember.findUnique({
        where: { id },
        include: {
          _count: { select: { assignedComplaints: { where: OPEN } } },
        },
      })
    : null;
  if (id && !existing) return 'not-found';

  // Seed staff use a placeholder domain, so only new or changed emails are checked.
  if (existing?.email !== email && !isUniversityEmail(email)) {
    return 'not-university';
  }

  if (existing) {
    if (
      existing.name === name &&
      existing.email === email &&
      existing.departmentId === departmentId &&
      existing.isActive === isActive
    ) {
      return 'unchanged';
    }
    if (
      existing.departmentId !== departmentId &&
      existing._count.assignedComplaints > 0
    ) {
      return 'has-open-work';
    }
  }

  try {
    if (existing) {
      await prisma.staffMember.update({
        where: { id: existing.id },
        data: { name, email, departmentId, isActive },
      });
    } else {
      await prisma.staffMember.create({
        data: { name, email, departmentId, isActive },
      });
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return 'email-taken';
    }
    throw error;
  }
  return 'ok';
}

export async function getCategoriesOverview() {
  const [categories, openCounts] = await Promise.all([
    prisma.category.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        baseEffortMinutes: true,
        department: { select: { id: true, name: true } },
        _count: { select: { complaints: true } },
      },
    }),
    prisma.complaint.groupBy({
      by: ['categoryId'],
      where: OPEN,
      _count: { _all: true },
    }),
  ]);
  const open = new Map(openCounts.map((c) => [c.categoryId, c._count._all]));
  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description ?? '',
    effortMinutes: c.baseEffortMinutes,
    departmentId: c.department.id,
    departmentName: c.department.name,
    totalCount: c._count.complaints,
    openCount: open.get(c.id) ?? 0,
  }));
}

export type CategoryOverview = Awaited<
  ReturnType<typeof getCategoriesOverview>
>[number];

export async function getLocationsOverview() {
  const locations = await prisma.location.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true, _count: { select: { complaints: true } } },
  });
  return locations.map((l) => ({
    id: l.id,
    name: l.name,
    totalCount: l._count.complaints,
  }));
}

export type LocationOverview = Awaited<
  ReturnType<typeof getLocationsOverview>
>[number];

export type CatalogOutcome =
  'ok' | 'unchanged' | 'not-found' | 'name-taken' | 'in-use';

function isUniqueError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export async function saveCategoryRecord({
  id,
  name,
  departmentId,
  description,
  effortMinutes,
}: CategoryInput): Promise<CatalogOutcome> {
  const department = await prisma.department.findUnique({
    where: { id: departmentId },
    select: { id: true },
  });
  if (!department) return 'not-found';
  const data = {
    departmentId,
    description: description || null,
    baseEffortMinutes: effortMinutes,
  };

  if (id) {
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) return 'not-found';
    if (
      existing.departmentId === data.departmentId &&
      existing.description === data.description &&
      existing.baseEffortMinutes === data.baseEffortMinutes
    ) {
      return 'unchanged';
    }
    // Names stay fixed: detection and routing match categories by name.
    await prisma.category.update({ where: { id }, data });
    return 'ok';
  }

  const clash = await prisma.category.findFirst({
    where: { name: { equals: name, mode: 'insensitive' } },
    select: { id: true },
  });
  if (clash) return 'name-taken';
  try {
    await prisma.category.create({ data: { ...data, name } });
  } catch (error) {
    if (isUniqueError(error)) return 'name-taken';
    throw error;
  }
  return 'ok';
}

export async function deleteCategoryRecord(
  id: string,
): Promise<CatalogOutcome> {
  const category = await prisma.category.findUnique({
    where: { id },
    select: { _count: { select: { complaints: true } } },
  });
  if (!category) return 'not-found';
  if (category._count.complaints > 0) return 'in-use';
  await prisma.category.delete({ where: { id } });
  return 'ok';
}

export async function addLocationRecord(name: string): Promise<CatalogOutcome> {
  const clash = await prisma.location.findFirst({
    where: { name: { equals: name, mode: 'insensitive' } },
    select: { id: true },
  });
  if (clash) return 'name-taken';
  try {
    await prisma.location.create({ data: { name } });
  } catch (error) {
    if (isUniqueError(error)) return 'name-taken';
    throw error;
  }
  return 'ok';
}

export async function deleteLocationRecord(
  id: string,
): Promise<CatalogOutcome> {
  const location = await prisma.location.findUnique({
    where: { id },
    select: { name: true, _count: { select: { complaints: true } } },
  });
  if (!location) return 'not-found';
  if (location.name === NO_PLACE) return 'in-use';
  if (location._count.complaints > 0) return 'in-use';
  await prisma.location.delete({ where: { id } });
  return 'ok';
}

export function getDepartmentOptions() {
  return prisma.department.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });
}

export const USERS_PAGE_SIZE = 25;

const ROLE_FILTERS = {
  students: UserRole.STUDENT,
  faculty: UserRole.FACULTY,
  heads: UserRole.DEPARTMENT_HEAD,
  superusers: UserRole.SUPERUSER,
} as const;

export type RoleFilter = keyof typeof ROLE_FILTERS;

export function isRoleFilter(value: string | undefined): value is RoleFilter {
  return Boolean(value && value in ROLE_FILTERS);
}

export async function getUsersPage({
  q,
  role,
  page,
}: {
  q: string;
  role?: RoleFilter;
  page: number;
}) {
  // Synthetic seed accounts are never listed.
  const real: Prisma.UserWhereInput = {
    NOT: { clerkId: { startsWith: 'seed_' } },
  };
  const search: Prisma.UserWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};
  const where: Prisma.UserWhereInput = {
    AND: [real, search, role ? { role: ROLE_FILTERS[role] } : {}],
  };

  const [users, total, byRole] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * USERS_PAGE_SIZE,
      take: USERS_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        department: { select: { name: true } },
        _count: { select: { complaints: true } },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.groupBy({
      by: ['role'],
      where: { AND: [real, search] },
      _count: { _all: true },
    }),
  ]);

  const counts = new Map(byRole.map((r) => [r.role, r._count._all]));
  return {
    total,
    counts: {
      all: byRole.reduce((sum, r) => sum + r._count._all, 0),
      students: counts.get(UserRole.STUDENT) ?? 0,
      faculty: counts.get(UserRole.FACULTY) ?? 0,
      heads: counts.get(UserRole.DEPARTMENT_HEAD) ?? 0,
      superusers: counts.get(UserRole.SUPERUSER) ?? 0,
    },
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      joinedAt: u.createdAt,
      departmentName: u.department?.name ?? null,
      complaintCount: u._count.complaints,
    })),
  };
}

export type UserRow = Awaited<ReturnType<typeof getUsersPage>>['users'][number];

// Only Student and Faculty are set here; heads and superusers come from configuration.
export async function setUserRole(
  userId: string,
  role: 'STUDENT' | 'FACULTY',
): Promise<CatalogOutcome> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  if (!user) return 'not-found';
  if (user.role !== UserRole.STUDENT && user.role !== UserRole.FACULTY) {
    return 'in-use';
  }
  if (user.role === role) return 'unchanged';
  await prisma.user.update({ where: { id: userId }, data: { role } });
  return 'ok';
}
