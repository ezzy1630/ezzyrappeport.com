/**
 * The room's one palette. Sprites are grids of these single-character keys ('.' is transparent).
 * Light comes from the window on the right; every object uses the same outline (k).
 *
 * Time of day is a palette swap, not a filter: each phase maps every key to a hand-tuned color,
 * so night stays clean instead of dithering to mud. Emissive keys (glow, screen, LED) never darken.
 */
export const KEYS = '.kKWVqoOnpPmbBDgGryYfFhHLEXcjJus1234567890elwza';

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
];
const EMISSIVE = new Set(['L', 'E', 'X']);

export type Phase = 'morning' | 'day' | 'dusk' | 'night';

/**
 * Light levels written by the light mask: 0 ambient, 1 lamp fringe, 2 lamp pool, 3 sun patch,
 * 4 true color (screens, which light themselves).
 */
export const LIGHT = { ambient: 0, fringe: 1, pool: 2, sun: 3, screen: 4 } as const;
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
export function paletteRGB(phase: Phase, level: number, sun?: { el: number; az: number }): [number, number, number][] {
  const g: Grade = level === LIGHT.screen ? [1, 1, 1, 0, 0, 0] : sun ? gradeAt(level, sun.el, sun.az) : GRADES[phase][level];
  return BASE.map((h, i) => {
    const [r, gg, b] = hex(h);
    if (EMISSIVE.has(KEYS[i])) return [r, gg, b];
    return [clamp(r * g[0] + g[3]), clamp(gg * g[1] + g[4]), clamp(b * g[2] + g[5])];
  });
}

/** Little-endian packed RGBA (for Uint32Array views over ImageData). Index 0 is transparent. */
export function palette32(phase: Phase, level: number, sun?: { el: number; az: number }): Uint32Array {
  const out = new Uint32Array(KEYS.length);
  paletteRGB(phase, level, sun).forEach(([r, g, b], i) => {
    out[i] = i === 0 ? 0 : (255 << 24) | (b << 16) | (g << 8) | r;
  });
  return out;
}

export function hexOf(i: number): string {
  return BASE[i];
}
