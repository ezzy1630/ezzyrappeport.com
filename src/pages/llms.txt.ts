/**
 * /llms.txt: a plain-text summary of the site for AI agents and search tools (llmstxt.org format).
 * Built from the same approved strings the pages use, so it can't drift from them.
 */
import type { APIRoute } from 'astro';
import { site } from '../data/site';
import { getAlsoProjects, getRoomProjects, projectHref } from '../lib/projects';

export const GET: APIRoute = async () => {
  const abs = (path: string) => new URL(path, site.url).href;
  const work = await getRoomProjects();
  const also = await getAlsoProjects();
  const lines = [
    `# ${site.name}`,
    '',
    `> ${site.intro}`,
    '',
    ...site.facts.map((f) => `- ${f}`),
    `- Email: ${site.contact.email}`,
    ...site.links.map((l) => `- ${l.label}: ${l.href}`),
    '',
    '## Work',
    '',
    ...work.map((p) => `- [${p.data.name}](${abs(projectHref(p))}): ${p.data.oneLiner}`),
    '',
    '## Also made',
    '',
    ...also.map((p) => {
      const link = p.data.links[0]?.href;
      return `- ${link ? `[${p.data.name}](${link})` : p.data.name}: ${p.data.oneLiner}`;
    }),
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
