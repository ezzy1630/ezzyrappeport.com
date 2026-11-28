/** Each project page as Markdown, served for `Accept: text/markdown` (see vercel.json). */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getRoomProjects, type Project } from '../../lib/projects';
import { markdownHeaders, projectMarkdown } from '../../lib/agent-text';

export const getStaticPaths = (async () =>
  (await getRoomProjects()).map((p) => ({ params: { slug: p.id }, props: { project: p } }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ project: Project }> = ({ props }) =>
  new Response(projectMarkdown(props.project), { headers: markdownHeaders });
