import { z } from 'zod';

const ticketNumber = z.coerce.number().int().positive();

export const submitterUpdateSchema = z.object({
  ticketNumber,
  note: z
    .string()
    .trim()
    .min(1, 'Write your update first.')
    .max(1000, 'Keep updates under 1,000 characters.'),
});

export const withdrawSchema = z.object({
  ticketNumber,
  reason: z
    .string()
    .trim()
    .max(500, 'Keep the reason under 500 characters.')
    .transform((v) => v || undefined),
});
