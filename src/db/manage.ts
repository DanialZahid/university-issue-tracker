import 'server-only';
import { prisma } from '@/db/client';
import type { Prisma } from '@/generated/prisma/client';
import {
  UserRole,
  type ComplaintStatus,
  type Priority,
} from '@/generated/prisma/enums';
import type { QueueFilters } from '@/schemas/queue-filters';
import { formatTicketNumber, parseTicketNumber } from '@/utils/ticket';
import { ATTACHMENT_SELECT } from '@/db/complaint';
import { campusDayStart, campusYmd, formatShortDay } from '@/utils/date';
import { departmentHeadIds, notify, superuserIds } from '@/db/notifications';
import { statusLabels } from '@/utils/complaint-labels';

type ScopeUser = { role: UserRole; departmentId: string | null };
type ActingUser = ScopeUser & { id: string };

export function managerScope(
  user: ScopeUser,
  requestedDepartment?: string,
): Prisma.ComplaintWhereInput {
  if (user.role === UserRole.SUPERUSER) {
    return requestedDepartment ? { departmentId: requestedDepartment } : {};
  }
  // Heads only ever see their own department, whatever the URL says.
  return { departmentId: user.departmentId ?? '' };
}

// Complaints this department forwarded away that are currently somewhere
// else. A superuser must pick a department; heads always see their own.
export function forwardedOutScope(
  user: ScopeUser,
  requestedDepartment?: string,
): Prisma.ComplaintWhereInput {
  const departmentId =
    user.role === UserRole.SUPERUSER ? requestedDepartment : user.departmentId;
  if (!departmentId) return { id: '' }; // matches nothing
  return {
    departmentId: { not: departmentId },
    auditLogs: {
      some: { action: 'ASSIGNED', fromDepartmentId: departmentId },
    },
  };
}

function statusWhere(
  status: QueueFilters['status'],
): Prisma.ComplaintWhereInput {
  switch (status) {
    case 'OPEN':
      return { archivedAt: null, status: { in: ['PENDING', 'IN_PROGRESS'] } };
    case 'ARCHIVED':
      return { archivedAt: { not: null } };
    case 'ALL':
      return { archivedAt: null };
    case 'ANY':
      return {};
    default:
      return { archivedAt: null, status };
  }
}

