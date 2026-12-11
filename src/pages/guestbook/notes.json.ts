import type { APIRoute } from 'astro';
import { approved, json, ours, post, readJson, store } from '../../lib/guestbook';

/** The guestbook in the room: GET is the approved notes, POST leaves one for Ezzy to look at. */
export const prerender = false;

export const GET: APIRoute = async () => {
  const s = store();
  if (!s) return json({ open: false, notes: [] }, 200, 'public, max-age=0, s-maxage=300');
  try {
    return json({ open: true, notes: await approved(s) }, 200, 'public, max-age=0, s-maxage=60, stale-while-revalidate=600');
  } catch (e) {
    console.error('[guestbook]', e);
    return json({ open: false, notes: [] }, 503);
  }
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const s = store();
  if (!s) return json({ error: 'The guestbook is closed right now.' }, 503);
  if (!ours(request)) return json({ error: 'Nope.' }, 403);
  try {
    const r = await post(s, await readJson(request), clientAddress);
    return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
  } catch (e) {
    console.error('[guestbook]', e);
    return json({ error: 'That didn’t go through. Try again in a minute.' }, 503);
  }
};
