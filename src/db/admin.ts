import 'server-only';
import { prisma } from '@/db/client';
import { Prisma } from '@/generated/prisma/client';
import { UserRole } from '@/generated/prisma/enums';
import type { HeadInput, StaffInput } from '@/schemas/admin';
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
