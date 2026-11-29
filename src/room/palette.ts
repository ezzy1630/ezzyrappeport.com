/**
 * The room's one palette. Sprites are grids of these single-character keys ('.' is transparent).
 * Light comes from the window on the right; every object uses the same outline (k).
 *
 * Time of day is a palette swap, not a filter: each phase maps every key to a hand-tuned color,
 * so night stays clean instead of dithering to mud. Emissive keys (glow, screen, LED) never darken.
 */
export const KEYS = '.kKWVqoOnpPmbBDgGryYfFhHLEXcjJus1234567890elwzai';

export const C = Object.fromEntries([...KEYS].map((ch, i) => [ch, i])) as Record<string, number>;

/** Day colors, index-aligned with KEYS. */
const BASE: readonly string[] = [
  '#000000', // . transparent
  '#2b2130', // k outline
  '#5e5262', // K plum shadow / dark metal
  '#f0e2c8', // W wall
  '#dcc6a2', // V wall shade
  '#ebb97c', // q wood light
  '#c7864f', // o wood
  '#985c35', // O wood dark
  '#57311f', // n wood deep / hair shadow / frame shade
  '#fdf8ee', // p paper
  '#d8cbb3', // P paper shade
  '#b2b3bb', // m metal light
  '#a9d8e8', // b sky
  '#4f8db3', // B sea
  '#2d4f78', // D navy
  '#9dbd6b', // g leaf
  '#4c7a4e', // G leaf dark / varsity green
  '#d9573f', // r red
  '#f5c24c', // y gold
  '#b97a26', // Y gold dark
  '#f2c7a6', // f skin
  '#d49377', // F skin shade
  '#7d4e2e', // h hair
  '#b27b45', // H hair highlight
  '#fff3cf', // L glow (emissive)
  '#8fe0ff', // E screen glow (emissive)
  '#ff4b36', // X LED (emissive)
  '#7d7286', // c charcoal highlight (Ezzy's quarter-zip)
  '#2a1c1a', // j hair shadow (Ezzy)
  '#46302a', // J hair (Ezzy)
  '#7a5643', // u hair highlight (Ezzy)
  '#b2705a', // s skin deep: jaw edge and under-chin shadow (Ezzy)
  // Ezzy's top, three tones (shade, base, light) per color. Outfits are drawn in 1/2/3 and recolored.
  '#22402e', // 1 forest shade
  '#31593f', // 2 forest
  '#4b7a55', // 3 forest light
  '#253a78', // 4 cobalt shade
  '#3352a6', // 5 cobalt
  '#5577c8', // 6 cobalt light
  '#cbb68f', // 7 cream shade
  '#f5ecd6', // 8 cream
  '#fffaee', // 9 cream light
  '#d9c7a0', // 0 trim: drawstrings and buttons, a muted cream
  // Ezzy's face.
  '#9a592b', // e glasses: one brandy-tortoise frame color, lighter and warmer than his hair
  '#f6d2b6', // l lens tint: a soft warm cream a step lighter than the skin, so the eyes stay the focus
  '#6b4034', // w jaw outline: a deep warm brown, a step lighter than the hair's outline
  '#ebb69b', // z blush: one warm-peach step darker than the skin
  '#c07a62', // a mouth: a soft warm brown-peach
  '#7fcbe4', // i screen rim (emissive): the Mac's light on the edge of his face and hands after dark
];
const EMISSIVE = new Set(['L', 'E', 'X', 'i']);

export type Phase = 'morning' | 'day' | 'dusk' | 'night';

/**
 * Light levels written by the light mask: 0 ambient, 1 lamp fringe, 2 lamp pool, 3 sun patch,
 * 4 true color (screens, which light themselves).
 */
export const LIGHT = { ambient: 0, fringe: 1, pool: 2, sun: 3, screen: 4, glow: 5, glowHi: 6, moon: 7 } as const;
/** How many light levels there are: palettes are built for 0 to LEVELS - 1. */
export const LEVELS = 8;
/**
 * Indexed PNGs (posters, page headers) hold at most 256 colors and eight levels of the palette don't fit,
 * so in those the screen's two rings of glow fall back to the fringe and the pool, and moonlight to the
 * dark. The canvas keeps them all.
 */
export const pngLevel = (lv: number) =>
  lv === LIGHT.glow ? LIGHT.fringe : lv === LIGHT.glowHi ? LIGHT.pool : lv === LIGHT.moon ? LIGHT.ambient : lv;

/** The Mac's light: its color (what's on the screen), how strong it is (how dark the room is), and a typing pulse. */
export interface Glow {
  tint: readonly [number, number, number];
  strength: number;
  boost: number;
}
/** The screen's own cyan, when nothing tints it. */
export const SCREEN_TINT = [60, 190, 255] as const;
/** How much the screen's glow shows: faint while it's still light out, full once it's properly dark. */
export function glowStrength(sun: { el: number } | null, phase: Phase): number {
  const el = sun ? sun.el : phase === 'night' ? -20 : phase === 'day' ? 30 : 2;
  return Math.max(0.35, Math.min(1, 0.35 + ((6 - el) / 14) * 0.65));
}
/** Moonlight: only a touch lighter than the night, and colder. */
const MOON: Grade = [0.35, 0.38, 0.54, 18, 20, 42];
type Grade = readonly [number, number, number, number, number, number];
const GRADES: Record<Phase, readonly [Grade, Grade, Grade, Grade]> = {
  // [mulR, mulG, mulB, addR, addG, addB]
  day: [
    [1, 1, 1, 0, 0, 0],
    [1, 1, 1, 0, 0, 0],
    [1, 1, 1, 0, 0, 0],
    [1.04, 1.03, 0.98, 10, 8, 2],
  ],
  morning: [
    [0.97, 0.95, 0.93, 6, 4, 6],
    [0.97, 0.95, 0.93, 6, 4, 6],
    [0.97, 0.95, 0.93, 6, 4, 6],
    [1.04, 1.0, 0.9, 12, 8, 0],
  ],
  dusk: [
    [0.82, 0.72, 0.7, 14, 8, 14],
    [0.9, 0.76, 0.62, 18, 10, 6],
    [0.98, 0.86, 0.68, 14, 8, 0],
    [0.95, 0.72, 0.58, 30, 12, 6],
  ],
  night: [
    [0.3, 0.32, 0.45, 16, 16, 34],
    [0.62, 0.52, 0.47, 14, 12, 22],
    [0.96, 0.84, 0.66, 10, 6, 2],
    [0.3, 0.32, 0.45, 16, 16, 34],
  ],
};

