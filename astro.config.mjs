// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// Every page is static. The only server routes are the link-preview cards in src/pages/og/, which draw
// the room as it is right now (prerender = false); the Vercel adapter turns those into functions.
export default defineConfig({
  site: 'https://www.ezzyrappeport.com',
  trailingSlash: 'always',
  // Every page's CSS ships inline in <head>, so the first frame is already paper (or the night desk), never white.
  build: { inlineStylesheets: 'always' },
  adapter: vercel({
    // The cards' fonts and ffmpeg are read from disk at run time, which file tracing can't see.
    includeFiles: [
      './node_modules/@fontsource/hanken-grotesk/files/hanken-grotesk-latin-500-normal.woff',
      './node_modules/@fontsource/hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff',
      './node_modules/ffmpeg-static/ffmpeg',
    ],
    maxDuration: 30,
    // Each card is kept like a static file and redrawn in the background at most once an hour (each video
    // redraw costs real CPU on the Hobby plan). Served that way, the video answers byte-range requests,
    // which Safari (and so X's player on iPhone) needs.
    isr: { expiration: 3600 },
  }),
  integrations: [
    sitemap({
      // Dev-only, error and card-player pages stay out of the sitemap.
      filter: (page) => !/\/(room-lab|404)\/?$|\/og\//.test(new URL(page).pathname),
    }),
  ],
});