function searchWhere(q?: string): Prisma.ComplaintWhereInput {
  if (!q) return {};
  const ticket =
    parseTicketNumber(q) ?? (/^\d{1,9}$/.test(q) ? Number(q) : null);
  return {
    OR: [
      { title: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      ...(ticket !== null ? [{ ticketNumber: ticket }] : []),
    ],
  };
}

// Filters every view shares: search, category, location and date.
// Status and priority are left out because the stat cards set those.
function sharedWhere(filters: QueueFilters): Prisma.ComplaintWhereInput[] {
  return [
    searchWhere(filters.q),
    filters.category ? { categoryId: filters.category } : {},
    filters.location ? { locationId: filters.location } : {},
    filters.info ? { infoRequestedAt: { not: null } } : {},
    dateWhere(filters.from, filters.to),
  ];
}

export async function getQueueCounts(
  scope: Prisma.ComplaintWhereInput,
  filters: QueueFilters,
) {
  const shared = sharedWhere(filters);
  const [groups, criticalOpen] = await Promise.all([
    prisma.complaint.groupBy({
      by: ['status'],
      where: {
        AND: [
          scope,
          ...shared,
          { archivedAt: null },
          filters.priority ? { priority: filters.priority } : {},
        ],
      },
      _count: { _all: true },
    }),
    prisma.complaint.count({
      where: {
        AND: [
          scope,
          ...shared,
          {
            archivedAt: null,
            priority: 'CRITICAL',
            status: { not: 'RESOLVED' },
          },
        ],
      },
    }),
  ]);

  const by: Partial<Record<ComplaintStatus, number>> = {};
  for (const g of groups) by[g.status] = g._count._all;

  return {
    pending: by.PENDING ?? 0,
    inProgress: by.IN_PROGRESS ?? 0,
    resolved: by.RESOLVED ?? 0,
    criticalOpen,
  };
}

function orderFor(
  filters: QueueFilters,
  newestFirst = false,
): Prisma.ComplaintOrderByWithRelationInput[] {
  const dir = filters.dir ?? 'asc';
  switch (filters.sort) {
    case 'ticket':
      return [{ ticketNumber: dir }];
    case 'priority':
      return [{ priority: dir }, { createdAt: 'asc' }];
    case 'status':
      return [{ status: dir }, { createdAt: 'asc' }];
    case 'department':
      return [{ department: { name: dir } }, { createdAt: 'asc' }];
    case 'age':
      // Larger age = older, so "age descending" means oldest first.
      return [{ createdAt: dir === 'asc' ? 'desc' : 'asc' }];
  }
  // Default: open work by urgency then oldest; finished work newest first.
  const finished =
    newestFirst ||
    filters.status === 'RESOLVED' ||
    filters.status === 'ARCHIVED';
  return finished
    ? [{ createdAt: 'desc' }]
    : [{ priority: 'desc' }, { createdAt: 'asc' }];
}

const DAY_MS = 86_400_000;

export function dateWhere(
  from?: string,
  to?: string,
): Prisma.ComplaintWhereInput {
  if (!from && !to) return {};
  const [start, end] = from && to && from > to ? [to, from] : [from, to];
  return {
    createdAt: {
      ...(start ? { gte: campusDayStart(start) } : {}),
      ...(end ? { lt: new Date(campusDayStart(end).getTime() + DAY_MS) } : {}),
    },
  };
}

export async function listQueue(
  scope: Prisma.ComplaintWhereInput,
  filters: QueueFilters,
  { newestFirst = false }: { newestFirst?: boolean } = {},
) {
  const where: Prisma.ComplaintWhereInput = {
    AND: [
      scope,
      statusWhere(filters.status),
      filters.priority ? { priority: filters.priority } : {},
      ...sharedWhere(filters),
    ],
  };

  const [total, items] = await Promise.all([
    prisma.complaint.count({ where }),
    prisma.complaint.findMany({
      where,
      orderBy: orderFor(filters, newestFirst),
      skip: (filters.page - 1) * filters.size,
      take: filters.size,
      select: {
        id: true,
        ticketNumber: true,
        title: true,
        status: true,
        priority: true,
        locationDetail: true,
        createdAt: true,
        infoRequestedAt: true,
        withdrawnAt: true,
        category: { select: { name: true } },
        location: { select: { name: true } },
        department: { select: { name: true } },
      },
    }),
  ]);

  return { total, items };
}

export type QueueItem = Awaited<ReturnType<typeof listQueue>>['items'][number];

export type QueueItemWithReplies = QueueItem & {
  replyCount: number;
  replyUnread: boolean;
};

// Adds a "replies to submitter" count to each item, and (only when viewerId
// is given, i.e. the submitter's own queue) whether any of those replies are
// still unread by them. Managers get the count alone: nothing today marks a
// reply as "unseen" for a manager, since they're the ones writing it.
export async function attachReplyCounts(
  items: QueueItem[],
  viewerId?: string,
): Promise<QueueItemWithReplies[]> {
  const ids = items.map((i) => i.id);
  if (ids.length === 0) return [];

  const [counts, unreadRows] = await Promise.all([
    prisma.auditLog.groupBy({
      by: ['complaintId'],
      where: {
        complaintId: { in: ids },
        OR: [
          { action: 'NOTE_ADDED', toValue: 'VISIBLE' },
          { action: 'INFO_REQUESTED' },
        ],
      },
      _count: { _all: true },
    }),
    viewerId
      ? prisma.notification.findMany({
          where: {
            userId: viewerId,
            type: { in: ['REPLY_ADDED', 'INFO_REQUESTED'] },
            readAt: null,
            complaintId: { in: ids },
          },
          select: { complaintId: true },
        })
      : Promise.resolve([] as { complaintId: string | null }[]),
  ]);

  const countMap = new Map(counts.map((c) => [c.complaintId, c._count._all]));
  const unreadSet = new Set(unreadRows.map((r) => r.complaintId));

  return items.map((item) => ({
    ...item,
    replyCount: countMap.get(item.id) ?? 0,
    replyUnread: unreadSet.has(item.id),
  }));
}

export async function getFilterOptions(user: ScopeUser) {
  const isSuperuser = user.role === UserRole.SUPERUSER;
  const ownDepartment = { departmentId: user.departmentId ?? '' };

  const [categories, departments, locations] = await Promise.all([
    prisma.category.findMany({
      where: isSuperuser ? {} : ownDepartment,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.department.findMany({
      where: isSuperuser ? {} : { id: user.departmentId ?? '' },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.location.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return { categories, departments, locations };
}

// My complaints: a person's own reports can be in any department's category.
export async function getOwnFilterOptions() {
  const select = { id: true, name: true };
  const orderBy = { name: 'asc' } as const;
  const [categories, locations] = await Promise.all([
    prisma.category.findMany({ select, orderBy }),
    prisma.location.findMany({ select, orderBy }),
  ]);
  return { categories, locations };
}

export async function getComplaintForManager(
  ticketNumber: number,
  user: ScopeUser,
) {
  return prisma.complaint.findFirst({
    where: { AND: [managerScope(user), { ticketNumber }] },
    select: {
      ticketNumber: true,
      title: true,
      description: true,
      aiSummary: true,
      status: true,
      priority: true,
      estimatedEffortMinutes: true,
      locationDetail: true,
      createdAt: true,
      resolvedAt: true,
      archivedAt: true,
      infoRequestedAt: true,
      withdrawnAt: true,
      attachments: ATTACHMENT_SELECT,
      category: { select: { name: true } },
      location: { select: { name: true } },
      department: { select: { id: true, name: true } },
      assignedStaff: { select: { id: true, name: true } },
      submittedBy: { select: { name: true, email: true } },
      auditLogs: {
        orderBy: [{ createdAt: 'asc' }, { action: 'asc' }],
        select: {
          id: true,
          action: true,
          fromValue: true,
          toValue: true,
          note: true,
          createdAt: true,
          performedBy: { select: { name: true } },
        },
      },
    },
  });
}

export type UpdateOutcome =
  | 'ok'
  | 'unchanged'
  | 'not-found'
  | 'archived'
  | 'conflict'
  | 'invalid'
  | 'not-resolved'
  | 'resolved'
  | 'already-requested';

async function findEditable(user: ActingUser, ticketNumber: number) {
  return prisma.complaint.findFirst({
    where: { AND: [managerScope(user), { ticketNumber }] },
    select: {
      id: true,
      title: true,
      status: true,
      priority: true,
      estimatedEffortMinutes: true,
      archivedAt: true,
      infoRequestedAt: true,
      departmentId: true,
      department: { select: { name: true } },
      assignedStaffId: true,
      assignedStaff: { select: { name: true } },
      submittedById: true,
    },
  });
}

export async function changeStatus(
  user: ActingUser,
  ticketNumber: number,
  status: ComplaintStatus,
  expected: ComplaintStatus,
): Promise<UpdateOutcome> {
  const c = await findEditable(user, ticketNumber);
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  if (c.status !== expected) return 'conflict';
  if (c.status === status) return 'unchanged';

  const outcome = await prisma.$transaction(async (tx) => {
    // Only applies if nobody changed the status since we read it.
    const { count } = await tx.complaint.updateMany({
      where: { id: c.id, status: expected },
      data: {
        status,
        resolvedAt: status === 'RESOLVED' ? new Date() : null,
        // Reopening undoes a withdrawal; resolving ends any open question.
        withdrawnAt: null,
        ...(status === 'RESOLVED' ? { infoRequestedAt: null } : {}),
      },
    });
    if (count === 0) return 'conflict';
    await tx.auditLog.create({
      data: {
        action: 'STATUS_CHANGED',
        fromValue: c.status,
        toValue: status,
        complaintId: c.id,
        performedById: user.id,
      },
    });
    return 'ok' as const;
  });

  if (outcome === 'ok') {
    await notify([
      {
        userId: c.submittedById,
        type: 'STATUS_CHANGED',
        message: `${formatTicketNumber(ticketNumber)} is now ${statusLabels[status]}.`,
        complaintId: c.id,
      },
    ]);
  }
  return outcome;
}

export async function changePriority(
  user: ActingUser,
  ticketNumber: number,
  priority: Priority,
  expected: Priority,
): Promise<UpdateOutcome> {
  const c = await findEditable(user, ticketNumber);
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  if (c.priority !== expected) return 'conflict';
  if (c.priority === priority) return 'unchanged';

  const outcome = await prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: { id: c.id, priority: expected },
      data: { priority },
    });
    if (count === 0) return 'conflict';
    await tx.auditLog.create({
      data: {
        action: 'PRIORITY_CHANGED',
        fromValue: c.priority,
        toValue: priority,
        complaintId: c.id,
        performedById: user.id,
      },
    });
    return 'ok' as const;
  });

  if (outcome === 'ok' && priority === 'CRITICAL') {
    const ticket = formatTicketNumber(ticketNumber);
    const heads = c.departmentId ? await departmentHeadIds(c.departmentId) : [];
    const supers = await superuserIds();
    await notify(
      [...new Set([...heads, ...supers])].map((userId) => ({
        userId,
        type: 'CRITICAL_ALERT' as const,
        message: `${ticket} was marked Critical: ${c.title}.`,
        complaintId: c.id,
      })),
    );
  }
  return outcome;
}

// Heads correct the category's default estimate for this one complaint.
export async function changeEffort(
  user: ActingUser,
  ticketNumber: number,
  minutes: number,
  expected: number,
): Promise<UpdateOutcome> {
  const c = await findEditable(user, ticketNumber);
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  if (c.status === 'RESOLVED') return 'resolved';
  if (c.estimatedEffortMinutes !== expected) return 'conflict';
  if (c.estimatedEffortMinutes === minutes) return 'unchanged';

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: {
        id: c.id,
        estimatedEffortMinutes: expected,
        status: { not: 'RESOLVED' },
        archivedAt: null,
      },
      data: { estimatedEffortMinutes: minutes },
    });
    if (count === 0) return 'conflict';
    await tx.auditLog.create({
      data: {
        action: 'EFFORT_CHANGED',
        fromValue: String(c.estimatedEffortMinutes),
        toValue: String(minutes),
        complaintId: c.id,
        performedById: user.id,
      },
    });
    return 'ok';
  });
}

