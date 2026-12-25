import type { Priority } from '@/generated/prisma/enums';

// Vote counts that raise a complaint's priority by one level.
export const AFFECTED_MILESTONES = [5, 15] as const;

// Stored on the audit row, so the timeline shows it as automatic.
export const AFFECTED_RAISE_NOTE = 'Raised automatically from votes';

// One level up, never past High. Critical stays a manual decision.
const NEXT_LEVEL: Partial<Record<Priority, Priority>> = {
  LOW: 'MEDIUM',
  MEDIUM: 'HIGH',
};

export function raisedPriority(current: Priority): Priority | null {
  return NEXT_LEVEL[current] ?? null;
}
