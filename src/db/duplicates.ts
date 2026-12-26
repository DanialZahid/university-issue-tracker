import 'server-only';
import {
  SIMILAR_THRESHOLD,
  similarityScore,
  titleWords,
} from '@/automation/similarity';
import { prisma } from '@/db/client';
import { managerScope, type UpdateOutcome } from '@/db/manage';
import { UserRole, type ComplaintStatus } from '@/generated/prisma/enums';
import { NO_PLACE } from '@/schemas/complaint';
import { formatTicketNumber } from '@/utils/ticket';

type ScopeUser = { role: UserRole; departmentId: string | null };
type ActingUser = ScopeUser & { id: string };

const WINDOW_MS = 30 * 86_400_000;

export type LinkedTicket = { ticketNumber: number; canOpen: boolean };

export type DuplicateInfo = {
  original: LinkedTicket | null;
  copies: LinkedTicket[];
  matches: {
    ticketNumber: number;
    title: string;
    status: ComplaintStatus;
    linkable: boolean;
  }[];
};

export async function getDuplicateInfo(
  ticketNumber: number,
  user: ScopeUser,
): Promise<DuplicateInfo> {
  const none: DuplicateInfo = { original: null, copies: [], matches: [] };
  const linked = { select: { ticketNumber: true, departmentId: true } };
  const c = await prisma.complaint.findFirst({
    where: { AND: [managerScope(user), { ticketNumber }] },
    select: {
      id: true,
      title: true,
      status: true,
      locationDetail: true,
      categoryId: true,
      locationId: true,
      location: { select: { name: true } },
      createdAt: true,
      archivedAt: true,
      duplicateOf: linked,
      duplicates: { ...linked, orderBy: { ticketNumber: 'asc' } },
    },
  });
  if (!c) return none;

  const toLink = (t: {
    ticketNumber: number;
    departmentId: string | null;
  }): LinkedTicket => ({
    ticketNumber: t.ticketNumber,
    canOpen:
      user.role === UserRole.SUPERUSER || t.departmentId === user.departmentId,
  });
  const info: DuplicateInfo = {
    original: c.duplicateOf ? toLink(c.duplicateOf) : null,
    copies: c.duplicates.map(toLink),
    matches: [],
  };
  if (info.original || c.archivedAt || c.status === 'RESOLVED') return info;

  // Based on "similar issues" on the submit form, around this report's date.
  // "No specific place" can be about any location, so it matches in both
  // directions; otherwise a newer report without one could never be linked.
  const places =
    c.location.name === NO_PLACE
      ? {}
      : {
          OR: [{ locationId: c.locationId }, { location: { name: NO_PLACE } }],
        };
  const candidates = await prisma.complaint.findMany({
    where: {
      AND: [
        managerScope(user),
        {
          id: { not: c.id },
          categoryId: c.categoryId,
          archivedAt: null,
          status: { in: ['PENDING', 'IN_PROGRESS'] },
          createdAt: {
            gte: new Date(c.createdAt.getTime() - WINDOW_MS),
            lte: new Date(c.createdAt.getTime() + WINDOW_MS),
          },
          OR: [{ duplicateOfId: null }, { duplicateOfId: { not: c.id } }],
        },
        places,
      ],
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: {
      ticketNumber: true,
      title: true,
      status: true,
      locationDetail: true,
      duplicateOfId: true,
    },
  });

  const words = titleWords(c.title);
  const room = c.locationDetail ?? '';
  info.matches = candidates
    .map((m) => ({
      ...m,
      score: similarityScore(
        { words, room },
        { title: m.title, room: m.locationDetail },
      ),
    }))
    .filter((m) => m.score >= SIMILAR_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((m) => ({
      ticketNumber: m.ticketNumber,
      title: m.title,
      status: m.status,
      // Only the newer report links to the older one, so links never loop.
      linkable:
        m.ticketNumber < ticketNumber &&
        m.duplicateOfId === null &&
        info.copies.length === 0,
    }));
  return info;
}

export async function linkDuplicate(
  user: ActingUser,
  ticketNumber: number,
  originalNumber: number,
): Promise<UpdateOutcome> {
  if (originalNumber >= ticketNumber) return 'invalid';
  const select = { id: true, archivedAt: true, duplicateOfId: true };
  const [c, original] = await Promise.all(
    [ticketNumber, originalNumber].map((n) =>
      prisma.complaint.findFirst({
        where: { AND: [managerScope(user), { ticketNumber: n }] },
        select,
      }),
    ),
  );
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  if (!original || original.duplicateOfId) return 'invalid';

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: { id: c.id, duplicateOfId: null, duplicates: { none: {} } },
      data: { duplicateOfId: original.id },
    });
    if (count === 0) return 'conflict';
    await tx.auditLog.create({
      data: {
        action: 'NOTE_ADDED',
        toValue: 'INTERNAL',
        note: `Marked as a duplicate of ${formatTicketNumber(originalNumber)}.`,
        complaintId: c.id,
        performedById: user.id,
      },
    });
    return 'ok';
  });
}

export async function unlinkDuplicate(
  user: ActingUser,
  ticketNumber: number,
): Promise<UpdateOutcome> {
  const c = await prisma.complaint.findFirst({
    where: { AND: [managerScope(user), { ticketNumber }] },
    select: {
      id: true,
      archivedAt: true,
      duplicateOf: { select: { id: true, ticketNumber: true } },
    },
  });
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  const original = c.duplicateOf;
  if (!original) return 'unchanged';

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: { id: c.id, duplicateOfId: original.id },
      data: { duplicateOfId: null },
    });
    if (count === 0) return 'conflict';
    await tx.auditLog.create({
      data: {
        action: 'NOTE_ADDED',
        toValue: 'INTERNAL',
        note: `Removed the duplicate link to ${formatTicketNumber(original.ticketNumber)}.`,
        complaintId: c.id,
        performedById: user.id,
      },
    });
    return 'ok';
  });
}
