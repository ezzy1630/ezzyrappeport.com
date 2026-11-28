// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Static output; Vercel serves dist/ as-is (no adapter needed).
export default defineConfig({
  site: 'https://www.ezzyrappeport.com',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      // Dev-only and error pages stay out of the sitemap.
      filter: (page) => !/\/(room-lab|404)\/?$/.test(new URL(page).pathname),
    }),
  ],
});
