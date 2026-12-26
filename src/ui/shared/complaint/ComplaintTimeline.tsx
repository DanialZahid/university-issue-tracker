import {
  Archive,
  ArchiveRestore,
  ArrowRightLeft,
  CheckCircle2,
  CircleHelp,
  Clock,
  FilePlus2,
  Flag,
  Loader,
  MessageCircle,
  MessageSquarePlus,
  Send,
  StickyNote,
  Timer,
  Undo2,
  UserRoundCheck,
  UserRoundMinus,
  type LucideIcon,
} from 'lucide-react';
import {
  priorityLabels,
  type PriorityLevel,
} from '@/automation/priority-detection';
import type { AuditAction } from '@/generated/prisma/enums';
import { cn } from '@/utils/cn';
import { AFFECTED_RAISE_NOTE } from '@/schemas/affected';
import { statusLabel } from '@/utils/complaint-labels';
import { formatDateTime, isoDate } from '@/utils/date';
import { formatEffort } from '@/utils/effort';
import { statusTone } from './status-tone';

export type TimelineEvent = {
  id: string;
  action: AuditAction;
  toValue: string | null;
  createdAt: Date;
  fromValue?: string | null;
  note?: string | null;
  performedBy?: { name: string } | null;
};

const NEUTRAL = 'bg-slate-100 text-slate-700';
const SUBMITTED = 'bg-blue-100 text-blue-700';
const ROUTED = 'bg-indigo-100 text-indigo-700';
const NOTE = 'bg-amber-100 text-amber-800';
const REPLY = 'bg-cyan-100 text-cyan-800';
const AUTOMATIC_NOTES = new Set([
  'Set automatically',
  // Stored for AI-set priorities; shown the same as the others.
  'Set automatically with AI',
  'Auto-assigned from category',
  AFFECTED_RAISE_NOTE,
]);

function priorityLabel(value: string | null | undefined): string {
  return value ? (priorityLabels[value as PriorityLevel] ?? value) : '';
}

function visual(event: TimelineEvent): { icon: LucideIcon; tone: string } {
  switch (event.action) {
    case 'CREATED':
      return { icon: FilePlus2, tone: SUBMITTED };
    case 'ASSIGNED':
      return { icon: event.fromValue ? ArrowRightLeft : Send, tone: ROUTED };
    case 'PRIORITY_CHANGED':
      return { icon: Flag, tone: 'bg-orange-100 text-orange-800' };
    case 'NOTE_ADDED':
      return event.toValue === 'VISIBLE'
        ? { icon: MessageCircle, tone: REPLY }
        : { icon: StickyNote, tone: NOTE };
    case 'INFO_REQUESTED':
      return { icon: CircleHelp, tone: NOTE };
    case 'STAFF_ASSIGNED':
      return event.toValue
        ? { icon: UserRoundCheck, tone: 'bg-teal-100 text-teal-800' }
        : { icon: UserRoundMinus, tone: 'bg-rose-100 text-rose-700' };
    case 'EFFORT_CHANGED':
      return { icon: Timer, tone: 'bg-fuchsia-100 text-fuchsia-800' };
    case 'SUBMITTER_UPDATE':
      return { icon: MessageSquarePlus, tone: SUBMITTED };
    case 'WITHDRAWN':
      return { icon: Undo2, tone: NEUTRAL };
    case 'ARCHIVED':
      return { icon: Archive, tone: NEUTRAL };
    case 'UNARCHIVED':
      return { icon: ArchiveRestore, tone: NEUTRAL };
    default:
      if (event.toValue === 'RESOLVED') {
        return { icon: CheckCircle2, tone: statusTone.RESOLVED.soft };
      }
      if (event.toValue === 'IN_PROGRESS') {
        return { icon: Loader, tone: statusTone.IN_PROGRESS.soft };
      }
      return { icon: Clock, tone: statusTone.PENDING.soft };
  }
}

function describe(event: TimelineEvent, asSubmitter: boolean): string {
  switch (event.action) {
    case 'CREATED':
      return 'Complaint submitted';
    case 'ASSIGNED':
      return event.fromValue
        ? `Forwarded from ${event.fromValue} to ${event.toValue ?? 'another department'}`
        : `Sent to ${event.toValue ?? 'the department'}`;
    case 'STATUS_CHANGED':
      return `Status changed to ${statusLabel(event.toValue)}`;
    case 'PRIORITY_CHANGED':
      return event.fromValue
        ? `Priority changed from ${priorityLabel(event.fromValue)} to ${priorityLabel(event.toValue)}`
        : `Priority set to ${priorityLabel(event.toValue)}`;
    case 'NOTE_ADDED':
      return event.toValue === 'VISIBLE'
        ? 'Replied to submitter'
        : 'Internal note added';
    case 'INFO_REQUESTED':
      return 'More information requested';
    case 'STAFF_ASSIGNED':
      if (!event.toValue) return `Unassigned from ${event.fromValue}`;
      return event.fromValue
        ? `Reassigned from ${event.fromValue} to ${event.toValue}`
        : `Assigned to ${event.toValue}`;
    case 'EFFORT_CHANGED':
      return `Effort estimate changed from ${formatEffort(Number(event.fromValue))} to ${formatEffort(Number(event.toValue))}`;
    case 'SUBMITTER_UPDATE':
      return asSubmitter ? 'You added an update' : 'Update from the submitter';
    case 'WITHDRAWN':
      return asSubmitter
        ? 'You withdrew this complaint'
        : 'Withdrawn by the submitter';
    case 'ARCHIVED':
      return 'Archived';
    case 'UNARCHIVED':
      return 'Restored from archive';
    default:
      return 'Updated';
  }
}

type Props = {
  events: TimelineEvent[];
  showActor?: boolean;
  // Wording for the submitter's own page ("You added an update").
  asSubmitter?: boolean;
};

export function ComplaintTimeline({
  events,
  showActor = false,
  asSubmitter = false,
}: Props) {
  return (
    <ol>
      {events.map((event, index) => {
        const { icon: Icon, tone } = visual(event);
        const isLast = index === events.length - 1;
        const automatic = !!event.note && AUTOMATIC_NOTES.has(event.note);
        const actor = automatic ? 'Automatic' : event.performedBy?.name;

        return (
          <li key={event.id} className='relative flex gap-4 pb-7 last:pb-0'>
            {!isLast && (
              <span
                aria-hidden='true'
                className='absolute top-10 bottom-0 left-5 w-px bg-border'
              />
            )}
            <span
              className={cn(
                'relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full',
                tone,
              )}
            >
              <Icon className='size-5' />
            </span>
            <div className='min-w-0 flex-1 pt-0.5'>
              <p className='text-base font-medium'>
                {describe(event, asSubmitter)}
              </p>
              <p className='text-sm text-muted-foreground'>
                <time dateTime={isoDate(event.createdAt)}>
                  {formatDateTime(event.createdAt)}
                </time>
                {showActor && actor ? ` · ${actor}` : ''}
              </p>
              {event.note && !automatic && (
                <p className='mt-2 rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-wrap'>
                  {event.note}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
