import type { Priority } from '@/generated/prisma/enums';

// Critical outweighs everything else combined, so it always comes first.
// Below that, an old or widely reported complaint can pass a fresh High one.
const PRIORITY_POINTS: Record<Priority, number> = {
  CRITICAL: 200,
  HIGH: 60,
  MEDIUM: 30,
  LOW: 10,
};
const MAX_AGE_POINTS = 30; // one per day open
const POINTS_PER_REPORT = 5;
const MAX_REPORT_POINTS = 30;
const PHOTO_POINTS = 5;
const CAMERA_PHOTO_POINTS = 10;

export type RankInput = {
  priority: Priority;
  createdAt: Date;
  affected: number;
  duplicates: number;
  photos: number;
  cameraPhotos: number;
};

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export function rankComplaint(c: RankInput, now: Date) {
  const days = Math.floor((now.getTime() - c.createdAt.getTime()) / 86_400_000);
  const reports = c.affected + c.duplicates;

  const score =
    PRIORITY_POINTS[c.priority] +
    Math.min(Math.max(days, 0), MAX_AGE_POINTS) +
    Math.min(reports * POINTS_PER_REPORT, MAX_REPORT_POINTS) +
    (c.cameraPhotos > 0
      ? CAMERA_PHOTO_POINTS
      : c.photos > 0
        ? PHOTO_POINTS
        : 0);

  const reasons = [
    days < 1 ? 'Reported today' : `Open ${plural(days, 'day', 'days')}`,
  ];
  if (c.affected > 0) reasons.push(`${c.affected} affected too`);
  if (c.duplicates > 0) {
    reasons.push(plural(c.duplicates, 'duplicate report', 'duplicate reports'));
  }
  if (c.cameraPhotos > 0) reasons.push('Photo with camera data');
  else if (c.photos > 0) reasons.push('Photo attached');

  return { score, reasons };
}
