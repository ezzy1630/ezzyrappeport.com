/**
 * Plain Markdown versions of the site for AI agents: /llms.txt, and the pages served when a
 * request asks for `Accept: text/markdown` (vercel.json rewrites / and /work/<slug>/ to these).
 * Built from the same approved strings the pages use, so they can't drift from them.
 */
import { site } from '../data/site';
import { getAlsoProjects, getRoomProjects, projectHref, type Project } from './projects';
import { STAGE_LABEL } from './stage';
import { monthYear } from './text';

const abs = (path: string) => new URL(path, site.url).href;

export async function siteMarkdown(): Promise<string> {
  const work = await getRoomProjects();
  const also = await getAlsoProjects();
  return [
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
  ].join('\n');
}

export function projectMarkdown(p: Project): string {
  const d = p.data;
  const meta = [d.role, monthYear(d.since), d.stage && STAGE_LABEL[d.stage]].filter(Boolean).join(' · ');
  return [
    `# ${d.name}`,
    '',
    `> ${d.oneLiner}`,
    '',
    meta,
    ...(d.status ? ['', d.status] : []),
    ...(d.facts.length ? ['', ...d.facts.map((f) => `- ${f.label}: ${f.value}`)] : []),
    ...(d.stack.length ? ['', `Built with: ${d.stack.join(', ')}`] : []),
    ...(p.body?.trim() ? ['', p.body.trim()] : []),
    ...(d.images.some((i) => i.caption)
      ? ['', '## Images', '', ...d.images.filter((i) => i.caption).map((i) => `- ${i.caption}`)]
      : []),
    ...(d.links.length ? ['', '## Links', '', ...d.links.map((l) => `- [${l.label}](${l.href})`)] : []),
    '',
    `By [${site.name}](${site.url}/) · ${abs(projectHref(p))}`,
    '',
  ].join('\n');
}

export const markdownHeaders = { 'Content-Type': 'text/markdown; charset=utf-8' };
