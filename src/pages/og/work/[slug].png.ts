import type { APIRoute, GetStaticPaths } from 'astro';
import { site } from '../../../data/site';
import { getRoomProjects, type Project } from '../../../lib/projects';
import { smart } from '../../../lib/text';
import { presentIds, roomObject } from '../../../og/cards';
import { projectCard } from '../../../og/render';

export const getStaticPaths = (async () =>
  (await getRoomProjects()).map((project) => ({ params: { slug: project.id }, props: { project } }))) satisfies GetStaticPaths;

/** One link-preview card per project page: the project's object from the room, large, with its name. */
export const GET: APIRoute<{ project: Project }> = async ({ props: { project } }) => {
  const d = project.data;
  const png = await projectCard({
    id: roomObject(project),
    name: d.name,
    byline: site.name,
    note: d.status && smart(d.status),
    ids: await presentIds(),
  });
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
