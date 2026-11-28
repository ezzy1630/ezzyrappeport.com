import type { APIRoute } from 'astro';
import { site } from '../../data/site';
import { HOME_LINE, presentIds } from '../../og/cards';
import { homeCard } from '../../og/render';

/** The home page's link-preview card, rendered from the room at build time. */
export const GET: APIRoute = async () =>
  new Response(await homeCard({ name: site.name, line: HOME_LINE, ids: await presentIds() }), {
    headers: { 'Content-Type': 'image/png' },
  });