function hex(h: string): [number, number, number] {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

/** Sunrise: like dusk, but pinker and a little cooler. */
const SUNRISE: readonly [Grade, Grade, Grade, Grade] = [
  [0.93, 0.86, 0.84, 12, 6, 8],
  [0.95, 0.86, 0.78, 14, 8, 6],
  [0.98, 0.88, 0.74, 14, 8, 2],
  [1.0, 0.82, 0.72, 26, 14, 12],
];
/** In daylight the lamp is off, so level 1 is free: it's the faint haze of a sunbeam in the air. */
const HAZE: Grade = [1.02, 1.01, 0.98, 7, 5, 1];

/**
 * The grade for a real sun position, blended across elevation so the room drifts through the day instead
 * of switching: night, twilight, sunrise or sunset gold, soft morning light, full day.
 */
function gradeAt(level: number, el: number, az: number): Grade {
  const am = az < 180;
  const gold = am ? SUNRISE : GRADES.dusk;
  const soft: Grade = level === 1 ? HAZE : GRADES.morning[level];
  const day: Grade = level === 1 ? HAZE : GRADES.day[level];
  const keys: [number, Grade][] = [
    [-12, GRADES.night[level]],
    [-4, mix(GRADES.night[level], gold[level], 0.5)],
    [1, gold[level]],
    [8, soft],
    [22, day],
  ];
  if (el <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [e1, g1] = keys[i];
    if (el <= e1) {
      const [e0, g0] = keys[i - 1];
      return mix(g0, g1, (el - e0) / (e1 - e0));
    }
  }
  return keys[keys.length - 1][1];
}
function mix(a: Grade, b: Grade, f: number): Grade {
  return a.map((v, i) => v + (b[i] - v) * f) as unknown as Grade;
}

/**
 * RGB triples for one phase and light level. With a sun position the grade follows the real sky;
 * without one it's the phase's own grade (static pictures).
 */
export function paletteRGB(phase: Phase, level: number, sun?: { el: number; az: number }, glow?: Glow): [number, number, number][] {
  const grade = (lv: number): Grade => (sun ? gradeAt(lv, sun.el, sun.az) : GRADES[phase][lv]);
  const apply = (g: Grade, r: number, gg: number, b: number): [number, number, number] => [r * g[0] + g[3], gg * g[1] + g[4], b * g[2] + g[5]];
  if (level === LIGHT.glow || level === LIGHT.glowHi) {
    // The screen's light in RGB: how bright the lamp's pool would make each color, carried over into the
    // screen's color (so warm paper turns cool, not mint), plus a little of it added; eased back toward the
    // plain fringe of light while the room isn't dark yet.
    const { tint, strength: s, boost } = glow ?? { tint: SCREEN_TINT, strength: glowStrength(sun ?? null, phase), boost: 0 };
    const pool = grade(LIGHT.pool), fringe = grade(LIGHT.fringe), amb = grade(LIGHT.ambient);
    const add = 0.12 * (1 + boost);
    return BASE.map((h, i) => {
      const [r, gg, b] = hex(h);
      if (EMISSIVE.has(KEYS[i])) return [r, gg, b];
      const lp = apply(pool, r, gg, b);
      const lum = 0.3 * lp[0] + 0.59 * lp[1] + 0.11 * lp[2];
      const lit = lp.map((v, c) => (v * 0.5 + ((lum * tint[c]) / 255) * 0.62) * (1 + boost * 0.5) + tint[c] * add);
      const fr = apply(fringe, r, gg, b);
      const hi = lit.map((v, c) => fr[c] + (v - fr[c]) * s);
      if (level === LIGHT.glowHi) return hi.map(clamp) as [number, number, number];
      const dark = apply(amb, r, gg, b);
      return hi.map((v, c) => clamp(dark[c] + (v - dark[c]) * 0.5 * s)) as [number, number, number];
    });
  }
  const g: Grade = level === LIGHT.screen ? [1, 1, 1, 0, 0, 0] : level === LIGHT.moon ? MOON : grade(level);
  return BASE.map((h, i) => {
    const [r, gg, b] = hex(h);
    if (EMISSIVE.has(KEYS[i])) return [r, gg, b];
    return [clamp(r * g[0] + g[3]), clamp(gg * g[1] + g[4]), clamp(b * g[2] + g[5])];
  });
}

/** Little-endian packed RGBA (for Uint32Array views over ImageData). Index 0 is transparent. */
export function palette32(phase: Phase, level: number, sun?: { el: number; az: number }, glow?: Glow): Uint32Array {
  const out = new Uint32Array(KEYS.length);
  paletteRGB(phase, level, sun, glow).forEach(([r, g, b], i) => {
    out[i] = i === 0 ? 0 : (255 << 24) | (b << 16) | (g << 8) | r;
  });
  return out;
}

export function hexOf(i: number): string {
  return BASE[i];
}
