import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// To add a tidbit, drop a .md file in src/content/tidbits. The filename becomes its link.
// Add `draft: true` under the date to keep one off the site.
const tidbits = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/tidbits' }),
  schema: z.object({
    date: z.coerce.date(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { tidbits };
