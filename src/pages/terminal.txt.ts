import type { APIRoute } from 'astro';
import { site } from '../data/site';
import { projectHref, getRoomProjects } from '../lib/projects';
import { block, bold, dim, picture } from '../lib/terminal';
import { conditions } from '../og/conditions';

/** What `curl ezzyrappeport.com` gets (src/integrations/terminal.ts sends it here): the room, right now, in text. */
export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const over = import.meta.env.DEV ? { t: url.searchParams.get('t'), w: url.searchParams.get('w') } : {};
  const [now, work] = await Promise.all([conditions(new Date(), over), getRoomProjects()]);
  const time = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: site.location.timeZone });
  const here = [time, site.location.label, now.weather].filter(Boolean).join(' · ');
  // Nothing that could steer the terminal gets through from a commit message.
  const what = now.commit && `${now.commit.repo}: ${now.commit.message}`.replace(/[\x00-\x1f\x7f-\x9f]/g, '');
  const commit = what && `${what.length > 60 ? what.slice(0, 59).trimEnd() + '…' : what} (${now.commit!.age})`;
  const wide = Math.max(...work.map((p) => p.data.name.length));
  const body = [
    '',
    picture(now),
    '',
    `  ${bold(site.name)}  ${dim(here)}`,
    '',
    block(site.intro),
    '',
    ...work.map((p) => `  ${p.data.name.padEnd(wide)}  ${dim(new URL(projectHref(p), site.url).href)}`),
    '',
    ...(commit ? [`  ${dim('Latest public commit')}`, `  ${commit}`, ''] : []),
    `  ${site.contact.email}`,
    ...site.links.map((l) => `  ${l.href}`),
    '',
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=120', 'X-Robots-Tag': 'noindex' } });
};
