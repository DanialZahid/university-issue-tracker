import 'server-only';
import { prisma } from '@/db/client';
import { NO_PLACE, type ComplaintInput } from '@/schemas/complaint';
import type { AttachmentInput } from '@/schemas/attachment';
import { detectPriority } from '@/automation/priority-detection';
import { analyzeComplaint } from '@/ai/hybrid';
import { departmentHeadIds, notify, superuserIds } from '@/db/notifications';
import { formatTicketNumber } from '@/utils/ticket';

export async function listLocationNames() {
  const rows = await prisma.location.findMany({ select: { name: true } });
  return rows.map((r) => r.name);
}

export async function getComplaintFormOptions() {
  const [categories, locations] = await Promise.all([
    prisma.category.findMany({
      select: { id: true, name: true, department: { select: { name: true } } },
      orderBy: { name: 'asc' },
    }),
    prisma.location.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return {
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      departmentName: c.department.name,
    })),
    locations,
  };
}

export const ATTACHMENT_SELECT = {
  orderBy: { createdAt: 'asc' },
  select: {
    id: true,
    url: true,
    fileName: true,
    sizeBytes: true,
    sha256: true,
    hasCameraExif: true,
    cameraModel: true,
    takenAt: true,
  },
} as const;

// Returns the new ticket number, or null if the category or location is invalid.
export async function createComplaint(
  input: ComplaintInput,
  submittedById: string,
  attachments: AttachmentInput[] = [],
): Promise<number | null> {
  const [category, location] = await Promise.all([
    prisma.category.findUnique({
      where: { id: input.categoryId },
      select: {
        baseEffortMinutes: true,
        name: true,
        departmentId: true,
        department: { select: { name: true } },
      },
    }),
    prisma.location.findUnique({
      where: input.locationId ? { id: input.locationId } : { name: NO_PLACE },
      select: { id: true },
    }),
  ]);
  if (!category || !location) return null;

  // Priority and the summary come from the rules and AI combination. The
  // category is the one the submitter confirmed in the form. Without the AI,
  // priority uses the rules with that category, as before.
  const analysis = await analyzeComplaint({
    title: input.title,
    description: input.description,
    locations: await listLocationNames(),
  });
  const byAi = analysis.source === 'ai';
  const priority = byAi
    ? analysis.priority
    : detectPriority(input.title, input.description, category.name);

  const complaint = await prisma.complaint.create({
    data: {
      title: input.title,
      description: input.description,
      priority: priority,
      locationDetail: input.locationDetail,
      aiSummary: analysis.summary,
      estimatedEffortMinutes: category.baseEffortMinutes,
      categoryId: input.categoryId,
      locationId: location.id,
      submittedById,
      departmentId: category.departmentId,
      assignedAt: new Date(),
      attachments: {
        create: attachments.map((a) => ({
          url: a.url,
          fileName: a.fileName,
          mimeType: a.mimeType,
          sizeBytes: a.sizeBytes,
          sha256: a.sha256,
          hasCameraExif: a.hasCameraExif,
          cameraModel: a.cameraModel,
          takenAt: a.takenAt,
        })),
      },
      auditLogs: {
        create: [
          {
            action: 'CREATED',
            toValue: 'PENDING',
            performedById: submittedById,
          },
          {
            action: 'ASSIGNED',
            toValue: category.department.name,
            toDepartmentId: category.departmentId,
            note: 'Auto-assigned from category',
            performedById: submittedById,
          },
          {
            action: 'PRIORITY_CHANGED',
            toValue: priority,
            note: byAi ? 'Set automatically with AI' : 'Set automatically',
            performedById: submittedById,
          },
        ],
      },
    },
    select: { id: true, ticketNumber: true },
  });

  const ticket = formatTicketNumber(complaint.ticketNumber);
  const headIds = await departmentHeadIds(category.departmentId);
  // A critical complaint sends one alert to heads and superusers instead of the
  // usual new-complaint notice.
  const staffNotices =
    priority === 'CRITICAL'
      ? [...new Set([...headIds, ...(await superuserIds())])].map((userId) => ({
          userId,
          type: 'CRITICAL_ALERT' as const,
          message: `Critical complaint ${ticket} submitted: ${input.title}.`,
          complaintId: complaint.id,
        }))
      : headIds.map((userId) => ({
          userId,
          type: 'DEPARTMENT_NEW_COMPLAINT' as const,
          message: `New complaint ${ticket} in your department: ${input.title}.`,
          complaintId: complaint.id,
        }));
  await notify([
    {
      userId: submittedById,
      type: 'COMPLAINT_RECEIVED',
      message: `Your complaint ${ticket} was received.`,
      complaintId: complaint.id,
    },
    ...staffNotices,
  ]);

  return complaint.ticketNumber;
}

// Matches on ticket AND submitter, so another user's ticket simply returns null.
// Submitter-safe history only: no priority changes, and notes only when a
// manager marked them visible (forward reasons and internal notes are
// stripped out below, never just left to the `note` field's presence).
const SUBMITTER_NOTE_ACTIONS = new Set([
  'NOTE_ADDED',
  'INFO_REQUESTED',
  'SUBMITTER_UPDATE',
  'WITHDRAWN',
]);

