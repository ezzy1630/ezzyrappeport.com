import type { APIRoute } from 'astro';
import { COOKIE, cookieOptions, isEzzy, json, ours, readJson, signIn, store } from '../../lib/guestbook';

/** Ezzy's side of the guestbook (the page is src/pages/guestbook/index.astro). */
export const prerender = false;

export const GET: APIRoute = async ({ cookies }) => {
  const s = store();
  if (!s) return json({ error: 'The guestbook isn’t set up here.' }, 503);
  if (!isEzzy(cookies.get(COOKIE)?.value)) return json({ error: 'Sign in.' }, 401);
  return json({ notes: (await s.all()).sort((a, b) => b.at - a.at) });
};

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const s = store();
  if (!s) return json({ error: 'The guestbook isn’t set up here.' }, 503);
  if (!ours(request)) return json({ error: 'Nope.' }, 403);
  const body = ((await readJson(request)) ?? {}) as { password?: unknown; id?: unknown; status?: unknown };
  if (body.password !== undefined) {
    const value = await signIn(s, body.password, clientAddress);
    if (value === 'wait') return json({ error: 'Too many tries. Give it 15 minutes.' }, 429);
    if (!value) return json({ error: 'That’s not it.' }, 401);
    cookies.set(COOKIE, value, cookieOptions);
    return json({ ok: true });
  }
  if (!isEzzy(cookies.get(COOKIE)?.value)) return json({ error: 'Sign in.' }, 401);
  const status = body.status;
  if (typeof body.id !== 'string' || (status !== 'up' && status !== 'tossed' && status !== 'waiting')) return json({ error: 'Which note?' }, 400);
  const note = (await s.all()).find((n) => n.id === body.id);
  if (!note) return json({ error: 'That note is gone.' }, 404);
  await s.put({ ...note, status });
  return json({ ok: true });
};