// A null staffId removes the assignment.
export async function assignStaff(
  user: ActingUser,
  ticketNumber: number,
  staffId: string | null,
  expected: string | null,
): Promise<UpdateOutcome> {
  const c = await findEditable(user, ticketNumber);
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  if (c.status === 'RESOLVED') return 'resolved';
  if (c.assignedStaffId !== expected) return 'conflict';
  if (c.assignedStaffId === staffId) return 'unchanged';

  const target = staffId
    ? await prisma.staffMember.findFirst({
        where: {
          id: staffId,
          departmentId: c.departmentId ?? '',
          isActive: true,
        },
        select: { name: true },
      })
    : null;
  if (staffId && !target) return 'invalid';

  return prisma.$transaction(async (tx) => {
    // The department is checked too, in case it was forwarded just now.
    const { count } = await tx.complaint.updateMany({
      where: {
        id: c.id,
        assignedStaffId: expected,
        departmentId: c.departmentId,
        status: { not: 'RESOLVED' },
        archivedAt: null,
      },
      data: { assignedStaffId: staffId },
    });
    if (count === 0) return 'conflict';
    await tx.auditLog.create({
      data: {
        action: 'STAFF_ASSIGNED',
        fromValue: c.assignedStaff?.name ?? null,
        toValue: target?.name ?? null,
        complaintId: c.id,
        performedById: user.id,
      },
    });
    return 'ok';
  });
}

