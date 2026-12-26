import { z } from 'zod';
import { EFFORT_OPTIONS } from '@/schemas/admin';
import { parseTicketNumber } from '@/utils/ticket';

const ticketNumber = z.coerce.number().int().positive();
const status = z.enum(['PENDING', 'IN_PROGRESS', 'RESOLVED']);
const priority = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

// `expected` is the value the page showed when the manager made the change.
export const statusUpdateSchema = z.object({
  ticketNumber,
  status,
  expected: status,
});

export const priorityUpdateSchema = z.object({
  ticketNumber,
  priority,
  expected: priority,
});

export const effortUpdateSchema = z.object({
  ticketNumber,
  effort: z.coerce
    .number()
    .int()
    .refine((v) => EFFORT_OPTIONS.includes(v), 'Choose an effort estimate.'),
  expected: z.coerce.number().int().positive(),
});

export const forwardSchema = z.object({
  ticketNumber,
  departmentId: z.string().min(1, 'Choose a department.'),
  expected: z.string().min(1),
  reason: z
    .string()
    .trim()
    .max(500, 'Keep the reason under 500 characters.')
    .transform((v) => v || undefined),
});

export const noteSchema = z.object({
  ticketNumber,
  note: z
    .string()
    .trim()
    .min(1, 'Write a note first.')
    .max(1000, 'Keep notes under 1,000 characters.'),
  visibility: z.enum(['INTERNAL', 'VISIBLE']).catch('INTERNAL'),
});

export const archiveSchema = z.object({
  ticketNumber,
  archive: z.enum(['archive', 'restore']),
});

export const duplicateSchema = z.object({
  ticketNumber,
  original: z
    .string()
    .transform((v) => parseTicketNumber(v))
    .pipe(z.number().int().positive()),
});

export const unlinkDuplicateSchema = z.object({ ticketNumber });

export const requestInfoSchema = z.object({
  ticketNumber,
  message: z
    .string()
    .trim()
    .min(1, 'Write what you need to know.')
    .max(500, 'Keep the request under 500 characters.'),
});

// An empty string means nobody.
const optionalId = z.string().transform((v) => v || null);

export const assignStaffSchema = z.object({
  ticketNumber,
  staffId: optionalId,
  expected: optionalId,
});
