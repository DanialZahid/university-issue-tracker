import { z } from 'zod';
import { campusDayStart, campusYmd } from '@/utils/date';

const DAY_MS = 86_400_000;
export const DEFAULT_PERIOD_DAYS = 30;
const MAX_PERIOD_DAYS = 366;

const ymd = z.iso.date().optional().catch(undefined);

const schema = z.object({
  from: ymd,
  to: ymd,
  department: z.string().trim().min(1).max(40).optional().catch(undefined),
});

// Every value falls back to the default period, so a hand-edited URL never errors.
export function parseInsightsFilters(raw: unknown) {
  const { from, to, department } = schema.parse(raw);
  const today = campusYmd(new Date());
  const daysBefore = (day: string, days: number) =>
    campusYmd(new Date(campusDayStart(day).getTime() - days * DAY_MS));

  if (from && to && from <= to && from <= today) {
    const end = to > today ? today : to;
    const earliest = daysBefore(end, MAX_PERIOD_DAYS - 1);
    const start = from < earliest ? earliest : from;
    return { from: start, to: end, department, custom: true };
  }
  return {
    from: daysBefore(today, DEFAULT_PERIOD_DAYS - 1),
    to: today,
    department,
    custom: false,
  };
}
