/**
 * What the room looks like right now, for the link-preview cards: the real Santa Cruz sun, the weather
 * outside the window and Ezzy's latest public commit. Fetched when a card is drawn, never at build time.
 * Every source may fail; the card then shows what it can (plain time of day, the Mac's filler code).
 */
import { recentCommits } from '../data/live';
import { commitAge } from '../lib/commits';
import { site } from '../data/site';
import type { Phase } from '../room/palette';
import type { SceneState } from '../room/scene';
import { pacificToday, PHASE_SUN, phaseOf, sunPosition, weatherFromCode, type Sun, type Weather } from '../room/sky';

export interface Conditions {
  phase: Phase;
  sun: Sun;
  weather: Weather | null;
  /** As the Mac shows it: the repo's short name, the message's first line and how long ago it was pushed. */
  commit: SceneState['commit'];
}

const TTL_MS = 10 * 60_000;
const TIMEOUT_MS = 2500;

/** One value per warm function instance, refreshed after TTL_MS; a failed refresh keeps the last good one. */
function remembered<T>(load: () => Promise<T | null>): () => Promise<T | null> {
  let value: T | null = null;
  let at = 0;
  let pending: Promise<T | null> | null = null;
  return () => {
    if (Date.now() - at < TTL_MS) return Promise.resolve(value);
    pending ??= load()
      .then((v) => {
        if (v !== null) (value = v), (at = Date.now());
        return value;
      })
      .catch(() => value)
      .finally(() => (pending = null));
    return pending;
  };
}

const weatherNow = remembered<Weather>(async () => {
  const { lat, lon, timeZone } = site.location;
  const r = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code&timezone=${encodeURIComponent(timeZone)}`,
    { signal: AbortSignal.timeout(TIMEOUT_MS) },
  );
  if (!r.ok) return null;
  const code = ((await r.json()) as { current?: { weather_code?: unknown } })?.current?.weather_code;
  return typeof code === 'number' ? weatherFromCode(code) : null;
});

const commitNow = remembered<{ repo: string; message: string; date: string }>(async () => {
  const [c] = await recentCommits(1);
  return c ? { repo: c.repo.split('/').pop() ?? c.repo, message: c.message.split('\n')[0], date: c.date } : null;
});

const PHASES: Phase[] = ['morning', 'day', 'dusk', 'night'];
const WEATHERS: Weather[] = ['clear', 'cloudy', 'fog', 'rain'];

/**
 * The room as of `now`. `t` and `w` mirror the room's own ?t= and ?w= overrides (a phase name or a
 * Pacific "21:00"; a weather name), for checking a card at another time of day.
 */
export async function conditions(now = new Date(), over: { t?: string | null; w?: string | null } = {}): Promise<Conditions> {
  const { lat, lon, timeZone } = site.location;
  const named = over.t && (PHASES as string[]).includes(over.t) ? (over.t as Phase) : null;
  const at = (!named && over.t && pacificToday(over.t, timeZone, now)) || now;
  const sun = named ? PHASE_SUN[named] : sunPosition(at, lat, lon);
  const forcedWeather = over.w && (WEATHERS as string[]).includes(over.w) ? (over.w as Weather) : null;
  const [weather, latest] = await Promise.all([forcedWeather ?? weatherNow(), commitNow()]);
  const age = latest && commitAge(latest.date, site.location.timeZone, now.getTime());
  const commit = latest && age ? { repo: latest.repo, message: latest.message, latest: true, age: age.text, fresh: age.fresh } : null;
  return { phase: phaseOf(sun), sun, weather, commit };
}
