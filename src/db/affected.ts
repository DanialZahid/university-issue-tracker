import 'server-only';
import { priorityLabels } from '@/automation/priority-detection';
import { prisma } from '@/db/client';
import { visibleOnBoard } from '@/db/board';
import { departmentHeadIds, notify } from '@/db/notifications';
import {
  AFFECTED_MILESTONES,
  AFFECTED_RAISE_NOTE,
  raisedPriority,
} from '@/schemas/affected';
import { formatTicketNumber } from '@/utils/ticket';

export type AffectedOutcome = 'ok' | 'not-found' | 'own' | 'duplicate';

// One vote per user. The counter is bumped in the same transaction, and the
// row lock on that update means only one voter ever lands on a milestone.
export async function addAffectedVote(
  userId: string,
  complaintId: string,
): Promise<AffectedOutcome> {
  const c = await prisma.complaint.findFirst({
    where: { AND: [{ id: complaintId }, visibleOnBoard] },
    select: {
      id: true,
      ticketNumber: true,
      title: true,
      submittedById: true,
      departmentId: true,
    },
  });
  if (!c) return 'not-found';
  if (c.submittedById === userId) return 'own';

  const result = await prisma.$transaction(async (tx) => {
    const { count: created } = await tx.affectedVote.createMany({
      data: [{ complaintId: c.id, userId }],
      skipDuplicates: true,
    });
    if (created === 0) return 'duplicate' as const;

    const updated = await tx.complaint.update({
      where: { id: c.id },
      data: { affectedCount: { increment: 1 } },
      select: { affectedCount: true, priority: true },
    });
    const count = updated.affectedCount;
    const milestone = (AFFECTED_MILESTONES as readonly number[]).includes(
      count,
    );
    if (!milestone) return { count, milestone, raisedTo: null };

    const next = raisedPriority(updated.priority);
    if (next) {
      await tx.complaint.update({
        where: { id: c.id },
        data: { priority: next },
      });
      // Logged under the submitter, like the other automatic entries, so no
      // voter is ever tied to the audit trail.
      await tx.auditLog.create({
        data: {
          action: 'PRIORITY_CHANGED',
          fromValue: updated.priority,
          toValue: next,
          note: AFFECTED_RAISE_NOTE,
          complaintId: c.id,
          performedById: c.submittedById,
        },
      });
    }
    return { count, milestone, raisedTo: next };
  });
  if (result === 'duplicate') return 'duplicate';

  if (result.milestone && c.departmentId) {
    const heads = await departmentHeadIds(c.departmentId);
    const raised = result.raisedTo
      ? ` and was raised to ${priorityLabels[result.raisedTo]}`
      : '';
    await notify(
      heads.map((id) => ({
        userId: id,
        type: 'AFFECTED_TOO' as const,
        message: `${formatTicketNumber(c.ticketNumber)} now has ${result.count} people affected${raised}: ${c.title}.`,
        complaintId: c.id,
      })),
    );
  }
  return 'ok';
}