export async function getComplaintForSubmitter(
  ticketNumber: number,
  userId: string,
) {
  const complaint = await prisma.complaint.findFirst({
    where: { ticketNumber, submittedById: userId },
    select: {
      id: true,
      ticketNumber: true,
      title: true,
      description: true,
      status: true,
      priority: true,
      locationDetail: true,
      createdAt: true,
      resolvedAt: true,
      archivedAt: true,
      infoRequestedAt: true,
      withdrawnAt: true,
      category: { select: { name: true } },
      location: { select: { name: true } },
      department: { select: { name: true } },
      attachments: ATTACHMENT_SELECT,
      auditLogs: {
        where: {
          OR: [
            {
              action: {
                in: ['CREATED', 'ASSIGNED', 'STATUS_CHANGED', 'WITHDRAWN'],
              },
            },
            { action: { in: ['INFO_REQUESTED', 'SUBMITTER_UPDATE'] } },
            { action: 'NOTE_ADDED', toValue: 'VISIBLE' },
          ],
        },
        orderBy: [{ createdAt: 'asc' }, { action: 'asc' }],
        select: {
          id: true,
          action: true,
          fromValue: true,
          toValue: true,
          note: true,
          createdAt: true,
        },
      },
    },
  });
  if (!complaint) return null;
  return {
    ...complaint,
    auditLogs: complaint.auditLogs.map((log) =>
      SUBMITTER_NOTE_ACTIONS.has(log.action) ? log : { ...log, note: null },
    ),
  };
}

export async function getUserStatusCounts(userId: string) {
  const groups = await prisma.complaint.groupBy({
    by: ['status'],
    where: { submittedById: userId, archivedAt: null },
    _count: { _all: true },
  });
  const count = (status: string) =>
    groups.find((g) => g.status === status)?._count._all ?? 0;
  return {
    pending: count('PENDING'),
    inProgress: count('IN_PROGRESS'),
    resolved: count('RESOLVED'),
  };
}

// Open complaints in the same category and location from the last 30 days:
// the candidates for "similar issues" while a new complaint is typed. Reports
// with no specific place are included, since they can be about any location.
export async function listSimilarCandidates(
  categoryId: string,
  locationId: string,
) {
  const since = new Date(Date.now() - 30 * 86_400_000);
  return prisma.complaint.findMany({
    where: {
      categoryId,
      OR: [{ locationId }, { location: { name: NO_PLACE } }],
      archivedAt: null,
      status: { in: ['PENDING', 'IN_PROGRESS'] },
      createdAt: { gte: since },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: {
      ticketNumber: true,
      title: true,
      status: true,
      locationDetail: true,
      createdAt: true,
      submittedById: true,
      category: { select: { name: true } },
    },
  });
}

export type SubmitterOutcome =
  'ok' | 'not-found' | 'archived' | 'resolved' | 'conflict';

async function findOwn(ticketNumber: number, userId: string) {
  return prisma.complaint.findFirst({
    where: { ticketNumber, submittedById: userId },
    select: {
      id: true,
      title: true,
      status: true,
      archivedAt: true,
      infoRequestedAt: true,
      departmentId: true,
    },
  });
}

// The submitter adds a message to their own open complaint. If a manager was
// waiting for information, this answers it.
export async function addSubmitterUpdate(
  ticketNumber: number,
  userId: string,
  note: string,
): Promise<SubmitterOutcome> {
  const c = await findOwn(ticketNumber, userId);
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  if (c.status === 'RESOLVED') return 'resolved';

  const answered = c.infoRequestedAt !== null;
  const outcome = await prisma.$transaction(async (tx) => {
    // Only applies while the complaint is still open.
    const { count } = await tx.complaint.updateMany({
      where: { id: c.id, status: { not: 'RESOLVED' }, archivedAt: null },
      data: { infoRequestedAt: null },
    });
    if (count === 0) return 'conflict' as const;
    await tx.auditLog.create({
      data: {
        action: 'SUBMITTER_UPDATE',
        note,
        complaintId: c.id,
        performedById: userId,
      },
    });
    return 'ok' as const;
  });

  if (outcome === 'ok' && c.departmentId) {
    const ticket = formatTicketNumber(ticketNumber);
    const headIds = await departmentHeadIds(c.departmentId);
    await notify(
      headIds.map((headId) => ({
        userId: headId,
        type: 'SUBMITTER_UPDATE' as const,
        message: answered
          ? `${ticket} has the information you asked for: ${c.title}.`
          : `${ticket} has a new update from the submitter: ${c.title}.`,
        complaintId: c.id,
      })),
    );
  }
  return outcome;
}

// Withdrawing closes the complaint as Resolved and marks it as closed by the
// submitter, so there is no extra status to handle anywhere else.
export async function withdrawComplaint(
  ticketNumber: number,
  userId: string,
  reason?: string,
): Promise<SubmitterOutcome> {
  const c = await findOwn(ticketNumber, userId);
  if (!c) return 'not-found';
  if (c.archivedAt) return 'archived';
  if (c.status === 'RESOLVED') return 'resolved';

  const now = new Date();
  const outcome = await prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: { id: c.id, status: { not: 'RESOLVED' }, archivedAt: null },
      data: {
        status: 'RESOLVED',
        resolvedAt: now,
        withdrawnAt: now,
        infoRequestedAt: null,
      },
    });
    if (count === 0) return 'conflict' as const;
    await tx.auditLog.create({
      data: {
        action: 'WITHDRAWN',
        fromValue: c.status,
        toValue: 'RESOLVED',
        note: reason,
        complaintId: c.id,
        performedById: userId,
      },
    });
    return 'ok' as const;
  });

  if (outcome === 'ok' && c.departmentId) {
    const headIds = await departmentHeadIds(c.departmentId);
    await notify(
      headIds.map((headId) => ({
        userId: headId,
        type: 'COMPLAINT_WITHDRAWN' as const,
        message: `${formatTicketNumber(ticketNumber)} was withdrawn by the submitter: ${c.title}.`,
        complaintId: c.id,
      })),
    );
  }
  return outcome;
}
