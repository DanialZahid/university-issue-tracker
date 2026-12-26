import 'server-only';
import { prisma } from '@/db/client';
import { dateWhere } from '@/db/manage';
import { formatTicketNumber } from '@/utils/ticket';
import type { Prisma } from '@/generated/prisma/client';
import { BOARD_PAGE_SIZE, type BoardFilters } from '@/schemas/board-filters';

// Safety complaints can be personal, so they never appear on the board.
const PRIVATE_CATEGORY = 'Safety';

// What every signed-in user may see: open complaints that are still active,
// minus Safety. Withdrawn and archived complaints are gone from the board.
export const visibleOnBoard: Prisma.ComplaintWhereInput = {
  status: { not: 'RESOLVED' },
  archivedAt: null,
  withdrawnAt: null,
  category: { name: { not: PRIVATE_CATEGORY } },
};

export async function listBoard(filters: BoardFilters, userId: string) {
  const where: Prisma.ComplaintWhereInput = {
    AND: [
      visibleOnBoard,
      filters.status ? { status: filters.status } : {},
      dateWhere(filters.from, filters.to),
      filters.category ? { categoryId: filters.category } : {},
      filters.location ? { locationId: filters.location } : {},
      filters.q ? { title: { contains: filters.q, mode: 'insensitive' } } : {},
    ],
  };

  const [total, rows] = await Promise.all([
    prisma.complaint.count({ where }),
    prisma.complaint.findMany({
      where,
      // Same rule as the dashboard: larger age is older, so "age descending"
      // lists the oldest first. Newest first is the default.
      orderBy:
        filters.sort === 'affected'
          ? [
              { affectedCount: filters.dir === 'desc' ? 'desc' : 'asc' },
              { createdAt: 'desc' },
            ]
          : {
              createdAt:
                filters.sort === 'age' && filters.dir === 'desc'
                  ? 'asc'
                  : 'desc',
            },
      skip: (filters.page - 1) * BOARD_PAGE_SIZE,
      take: BOARD_PAGE_SIZE,
      // No submitter, description, or ticket number: the board shows the
      // issue, not who reported it. The submitter id and ticket only mark the viewer's own complaints.
      select: {
        submittedById: true,
        ticketNumber: true,
        affectedCount: true,
        affectedVotes: { where: { userId }, select: { id: true }, take: 1 },
        id: true,
        title: true,
        status: true,
        locationDetail: true,
        createdAt: true,
        category: { select: { name: true } },
        location: { select: { name: true } },
      },
    }),
  ]);

  const items = rows.map(
    ({ submittedById, ticketNumber, affectedVotes, ...item }) => ({
      ...item,
      // The ticket number goes out only for the viewer's own complaints.
      ownTicket:
        submittedById === userId ? formatTicketNumber(ticketNumber) : null,
      voted: affectedVotes.length > 0,
    }),
  );
  return { total, items };
}

export type BoardItem = Awaited<ReturnType<typeof listBoard>>['items'][number];

export async function getBoardOptions() {
  const [categories, locations] = await Promise.all([
    prisma.category.findMany({
      where: { name: { not: PRIVATE_CATEGORY } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.location.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);
  return { categories, locations };
}
