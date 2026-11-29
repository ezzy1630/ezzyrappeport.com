/**
 * Ezzy's recent public commits, from GitHub's public events API. Shared by the build (src/data/live.ts)
 * and the browser (the room's Mac and the footer refresh it on load, so "latest" is really the latest
 * rather than whatever was newest at the last deploy).
 */
import type { PublicCommit } from '../room/contract';

export const GITHUB_USER = 'ezzy1630';
export const RECENT = 5;

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.length > 0 ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

export const EVENTS_PATH = `/users/${GITHUB_USER}/events/public?per_page=50`;
export const commitPath = (repo: string, sha: string) => `/repos/${repo}/commits/${sha}`;

/** The head of each recent push, newest first. Its date is when it was pushed. */
export interface PushHead {
  repo: string;
  sha: string;
  date: string;
  /** From the push payload, when GitHub includes it. */
  message?: string;
}

export function pushHeads(events: unknown, max = RECENT): PushHead[] {
  if (!Array.isArray(events)) return [];
  const out: PushHead[] = [];
  const seen = new Set<string>();
  for (const event of events) {
    if (out.length >= max) break;
    if (!isObj(event) || event.type !== 'PushEvent' || !isObj(event.repo) || !isObj(event.payload)) continue;
    const repo = str(event.repo.name);
    const sha = str(event.payload.head);
    const date = str(event.created_at);
    if (!repo || !sha || !date || seen.has(sha)) continue;
    seen.add(sha);
    const commits = event.payload.commits;
    const head = Array.isArray(commits) ? commits.find((c) => isObj(c) && c.sha === sha) : undefined;
    out.push({ repo, sha, date, message: isObj(head) ? str(head.message) : undefined });
  }
  return out;
}

/** Fills in a push head from GET /repos/:repo/commits/:sha (message and diff size). */
export function toCommit(head: PushHead, detail: unknown): PublicCommit | undefined {
  let message = head.message;
  let additions: number | undefined;
  let deletions: number | undefined;
  if (isObj(detail)) {
    if (isObj(detail.commit)) message = str(detail.commit.message) ?? message;
    if (isObj(detail.stats)) (additions = num(detail.stats.additions)), (deletions = num(detail.stats.deletions));
  }
  const firstLine = message?.split('\n')[0]?.trim();
  if (!firstLine) return undefined;
  const c: PublicCommit = { repo: head.repo, sha: head.sha, message: firstLine, date: head.date, url: `https://github.com/${head.repo}/commit/${head.sha}` };
  if (additions !== undefined && deletions !== undefined) (c.additions = additions), (c.deletions = deletions);
  return c;
}

/** "45m ago", "2h ago", "3d ago", then the date ("Nov 27") once it's a week old. */
export function commitAge(iso: string, timeZone: string, now = Date.now()): { text: string; fresh: boolean } {
  const ms = Math.max(0, now - Date.parse(iso));
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  const fresh = h < 24;
  if (m < 60) return { text: `${Math.max(1, m)}m ago`, fresh };
  if (h < 24) return { text: `${h}h ago`, fresh };
  if (d < 7) return { text: `${d}d ago`, fresh };
  return { text: new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone }), fresh };
}

/* ------------------------------------------------------------------ browser */

const CACHE_KEY = 'live-commits-v1';
const CACHE_MS = 10 * 60000;
let pending: Promise<PublicCommit[] | null> | undefined;

async function gh(path: string): Promise<unknown> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: { Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
}

/**
 * The current list, fetched once per page (the room and the footer share it) and cached for ten minutes.
 * Commits already in the build's list are reused, so a visit usually costs one request. Resolves to null
 * when GitHub can't be reached; callers keep the build's list then.
 */
export function liveCommits(built: PublicCommit[] = []): Promise<PublicCommit[] | null> {
  pending ??= (async () => {
    try {
      const hit = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as { at: number; list: PublicCommit[] } | null;
      if (hit && Date.now() - hit.at < CACHE_MS && Array.isArray(hit.list) && hit.list.length) return hit.list;
    } catch {}
    try {
      const known = new Map(built.map((c) => [c.sha, c]));
      const heads = pushHeads(await gh(EVENTS_PATH));
      if (!heads.length) return null;
      const list = await Promise.all(
        heads.map(async (h) => {
          const had = known.get(h.sha);
          if (had) return { ...had, date: h.date };
          return toCommit(h, await gh(commitPath(h.repo, h.sha)).catch(() => undefined));
        }),
      );
      // Without the newest push the list would say an older commit is the latest: keep the build's then.
      if (!list[0]) return null;
      const out = list.filter((c): c is PublicCommit => c !== undefined);
      if (out.length < list.length) return out;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), list: out }));
      } catch {}
      return out;
    } catch {
      return null;
    }
  })();
  return pending;
}
