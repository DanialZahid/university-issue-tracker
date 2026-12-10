import { z } from 'zod';

const name = z
  .string()
  .trim()
  .min(2, 'Enter a name of at least 2 characters.')
  .max(80, 'Keep the name under 80 characters.');

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.'));

export const headSchema = z.object({
  departmentId: z.string().min(1),
  headName: name,
  headEmail: email,
});

export const staffSchema = z.object({
  id: z
    .string()
    .trim()
    .transform((v) => v || undefined),
  departmentId: z.string().min(1, 'Choose a department.'),
  name,
  email,
  isActive: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

export type HeadInput = z.infer<typeof headSchema>;
export type StaffInput = z.infer<typeof staffSchema>;

export const EFFORT_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480];

export const categorySchema = z
  .object({
    id: z
      .string()
      .trim()
      .transform((v) => v || undefined),
    name: z.string().trim().max(40, 'Keep the name under 40 characters.'),
    departmentId: z.string().min(1, 'Choose a department.'),
    description: z
      .string()
      .trim()
      .max(200, 'Keep the description under 200 characters.'),
    effortMinutes: z.coerce
      .number()
      .int()
      .refine((v) => EFFORT_OPTIONS.includes(v), 'Choose an effort estimate.'),
  })
  .refine((v) => v.id || v.name.length >= 3, {
    message: 'Enter a name of at least 3 characters.',
  });

export const locationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter a name of at least 2 characters.')
    .max(40, 'Keep the name under 40 characters.'),
});

export type CategoryInput = z.infer<typeof categorySchema>;
