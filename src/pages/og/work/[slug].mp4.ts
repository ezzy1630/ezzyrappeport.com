import type { APIRoute } from 'astro';
import { cardProject, drawProject } from '../../../og/cards';
import { serveCard } from '../../../og/encode';

/** A project's card as an eight-second loop of the room right now. */
export const prerender = false;
export const GET: APIRoute = async ({ request, params }) => {
  const project = await cardProject(params.slug);
  if (!project) return new Response(null, { status: 404 });
  return serveCard(request, 'mp4', (now) => drawProject(project, now));
};
