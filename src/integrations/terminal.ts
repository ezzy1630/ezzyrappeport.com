/**
 * `curl ezzyrappeport.com` gets the room drawn in the terminal (src/pages/terminal.txt.ts) instead of HTML.
 * The home page is a static file, so the switch on the caller has to happen in front of it: here in dev, and
 * on Vercel with a route added to the build output, after the adapter has written it.
 */
import { readFile, writeFile } from 'node:fs/promises';
import type { AstroIntegration } from 'astro';

const CALLERS = '^(curl|Wget|HTTPie|xh)/.*';
const OUTPUT = '.vercel/output/config.json';

export default function terminal(): AstroIntegration {
  let root: URL;
  return {
    name: 'terminal-room',
    hooks: {
      'astro:config:done': ({ config }) => {
        root = config.root;
      },
      'astro:server:setup': ({ server }) => {
        const callers = new RegExp(CALLERS);
        server.middlewares.use((req, _res, next) => {
          if (/^\/(\?.*)?$/.test(req.url ?? '') && callers.test(req.headers['user-agent'] ?? '')) req.url = '/terminal.txt' + req.url!.slice(1);
          next();
        });
      },
      'astro:build:done': async ({ logger }) => {
        const file = new URL(OUTPUT, root);
        const text = await readFile(file, 'utf8').catch(() => null);
        if (!text) return logger.warn('no Vercel output here, so curl will get HTML');
        // The server function only takes a path from a route that carries the build's own token; the adapter
        // has just written that token into its routes for the cached pages.
        const token = /x_astro_path=[^"]*?&(x_astro_path_token=[^"&]+)/.exec(text)?.[1] ?? /(x_astro_path_token=[^"&]+)/.exec(text)?.[1];
        if (!token) throw new Error('[terminal] the Vercel adapter changed how it routes; see src/integrations/terminal.ts');
        const output = JSON.parse(text);
        output.routes.unshift({
          src: '^/$',
          has: [{ type: 'header', key: 'user-agent', value: CALLERS }],
          dest: `/_render?x_astro_path=/terminal.txt&${token}`,
        });
        await writeFile(file, JSON.stringify(output, null, '\t'));
      },
    },
  };
}
