import type { Phase } from './palette.ts';

export type Weather = 'clear' | 'cloudy' | 'fog' | 'rain';

/** Solar elevation in degrees (NOAA approximation, good to well under a degree). */
export function sunElevation(date: Date, lat: number, lon: number): number {
  const rad = Math.PI / 180;
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const eps = (23.439 - 0.0000004 * n) * rad;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24;
  const lst = (gmst * 15 + lon) * rad;
  const ha = lst - ra;
  const el = Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha));
  return el / rad;
}

/** Pacific wall-clock hour (0–24, fractional) for a date. */
export function localHour(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get('hour') + get('minute') / 60;
}

/** Morning and dusk are the hour around sunrise and sunset; night is below civil twilight. */
export function phaseAt(date: Date, lat: number, lon: number, timeZone: string): Phase {
  const el = sunElevation(date, lat, lon);
  if (el < -6) return 'night';
  if (el < 8) return localHour(date, timeZone) < 12 ? 'morning' : 'dusk';
  return 'day';
}

/**
 * A date at a given Pacific wall-clock time today, for the `?t=21:00` override.
 * Pacific is UTC−8 or UTC−7; try both and keep the one that reads back right.
 */
export function pacificToday(hhmm: string, timeZone: string, now = new Date()): Date | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const want = Number(m[1]) + Number(m[2]) / 60;
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  for (const off of [8, 7]) {
    const d = new Date(`${ymd}T${m[1].padStart(2, '0')}:${m[2]}:00Z`);
    d.setUTCHours(d.getUTCHours() + off);
    if (Math.abs(localHour(d, timeZone) - want) < 0.01) return d;
  }
  return null;
}

/** WMO weather codes from Open-Meteo, folded into what the window can show. */
export function weatherFromCode(code: number): Weather {
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
  if (code >= 71 && code <= 86) return 'rain';
  if (code === 3 || code === 2) return 'cloudy';
  return 'clear';
}
