import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { STAGES } from './lib/stage';

/**
 * One Markdown file per project in src/content/projects/.
 * Adding a project = one file here + one sprite in src/room/sprites/.
 * The build fails if a required field is missing, so the room can't quietly drift.
 */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      /** Approved one-liner. Exact wording Ezzy picked; don't edit without asking. */
      oneLiner: z.string(),
      /** 'room' = object in the room + full project page. 'also' = one line in "Also made". */
      tier: z.enum(['room', 'also']),
      /** Order within its tier (lower first). */
      order: z.number(),
      /** First commit date (Pacific). Drives the "desk over time" slider. */
      since: z.coerce.date(),
      /** Sprite id in src/room/sprites (room tier must have one). */
      sprite: z.string().optional(),
      role: z.string().optional(),
      credits: z.array(z.string()).default([]),
      status: z.string().optional(),
      /** Where it stands, shown as a paper tag. Labels live in src/lib/stage.ts. */
      stage: z.enum(STAGES).optional(),
      stack: z.array(z.string()).default([]),
      /** Short, verified numbers. Each must have a source in the dossier. */
      facts: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
      links: z.array(z.object({ label: z.string(), href: z.string().url() })).default([]),
      icon: image().optional(),
      /** Shown where the body says `<!-- image 1 -->` (or `<!-- images 2 3 -->`, side by side); the rest come first. */
      images: z
        .array(
          z.object({
            src: image(),
            alt: z.string(),
            caption: z.string().optional(),
            /** A film: the picture above is its poster. */
            video: z.string().url().optional(),
          }),
        )
        .default([]),
      /** Things still missing from Ezzy (photos, wording). Rendered as visible placeholders in dev only. */
      todo: z.array(z.string()).default([]),
      /** true while the long-form body text is a draft Ezzy hasn't approved. */
      draftBody: z.boolean().default(true),
    }),
});

export const collections = { projects };
