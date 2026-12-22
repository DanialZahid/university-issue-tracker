import type { ComplaintStatus } from '@/generated/prisma/enums';

export type ReplySuggestion = { title: string; body: string };

type Context = {
  submitterName: string;
  ticket: string;
  status: ComplaintStatus;
  category: string | null;
  location: string | null;
};

// Rule-based drafts a head can edit before sending. Nothing here is sent
// automatically and no complaint text is copied into the reply.
export function suggestReplies(c: Context): ReplySuggestion[] {
  const first = c.submitterName.trim().split(/\s+/)[0] || 'there';
  const about = [c.category, c.location].filter(Boolean).join(', ');
  const ref = about ? `${c.ticket} (${about})` : c.ticket;

  const byStatus: Record<ComplaintStatus, ReplySuggestion> = {
    PENDING: {
      title: 'Received',
      body: `Hello ${first}, we received ${ref}. It is in our queue and we will update you when work starts.`,
    },
    IN_PROGRESS: {
      title: 'Work in progress',
      body: `Hello ${first}, we are working on ${ref}. We will let you know as soon as it is fixed.`,
    },
    RESOLVED: {
      title: 'Resolved',
      body: `Hello ${first}, ${ref} has been marked resolved. If the problem comes back, please submit a new complaint.`,
    },
  };

  return [
    byStatus[c.status],
    {
      title: 'Thanks for reporting',
      body: `Thank you for reporting this, ${first}. We are looking into it and will reply here if we need anything else from you.`,
    },
  ];
}
