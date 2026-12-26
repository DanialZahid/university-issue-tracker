import 'server-only';
import { rankComplaint } from '@/automation/resolve-first';
import { prisma } from '@/db/client';
import { managerScope } from '@/db/manage';
import type { UserRole } from '@/generated/prisma/enums';

export const RESOLVE_FIRST_LIMIT = 20;

export async function getResolveFirst(
  user: { role: UserRole; departmentId: string | null },
  filters: { department?: string; category?: string; location?: string } = {},
) {
  const rows = await prisma.complaint.findMany({
    where: {
      AND: [
        managerScope(user, filters.department),
        filters.category ? { categoryId: filters.category } : {},
        filters.location ? { locationId: filters.location } : {},
        { archivedAt: null, status: { in: ['PENDING', 'IN_PROGRESS'] } },
      ],
    },
    select: {
      ticketNumber: true,
      title: true,
      status: true,
      priority: true,
      createdAt: true,
      affectedCount: true,
      infoRequestedAt: true,
      departmentId: true,
      department: { select: { name: true } },
      location: { select: { name: true } },
      attachments: { select: { hasCameraExif: true } },
      duplicateOf: {
        select: { status: true, archivedAt: true, departmentId: true },
      },
      _count: { select: { duplicates: { where: { archivedAt: null } } } },
    },
  });

  // A duplicate is handled through its original while that one is still open
  // in the same department.
  const own = rows.filter((c) => {
    const original = c.duplicateOf;
    return !(
      original &&
      original.status !== 'RESOLVED' &&
      !original.archivedAt &&
      original.departmentId === c.departmentId
    );
  });
  // Nothing can be done while the submitter still has to answer.
  const ready = own.filter((c) => !c.infoRequestedAt);

  const now = new Date();
  const items = ready
    .map((c) => ({
      ticketNumber: c.ticketNumber,
      title: c.title,
      status: c.status,
      priority: c.priority,
      createdAt: c.createdAt,
      department: c.department?.name ?? null,
      location: c.location.name,
      ...rankComplaint(
        {
          priority: c.priority,
          createdAt: c.createdAt,
          affected: c.affectedCount,
          duplicates: c._count.duplicates,
          photos: c.attachments.length,
          cameraPhotos: c.attachments.filter((a) => a.hasCameraExif).length,
        },
        now,
      ),
    }))
    .sort(
      (a, b) =>
        b.score - a.score || a.createdAt.getTime() - b.createdAt.getTime(),
    )
    .slice(0, RESOLVE_FIRST_LIMIT);

  return { items, total: ready.length, waiting: own.length - ready.length };
}
