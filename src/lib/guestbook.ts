/**
 * The guestbook's server side: keeping visitors' notes, and letting only Ezzy decide which go up.
 *
 * Notes live in Upstash Redis (one hash, over its REST API) when the site has been given one; on a dev
 * machine they're a JSON file. With neither, or with no password set, the guestbook is simply closed: the
 * board in the room keeps its index cards and nothing can be posted.
 */
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { getSecret } from 'astro:env/server';
import { NOTE_RE } from '../room/board.ts';

export interface Note {
  id: string;
  /** 144 palette keys: the drawing (src/room/board.ts). */
  px: string;
  name?: string;
  /** When it was sent, ms. */
  at: number;
  status: 'waiting' | 'up' | 'tossed';
}

interface Store {
  all(): Promise<Note[]>;
  put(note: Note): Promise<void>;
  drop(id: string): Promise<void>;
  /** Counts up and returns the count, which is forgotten after `seconds`. */
  bump(key: string, seconds: number): Promise<number>;
}

/** Most waiting at once, and per visitor per day. */
const MAX_WAITING = 200;
const PER_DAY = 5;
const TOSSED_MS = 30 * 86400000;
export const COOKIE = 'guestbook';
const COOKIE_DAYS = 90;

/* ------------------------------------------------------------------ where notes are kept */

function redis(url: string, token: string): Store {
  const run = async (...cmd: (string | number)[]): Promise<unknown> => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
      signal: AbortSignal.timeout(4000),
    });
    const j = (await r.json()) as { result?: unknown; error?: string };
    if (!r.ok || j.error) throw new Error(`guestbook store: ${j.error ?? r.status}`);
    return j.result;
  };
  return {
    async all() {
      const flat = (await run('HVALS', 'guestbook')) as string[];
      return flat.map((s) => JSON.parse(s) as Note);
    },
    async put(note) {
      await run('HSET', 'guestbook', note.id, JSON.stringify(note));
    },
    async drop(id) {
      await run('HDEL', 'guestbook', id);
    },
    async bump(key, seconds) {
      const n = Number(await run('INCR', `guestbook:${key}`));
      if (n === 1) await run('EXPIRE', `guestbook:${key}`, seconds);
      return n;
    },
  };
}

/** Dev only: `.guestbook.json` in the project folder (never committed). */
function file(): Store {
  const path = `${process.cwd()}/.guestbook.json`;
  const read = async (): Promise<Note[]> => {
    try {
      return JSON.parse(await readFile(path, 'utf8')) as Note[];
    } catch {
      return [];
    }
  };
  let queue: Promise<unknown> = Promise.resolve();
  const change = (fn: (notes: Note[]) => Note[]) => {
    const job = queue.then(async () => {
      await writeFile(path + '.tmp', JSON.stringify(fn(await read()), null, 1));
      await rename(path + '.tmp', path);
    });
    queue = job.catch(() => {});
    return job;
  };
  return {
    all: read,
    put: (note) => change((ns) => [...ns.filter((n) => n.id !== note.id), note]),
    drop: (id) => change((ns) => ns.filter((n) => n.id !== id)),
    // Nobody to keep out on a dev machine.
    bump: async () => 1,
  };
}

const DEV = import.meta.env.DEV;
const password = () => getSecret('GUESTBOOK_PASSWORD') || (DEV ? 'preview' : undefined);

let made: Store | null | undefined;
/** Null when the guestbook is closed. */
export function store(): Store | null {
  if (made !== undefined) return made;
  const url = getSecret('KV_REST_API_URL') ?? getSecret('UPSTASH_REDIS_REST_URL');
  const token = getSecret('KV_REST_API_TOKEN') ?? getSecret('UPSTASH_REDIS_REST_TOKEN');
  made = !password() ? null : url && token ? redis(url, token) : DEV ? file() : null;
  return made;
}

/* ------------------------------------------------------------------ visitors */

/** A visitor, as a number that can't be turned back into their address and changes every day. Only used to count. */
function visitor(ip: string): string {
  return createHash('sha256').update(`${new Date().toISOString().slice(0, 10)}|${password()}|${ip}`).digest('hex').slice(0, 20);
}

export const cleanName = (v: unknown): string | undefined =>
  (typeof v === 'string' ? v : '').normalize('NFC').replace(/[^\p{L}\p{N} .'’_@-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || undefined;

export type Posted = { ok: true; note: Note } | { ok: false; status: number; error: string };

export async function post(s: Store, body: unknown, ip: string): Promise<Posted> {
  const { px, name } = (body ?? {}) as { px?: unknown; name?: unknown };
  if (typeof px !== 'string' || !NOTE_RE.test(px)) return { ok: false, status: 400, error: 'That drawing didn’t come through.' };
  if (px.replace(/\./g, '').length < 4) return { ok: false, status: 400, error: 'Draw a little more first.' };
  if ((await s.bump(`post:${visitor(ip)}`, 86400)) > PER_DAY) return { ok: false, status: 429, error: 'That’s plenty for today. Come back tomorrow.' };
  const notes = await s.all();
  if (notes.filter((n) => n.status === 'waiting').length >= MAX_WAITING) return { ok: false, status: 503, error: 'The pile is full right now. Try another day.' };
  // Sweep out what was tossed a month ago.
  for (const n of notes) if (n.status === 'tossed' && Date.now() - n.at > TOSSED_MS) await s.drop(n.id);
  const note: Note = { id: randomUUID(), px, at: Date.now(), status: 'waiting' };
  const clean = cleanName(name);
  if (clean) note.name = clean;
  await s.put(note);
  return { ok: true, note };
}

/** What everyone can see: approved notes, newest first, and nothing about them but the drawing and the name. */
export async function approved(s: Store): Promise<{ px: string; name?: string }[]> {
  const notes = await s.all();
  return notes
    .filter((n) => n.status === 'up' && NOTE_RE.test(n.px))
    .sort((a, b) => b.at - a.at)
    .slice(0, 120)
    .map(({ px, name }) => (name ? { px, name } : { px }));
}

/* ------------------------------------------------------------------ Ezzy */

const sign = (exp: string) => createHmac('sha256', password()!).update(`guestbook-admin|${exp}`).digest('hex');
const same = (a: string, b: string) => {
  const A = createHash('sha256').update(a).digest(), B = createHash('sha256').update(b).digest();
  return timingSafeEqual(A, B);
};

/** Checks the password (ten tries per quarter hour) and returns the cookie's value. */
export async function signIn(s: Store, given: unknown, ip: string): Promise<string | null | 'wait'> {
  if ((await s.bump(`login:${visitor(ip)}`, 900)) > 10) return 'wait';
  if (typeof given !== 'string' || !password() || !same(given, password()!)) return null;
  const exp = String(Date.now() + COOKIE_DAYS * 86400000);
  return `${exp}.${sign(exp)}`;
}
export function isEzzy(cookie: string | undefined): boolean {
  if (!cookie || !password()) return false;
  const [exp, sig] = cookie.split('.');
  return !!sig && Number(exp) > Date.now() && same(sig, sign(exp));
}
export const cookieOptions = { path: '/guestbook/', httpOnly: true, secure: !DEV, sameSite: 'strict', maxAge: COOKIE_DAYS * 86400 } as const;

/** Only our own pages may post here. */
export function ours(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return !!origin && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** The request's JSON, if it's small and is JSON. */
export async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const t = await request.text();
  if (t.length > 2000) return null;
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
}

export const json = (body: unknown, status = 200, cache = 'private, no-store') =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache, 'X-Robots-Tag': 'noindex' } });