// Where a complaint went, shown only to the person who forwarded it.
export async function getForwardDestination(
  ticketNumber: number,
  userId: string,
) {
  const entry = await prisma.auditLog.findFirst({
    where: {
      action: 'ASSIGNED',
      performedById: userId,
      complaint: { ticketNumber },
    },
    orderBy: { createdAt: 'desc' },
    select: { toValue: true },
  });
  return entry?.toValue ?? null;
}

export async function listDepartments() {
  return prisma.department.findMany({
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
}

export async function forwardComplaint(
  user: ActingUser,
  ticketNumber: number,
  departmentId: string,
  expected: string,
  reason?: string,
): Promise<UpdateOutcome> {
  const c = await findEditable(user, ticketNumber);
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  if (c.status === 'RESOLVED') return 'resolved';
  if (c.departmentId !== expected) return 'conflict';
  if (c.departmentId === departmentId) return 'unchanged';

  const target = await prisma.department.findUnique({
    where: { id: departmentId },
    select: { name: true },
  });
  if (!target) return 'invalid';

  const outcome = await prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: {
        id: c.id,
        departmentId: expected,
        status: { not: 'RESOLVED' },
        archivedAt: null,
      },
      // Staff belong to a department, so the old assignment no longer applies.
      data: { departmentId, assignedAt: new Date(), assignedStaffId: null },
    });
    if (count === 0) return 'conflict';
    await tx.auditLog.create({
      data: {
        action: 'ASSIGNED',
        fromValue: c.department?.name ?? null,
        toValue: target.name,
        fromDepartmentId: expected,
        toDepartmentId: departmentId,
        note: reason ?? null,
        complaintId: c.id,
        performedById: user.id,
      },
    });
    if (c.assignedStaff) {
      await tx.auditLog.create({
        data: {
          action: 'STAFF_ASSIGNED',
          fromValue: c.assignedStaff.name,
          complaintId: c.id,
          performedById: user.id,
        },
      });
    }
    return 'ok' as const;
  });

  if (outcome === 'ok') {
    const ticket = formatTicketNumber(ticketNumber);
    const heads = await departmentHeadIds(departmentId);
    await notify([
      {
        userId: c.submittedById,
        type: 'FORWARDED',
        message: `${ticket} was forwarded to ${target.name}.`,
        complaintId: c.id,
      },
      ...heads.map((userId) => ({
        userId,
        type: 'FORWARDED' as const,
        message: `${ticket} was forwarded to your department: ${c.title}.`,
        complaintId: c.id,
      })),
    ]);
  }
  return outcome;
}

