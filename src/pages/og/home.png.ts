import type { APIRoute } from 'astro';
import { drawHome } from '../../og/cards';
import { serveCard } from '../../og/encode';

/** The home page's link-preview card: the room as it is right now, drawn on request. */
export const prerender = false;
export const GET: APIRoute = ({ request }) => serveCard(request, 'png', drawHome);
