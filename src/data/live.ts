/**
 * Live numbers, fetched once per build from the GitHub API.
 * Never fails the build: any error, timeout or odd response leaves that field undefined,
 * and the pages fall back to static content or show nothing.
 * Set GITHUB_TOKEN to avoid the 60-requests-per-hour anonymous limit.
 */
import type { LiveData } from '../room/contract';

const USER = 'ezzy1630';
const DOWNRIGHT_REPO = 'ezzy1630/Downright';
const TIMEOUT_MS = 6000;

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.length > 0 ? v : undefined);

function token(): string | undefined {
  const fromVite = (import.meta.env as Record<string, string | undefined>).GITHUB_TOKEN;
  const fromNode = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.GITHUB_TOKEN;
  return fromVite || fromNode || undefined;
}

async function github(path: string): Promise<unknown> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'ezzyrappeport.com-build',
  };
  const t = token();
  if (t) headers.Authorization = `Bearer ${t}`;
  try {
    const res = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return undefined;
    return await res.json();
  } catch {
    return undefined;
  }
}

async function downrightStars(): Promise<number | undefined> {
  const repo = await github(`/repos/${DOWNRIGHT_REPO}`);
  if (!isObj(repo)) return undefined;
  const n = repo.stargazers_count;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
}

async function latestCommit(): Promise<LiveData['latestCommit']> {
  const events = await github(`/users/${USER}/events/public?per_page=50`);
  if (!Array.isArray(events)) return undefined;
  for (const event of events) {
    if (!isObj(event) || event.type !== 'PushEvent' || !isObj(event.repo) || !isObj(event.payload)) continue;
    const repo = str(event.repo.name);
    const sha = str(event.payload.head);
    if (!repo || !sha) continue;

    // Push payloads may omit commit details; fetch the head commit when they do.
    let message: string | undefined;
    let date = str(event.created_at);
    const commits = event.payload.commits;
    const head = Array.isArray(commits) ? commits.find((c) => isObj(c) && c.sha === sha) : undefined;
    if (isObj(head)) message = str(head.message);
    if (!message) {
      const commit = await github(`/repos/${repo}/commits/${sha}`);
      if (isObj(commit) && isObj(commit.commit)) {
        message = str(commit.commit.message);
        if (isObj(commit.commit.author)) date = str(commit.commit.author.date) ?? date;
      }
    }
    const firstLine = message?.split('\n')[0]?.trim();
    if (!firstLine || !date) continue;
    return { repo, message: firstLine, date, url: `https://github.com/${repo}/commit/${sha}` };
  }
  return undefined;
}

async function load(): Promise<LiveData> {
  const [stars, commit] = await Promise.all([downrightStars(), latestCommit()]);
  const live: LiveData = {};
  if (stars !== undefined) live.downrightStars = stars;
  if (commit) live.latestCommit = commit;
  return live;
}

let cached: Promise<LiveData> | undefined;

/** Memoized per build: every page shares one round of requests. */
export function getLiveData(): Promise<LiveData> {
  cached ??= load();
  return cached;
}