export type NoteVisibility = 'INTERNAL' | 'VISIBLE';

export async function addNote(
  user: ActingUser,
  ticketNumber: number,
  note: string,
  visibility: NoteVisibility,
): Promise<UpdateOutcome> {
  const c = await findEditable(user, ticketNumber);
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  await prisma.auditLog.create({
    data: {
      action: 'NOTE_ADDED',
      note,
      // Reuses toValue (otherwise unused on this action) to mark the note
      // visible to the submitter, so no schema change is needed for it.
      toValue: visibility,
      complaintId: c.id,
      performedById: user.id,
    },
  });
  if (visibility === 'VISIBLE') {
    await notify([
      {
        userId: c.submittedById,
        type: 'REPLY_ADDED',
        message: `${formatTicketNumber(ticketNumber)} got a reply: ${c.title}.`,
        complaintId: c.id,
      },
    ]);
  }
  return 'ok';
}

export async function requestInfo(
  user: ActingUser,
  ticketNumber: number,
  message: string,
): Promise<UpdateOutcome> {
  const c = await findEditable(user, ticketNumber);
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  if (c.status === 'RESOLVED') return 'resolved';
  if (c.infoRequestedAt) return 'already-requested';

  const outcome = await prisma.$transaction(async (tx) => {
    // Only applies if nobody else asked in the meantime.
    const { count } = await tx.complaint.updateMany({
      where: { id: c.id, infoRequestedAt: null, status: { not: 'RESOLVED' } },
      data: { infoRequestedAt: new Date() },
    });
    if (count === 0) return 'already-requested' as const;
    await tx.auditLog.create({
      data: {
        action: 'INFO_REQUESTED',
        note: message,
        complaintId: c.id,
        performedById: user.id,
      },
    });
    return 'ok' as const;
  });

  if (outcome === 'ok') {
    await notify([
      {
        userId: c.submittedById,
        type: 'INFO_REQUESTED',
        message: `${formatTicketNumber(ticketNumber)} needs more information from you: ${c.title}.`,
        complaintId: c.id,
      },
    ]);
  }
  return outcome;
}

