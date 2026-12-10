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
