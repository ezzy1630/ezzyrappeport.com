import type { Phase } from './palette.ts';

export type Weather = 'clear' | 'cloudy' | 'fog' | 'rain';

/** Where the sun is: elevation above the horizon and azimuth clockwise from north, both in degrees. */
export interface Sun {
  el: number;
  az: number;
}

/** Sun position (NOAA approximation, good to well under a degree). */
export function sunPosition(date: Date, lat: number, lon: number): Sun {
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
  const phi = lat * rad;
  const el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / rad + 180;
  return { el: el / rad, az: ((az % 360) + 360) % 360 };
}

/** Solar elevation in degrees. */
export function sunElevation(date: Date, lat: number, lon: number): number {
  return sunPosition(date, lat, lon).el;
}

/** Phase for a sun elevation: night below civil twilight, morning or dusk while the sun is low. */
export function phaseOf(sun: Sun): Phase {
  if (sun.el < -6) return 'night';
  if (sun.el < 8) return sun.az < 180 ? 'morning' : 'dusk';
  return 'day';
}

/** A stand-in sun for each phase: static pictures, the ?t=dusk override and the light switch use it. */
export const PHASE_SUN: Record<Phase, Sun> = {
  morning: { el: 3, az: 118 },
  day: { el: 38, az: 195 },
  dusk: { el: 1, az: 244 },
  night: { el: -25, az: 330 },
};

/** Pacific wall-clock hour (0–24, fractional) for a date. */
export function localHour(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get('hour') + get('minute') / 60;
}

/** Morning and dusk are while the sun is low; night is below civil twilight. */
export function phaseAt(date: Date, lat: number, lon: number): Phase {
  return phaseOf(sunPosition(date, lat, lon));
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