export async function setArchived(
  user: ActingUser,
  ticketNumber: number,
  archive: boolean,
): Promise<UpdateOutcome> {
  const c = await findEditable(user, ticketNumber);
  if (!c) return 'not-found';
  if (archive) {
    if (c.archivedAt) return 'unchanged';
    if (c.status !== 'RESOLVED') return 'not-resolved';
  } else if (!c.archivedAt) {
    return 'unchanged';
  }

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: archive
        ? { id: c.id, archivedAt: null, status: 'RESOLVED' }
        : { id: c.id, archivedAt: { not: null } },
      data: { archivedAt: archive ? new Date() : null },
    });
    if (count === 0) return 'conflict';
    await tx.auditLog.create({
      data: {
        action: archive ? 'ARCHIVED' : 'UNARCHIVED',
        complaintId: c.id,
        performedById: user.id,
      },
    });
    return 'ok';
  });
}

export type TrendPoint = {
  day: string;
  label: string;
  submitted: number;
  resolved: number;
};

// New and resolved complaints per campus day, for the dashboard chart.
// Follows search, category, location and priority (not status or the date
// filter: the chart has its own 30-day window).
export async function getDailyTrend(
  scope: Prisma.ComplaintWhereInput,
  from: string,
  to: string,
): Promise<TrendPoint[]> {
  const start = campusDayStart(from);
  const end = new Date(campusDayStart(to).getTime() + DAY_MS);
  const days = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  const range = { gte: start, lt: end };

  const [created, resolved] = await Promise.all([
    prisma.complaint.findMany({
      where: { AND: [scope, { createdAt: range }] },
      select: { createdAt: true },
    }),
    prisma.complaint.findMany({
      where: { AND: [scope, { resolvedAt: range, withdrawnAt: null }] },
      select: { resolvedAt: true },
    }),
  ]);

  const points = new Map<string, TrendPoint>();
  for (let i = 0; i < days; i++) {
    const date = new Date(start.getTime() + i * DAY_MS + DAY_MS / 2);
    const day = campusYmd(date);
    points.set(day, {
      day,
      label: formatShortDay(date),
      submitted: 0,
      resolved: 0,
    });
  }
  for (const c of created) {
    const p = points.get(campusYmd(c.createdAt));
    if (p) p.submitted++;
  }
  for (const c of resolved) {
    if (!c.resolvedAt) continue;
    const p = points.get(campusYmd(c.resolvedAt));
    if (p) p.resolved++;
  }
  return [...points.values()];
}

const AGE_BUCKETS = [
  { name: 'Under 3 days', minDays: 0 },
  { name: '3 to 6 days', minDays: 3 },
  { name: '7 to 13 days', minDays: 7 },
  { name: '14 days or more', minDays: 14 },
];

// Open counts and breakdowns are the current state. Only the average time to
// resolve follows the period.
export async function getInsights(
  scope: Prisma.ComplaintWhereInput,
  from: string,
  to: string,
) {
  const open: Prisma.ComplaintWhereInput = {
    AND: [
      scope,
      { archivedAt: null, status: { in: ['PENDING', 'IN_PROGRESS'] } },
    ],
  };
  const period = {
    gte: campusDayStart(from),
    lt: new Date(campusDayStart(to).getTime() + DAY_MS),
  };

  const [
    openRows,
    criticalCount,
    resolved,
    byCategory,
    byLocation,
    categories,
    locations,
  ] = await Promise.all([
    prisma.complaint.findMany({ where: open, select: { createdAt: true } }),
    prisma.complaint.count({
      where: { AND: [open, { priority: 'CRITICAL' }] },
    }),
    // A withdrawn complaint was not resolved by anyone, so it would skew this.
    prisma.complaint.findMany({
      where: { AND: [scope, { resolvedAt: period, withdrawnAt: null }] },
      select: { createdAt: true, resolvedAt: true },
    }),
    prisma.complaint.groupBy({
      by: ['categoryId'],
      where: open,
      _count: { _all: true },
    }),
    prisma.complaint.groupBy({
      by: ['locationId'],
      where: open,
      _count: { _all: true },
    }),
    prisma.category.findMany({ select: { id: true, name: true } }),
    prisma.location.findMany({ select: { id: true, name: true } }),
  ]);

  const now = Date.now();
  const byAge = AGE_BUCKETS.map((b) => ({ name: b.name, count: 0 }));
  for (const c of openRows) {
    const age = Math.floor((now - c.createdAt.getTime()) / DAY_MS);
    const index = AGE_BUCKETS.findLastIndex((b) => age >= b.minDays);
    byAge[Math.max(0, index)].count++;
  }
  const durations = resolved.flatMap((c) =>
    c.resolvedAt ? [c.resolvedAt.getTime() - c.createdAt.getTime()] : [],
  );

  const named = (
    rows: { id: string; count: number }[],
    names: { id: string; name: string }[],
  ) =>
    rows
      .map((r) => ({
        id: r.id,
        name: names.find((n) => n.id === r.id)?.name ?? 'Unknown',
        count: r.count,
      }))
      .filter((r) => r.count > 0)
      .sort((a, b) => b.count - a.count);

  return {
    openCount: openRows.length,
    criticalCount,
    // The last two age buckets.
    overWeekCount: byAge[2].count + byAge[3].count,
    byAge,
    averageResolveMs: durations.length
      ? durations.reduce((sum, ms) => sum + ms, 0) / durations.length
      : null,
    byCategory: named(
      byCategory.map((g) => ({ id: g.categoryId, count: g._count._all })),
      categories,
    ),
    byLocation: named(
      byLocation.map((g) => ({ id: g.locationId, count: g._count._all })),
      locations,
    ),
  };
}

