import { z } from 'zod';

export const BOARD_PAGE_SIZE = 20;

const optionalId = z.string().trim().min(1).max(40).optional().catch(undefined);

// Every field falls back to a safe default, so a hand-edited URL never errors.
export const boardFiltersSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  category: optionalId,
  location: optionalId,
  page: z.coerce.number().int().min(1).catch(1),
});

export type BoardFilters = z.infer<typeof boardFiltersSchema>;
