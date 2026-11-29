/**
 * Live numbers, fetched once per build from the GitHub API.
 * Never fails the build: any error, timeout or odd response leaves that field undefined,
 * and the pages fall back to static content or show nothing.
 * Set GITHUB_TOKEN to avoid the 60-requests-per-hour anonymous limit.
 */
import type { LiveData, PublicCommit } from '../room/contract';
import { commitPath, EVENTS_PATH, pushHeads, toCommit } from '../lib/commits';

const DOWNRIGHT_REPO = 'ezzy1630/Downright';
const TIMEOUT_MS = 6000;

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function token(): string | undefined {
  const fromVite = (import.meta.env as Record<string, string | undefined> | undefined)?.GITHUB_TOKEN;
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

/** The last few public commits, newest first: the head of each recent push, with its diff size. */
export async function recentCommits(limit?: number): Promise<PublicCommit[]> {
  const heads = pushHeads(await github(EVENTS_PATH), limit);
  const out = await Promise.all(heads.map(async (h) => toCommit(h, await github(commitPath(h.repo, h.sha)))));
  return out.filter((c): c is PublicCommit => c !== undefined);
}

async function load(): Promise<LiveData> {
  const [stars, commits] = await Promise.all([downrightStars(), recentCommits()]);
  const live: LiveData = {};
  if (stars !== undefined) live.downrightStars = stars;
  if (commits.length) {
    live.latestCommit = commits[0];
    live.recentCommits = commits;
  }
  return live;
}

let cached: Promise<LiveData> | undefined;

/** Memoized per build: every page shares one round of requests. */
export function getLiveData(): Promise<LiveData> {
  cached ??= load();
  return cached;
}
