import { z } from 'zod';

export const BOARD_PAGE_SIZE = 20;

const optionalId = z.string().trim().min(1).max(40).optional().catch(undefined);

const ymd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

// Every field falls back to a safe default, so a hand-edited URL never errors.
export const boardFiltersSchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS']).optional().catch(undefined),
  sort: z.enum(['age', 'affected']).optional().catch(undefined),
  dir: z.enum(['asc', 'desc']).optional().catch(undefined),
  from: ymd,
  to: ymd,
  q: z.string().trim().max(100).optional().catch(undefined),
  category: optionalId,
  location: optionalId,
  page: z.coerce.number().int().min(1).catch(1),
});

export type BoardFilters = z.infer<typeof boardFiltersSchema>;
