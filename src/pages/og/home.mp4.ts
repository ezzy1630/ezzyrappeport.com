import type { APIRoute } from 'astro';
import { drawHome } from '../../og/cards';
import { serveCard } from '../../og/encode';

/** The home card as an eight-second loop of the room right now (iMessage and Discord play it inline). */
export const prerender = false;
export const GET: APIRoute = ({ request }) => serveCard(request, 'mp4', drawHome);
