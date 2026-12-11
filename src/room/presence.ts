/**
 * What Ezzy is up to, from his public GitHub activity: what his tag in the room says, and whether he's at it
 * right now. Only ever says what GitHub says; with nothing recent it gives the time in Santa Cruz instead.
 */
import { EVENTS_PATH } from '../lib/commits.ts';

export interface Activity {
  id: string;
  at: number;
  /** "Pushed to Downright". */
  what: string;
  /** For something worth cheering, the word for the Mac's screen. */
  cheer?: string;
}

type Json = Record<string, any>;

/** The newest thing in GitHub's list that can be put in plain words. */
export function newest(events: unknown, nameOf: (repo: string) => string): Activity | null {
  if (!Array.isArray(events)) return null;
  for (const e of events as Json[]) {
    const repo = e?.repo?.name, at = Date.parse(e?.created_at);
    if (typeof repo !== 'string' || !at || !e.id) continue;
    const name = nameOf(repo), id = String(e.id), p: Json = e.payload ?? {};
    const say = (what: string, cheer?: string): Activity => ({ id, at, what, cheer });
    switch (e.type) {
      case 'PushEvent':
        return say(`Pushed to ${name}`, 'PUSHED!');
      case 'PullRequestEvent':
        if (p.action === 'merged' || (p.action === 'closed' && p.pull_request?.merged)) return say(`Merged a PR in ${name}`, 'MERGED!');
        if (p.action === 'opened') return say(`Opened a PR in ${name}`);
        continue;
      case 'ReleaseEvent':
        return say(`Released ${name}`, 'SHIPPED');
      case 'PullRequestReviewEvent':
      case 'PullRequestReviewCommentEvent':
        return say(`Reviewed code in ${name}`);
      case 'IssuesEvent':
        if (p.action === 'opened') return say(`Opened an issue in ${name}`);
        continue;
      case 'IssueCommentEvent':
        return say(`Commented on ${name}`);
      case 'CreateEvent':
        if (p.ref_type === 'repository') return say(`Started ${name}`);
        continue;
    }
  }
  return null;
}

/** GitHub allows each visitor 60 requests an hour; once it says no, leave it alone for the rest of the visit. */
let refused = false;
export async function fetchActivity(nameOf: (repo: string) => string): Promise<Activity | null> {
  if (refused) return null;
  try {
    const path = EVENTS_PATH.replace('per_page=50', 'per_page=10');
    const r = await fetch(`https://api.github.com${path}`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(6000) });
    refused = r.status === 403 || r.status === 429;
    return r.ok ? newest(await r.json(), nameOf) : null;
  } catch {
    return null;
  }
}

/** "just now", "4m ago", "3h ago"; empty past a day. */
export function ago(at: number, now = Date.now()): string {
  const m = Math.floor(Math.max(0, now - at) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : '';
}

/** What his tag says. */
export function tagText(a: Activity | null, timeZone: string, now = new Date()): string {
  const age = a && ago(a.at, now.getTime());
  if (a && age) return `${a.what} ${age}`;
  return `${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone })} in Santa Cruz`;
}
