import { z } from 'zod';

export const SAVED_REPLY_LIMIT = 20;

export const savedReplySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Give the reply a short title.')
    .max(60, 'Keep the title under 60 characters.'),
  body: z
    .string()
    .trim()
    .min(1, 'Write the reply first.')
    .max(1000, 'Keep replies under 1,000 characters.'),
});

export const deleteSavedReplySchema = z.object({
  id: z.string().min(1),
});
