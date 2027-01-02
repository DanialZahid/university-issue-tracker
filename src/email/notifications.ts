import 'server-only';
import { prisma } from '@/db/client';
import type { NotificationType } from '@/generated/prisma/enums';
import { emailSettings, sendEmail } from '@/email/send';
import { emailHtml, PLATFORM_NAME, type EmailDetail } from '@/email/template';
import { statusLabels } from '@/utils/complaint-labels';
import { formatDateTime } from '@/utils/date';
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

// The same icons the complaint page uses, as files in public/email-icons.
const STATUS_ICONS = {
  PENDING: 'clock',
  IN_PROGRESS: 'loader',
  RESOLVED: 'circle-check',
};
const DEPARTMENT_ICONS: Record<string, string> = {
  IT: 'monitor',
  Administration: 'landmark',
  Academics: 'book-open',
  Media: 'megaphone',
};

const EXCERPT_LENGTH = 200;

// One line of the description, cut at a word when it is long.
function excerpt(text: string) {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= EXCERPT_LENGTH) return line;
  const cut = line.slice(0, EXCERPT_LENGTH);
  const space = cut.lastIndexOf(' ');
  return `${space > 0 ? cut.slice(0, space) : cut}...`;
}

function sentenceCase(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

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
        select: {
          id: true,
          ticketNumber: true,
          submittedById: true,
          title: true,
          description: true,
          status: true,
          priority: true,
          locationDetail: true,
          createdAt: true,
          category: { select: { name: true } },
          location: { select: { name: true } },
          department: { select: { name: true } },
        },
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

        const heading = `${SUBJECTS[entry.type]}`;
        const summary = complaint ? excerpt(complaint.description) : undefined;
        const details: EmailDetail[] = complaint
          ? [
              {
                icon: 'message-square-warning',
                label: 'Ticket',
                value: formatTicketNumber(complaint.ticketNumber),
              },
              {
                icon: STATUS_ICONS[complaint.status],
                label: 'Status',
                value: statusLabels[complaint.status],
              },
              {
                icon: 'flag',
                label: 'Priority',
                value: sentenceCase(complaint.priority),
              },
              {
                icon: 'tag',
                label: 'Category',
                value: complaint.category.name,
              },
              {
                icon: 'map-pin',
                label: 'Location',
                value: [complaint.location.name, complaint.locationDetail]
                  .filter(Boolean)
                  .join(', '),
              },
              {
                icon:
                  DEPARTMENT_ICONS[complaint.department?.name ?? ''] ??
                  'building-2',
                label: 'Handled by',
                value: complaint.department?.name ?? 'Not set',
              },
              {
                icon: 'calendar-clock',
                label: 'Submitted',
                value: formatDateTime(complaint.createdAt),
              },
            ]
          : [];

        await sendEmail({
          to: { email: user.email, name: user.name },
          subject: ticket ? `${heading}: ${ticket}` : heading,
          text: [
            `Hello ${user.name},`,
            entry.message,
            ...(complaint ? [`${complaint.title}\n${summary}`] : []),
            details.map((d) => `${d.label}: ${d.value}`).join('\n'),
            ...(link ? [`Open it here: ${link}`] : []),
            PLATFORM_NAME,
          ]
            .filter(Boolean)
            .join('\n\n'),
          html: emailHtml({
            heading,
            name: user.name,
            message: entry.message,
            title: complaint?.title,
            description: summary,
            details,
            link,
            assetUrl: base,
          }),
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