// Other complaints that carry any of these images (matched by fingerprint).
// A reused picture can mean a copied or recycled report. Tickets the viewer
// can open are listed; the rest are only counted.
export async function findReusedImages(
  ticketNumber: number,
  sha256s: string[],
  user: ScopeUser,
): Promise<{ images: number; tickets: number[]; elsewhere: number }> {
  const none = { images: 0, tickets: [], elsewhere: 0 };
  if (sha256s.length === 0) return none;
  const rows = await prisma.attachment.findMany({
    where: {
      sha256: { in: sha256s },
      complaint: { ticketNumber: { not: ticketNumber } },
    },
    select: {
      sha256: true,
      complaint: { select: { ticketNumber: true, departmentId: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  if (rows.length === 0) return none;

  const visible = new Set<number>();
  const hidden = new Set<number>();
  for (const { complaint } of rows) {
    const canOpen =
      user.role === UserRole.SUPERUSER ||
      complaint.departmentId === user.departmentId;
    (canOpen ? visible : hidden).add(complaint.ticketNumber);
  }
  return {
    images: new Set(rows.map((r) => r.sha256)).size,
    tickets: [...visible],
    elsewhere: hidden.size,
  };
}

// Open work per staff member, most loaded first. Effort is hands-on time, so
// it adds up across a person's assigned complaints.
export async function getStaffWorkload(user: ScopeUser, departmentId?: string) {
  const scope =
    user.role === UserRole.SUPERUSER
      ? {}
      : { departmentId: user.departmentId ?? '' };
  const staff = await prisma.staffMember.findMany({
    where: { AND: [scope, departmentId ? { departmentId } : {}] },
    select: {
      id: true,
      name: true,
      isActive: true,
      department: { select: { name: true } },
      assignedComplaints: {
        where: { archivedAt: null, status: { not: 'RESOLVED' } },
        select: { estimatedEffortMinutes: true },
      },
    },
    orderBy: { name: 'asc' },
  });
  return (
    staff
      .map((s) => ({
        id: s.id,
        name: s.name,
        isActive: s.isActive,
        department: s.department.name,
        open: s.assignedComplaints.length,
        minutes: s.assignedComplaints.reduce(
          (sum, c) => sum + c.estimatedEffortMinutes,
          0,
        ),
      }))
      // Someone inactive only matters while they still hold open work.
      .filter((s) => s.isActive || s.open > 0)
      .sort((a, b) => b.minutes - a.minutes)
  );
}

// Who can take a complaint of this department, least loaded first.
export async function getAssignOptions(user: ScopeUser, departmentId: string) {
  const rows = await getStaffWorkload(user, departmentId);
  return rows
    .filter((s) => s.isActive)
    .sort((a, b) => a.minutes - b.minutes || a.open - b.open);
}
