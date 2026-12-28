import 'server-only';
import { prisma } from '@/db/client';
import type { NotificationType } from '@/generated/prisma/enums';
import { emailSettings, sendEmail } from '@/email/send';
import { formatTicketNumber } from '@/utils/ticket';

type EmailedNotification = {
  userId: string;
  type: NotificationType;
  message: string;
  complaintId?: string;
};

// null keeps a type in the app only, which saves the daily sending limit.
const SUBJECTS: Record<NotificationType, string | null> = {
  COMPLAINT_RECEIVED: 'Complaint received',
  STATUS_CHANGED: 'Status updated',
  FORWARDED: 'Complaint forwarded',
  DEPARTMENT_NEW_COMPLAINT: 'New complaint',
  CRITICAL_ALERT: 'Critical complaint',
  REPLY_ADDED: 'New reply',
  INFO_REQUESTED: 'More information needed',
  SUBMITTER_UPDATE: null,
  COMPLAINT_WITHDRAWN: null,
  AFFECTED_TOO: null,
};

// Seeded accounts have made-up addresses that would bounce.
const SEED_CLERK_PREFIX = 'seed_';
const SEED_EMAIL_SUFFIX = '@seed.iqra.edu.pk';

function appUrl() {
  const url = process.env['APP_URL'];
  if (url) return url.replace(/\/$/, '');
  const host = process.env['VERCEL_PROJECT_PRODUCTION_URL'];
  return host ? `https://${host}` : null;
}

// Never throws: a failed email must not affect the action behind it.
export async function emailNotifications(entries: EmailedNotification[]) {
  if (!emailSettings()) return;
  const wanted = entries.filter((e) => SUBJECTS[e.type]);
  if (wanted.length === 0) return;

  try {
    const [users, complaints] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: wanted.map((e) => e.userId) } },
        select: { id: true, clerkId: true, name: true, email: true },
      }),
      prisma.complaint.findMany({
        where: {
          id: { in: wanted.flatMap((e) => e.complaintId ?? []) },
        },
        select: { id: true, ticketNumber: true, submittedById: true },
      }),
    ]);
    const usersById = new Map(users.map((u) => [u.id, u]));
    const complaintsById = new Map(complaints.map((c) => [c.id, c]));
    const base = appUrl();

    const results = await Promise.allSettled(
      wanted.map(async (entry) => {
        const user = usersById.get(entry.userId);
        if (
          !user ||
          user.clerkId.startsWith(SEED_CLERK_PREFIX) ||
          user.email.endsWith(SEED_EMAIL_SUFFIX)
        ) {
          return;
        }

        const complaint = complaintsById.get(entry.complaintId ?? '');
        const ticket = complaint
          ? formatTicketNumber(complaint.ticketNumber)
          : null;
        const area =
          complaint?.submittedById === user.id
            ? '/complaints'
            : '/manage/complaints';
        const link = base && ticket ? `${base}${area}/${ticket}` : null;

        await sendEmail({
          to: { email: user.email, name: user.name },
          subject: ticket
            ? `${SUBJECTS[entry.type]}: ${ticket}`
            : `${SUBJECTS[entry.type]}`,
          text: [
            `Hello ${user.name},`,
            entry.message,
            ...(link ? [`Open it here: ${link}`] : []),
            'University Complaint and Issue Tracking Platform',
          ].join('\n\n'),
        });
      }),
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        console.error('Failed to send an email', result.reason);
      }
    }
  } catch (err) {
    console.error('Failed to prepare emails', err);
  }
}
