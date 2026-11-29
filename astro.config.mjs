// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Static output; Vercel serves dist/ as-is (no adapter needed).
export default defineConfig({
  site: 'https://www.ezzyrappeport.com',
  trailingSlash: 'always',
  // Every page's CSS ships inline in <head>, so the first frame is already paper (or the night desk), never white.
  build: { inlineStylesheets: 'always' },
  integrations: [
    sitemap({
      // Dev-only and error pages stay out of the sitemap.
      filter: (page) => !/\/(room-lab|404)\/?$/.test(new URL(page).pathname),
    }),
  ],
});
