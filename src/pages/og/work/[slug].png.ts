import type { APIRoute } from 'astro';
import { cardProject, drawProject } from '../../../og/cards';
import { serveCard } from '../../../og/encode';

/** One link-preview card per project page: the project's object from the room, large, with its name. */
export const prerender = false;
export const GET: APIRoute = async ({ request, params }) => {
  const project = await cardProject(params.slug);
  if (!project) return new Response(null, { status: 404 });
  return serveCard(request, 'png', (now) => drawProject(project, now));
};
