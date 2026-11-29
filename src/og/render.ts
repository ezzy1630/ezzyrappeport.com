/**
 * Link-preview cards (1200×630), drawn on request from the room as it is right now (see conditions.ts).
 * A card is a run of frames: drawScene renders the room into an indexed buffer, scaled by a whole number
 * (nearest neighbour, never smoothed), with the text laid over it. Frame 0 is the PNG; all of them, the MP4.
 * Text is Hanken Grotesk, turned into SVG paths here so the rasterizer needs no installed fonts.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import opentype, { type Font } from 'opentype.js';
import sharp from 'sharp';
import { Pix } from '../room/gfx.ts';
import { LEVELS, paletteRGB } from '../room/palette.ts';
import { drawScene, lightMask, LAYOUTS, staticState, type ObjectId, type SceneState } from '../room/scene.ts';
import type { Conditions } from './conditions.ts';
import { FRAMES, LOOP_MS, pose } from './motion.ts';

export const CARD = { w: 1200, h: 630 } as const;

/** The site's two themes (src/styles/tokens.css): the card goes over to the night desk when the room does. */
const THEMES = {
  day: { paper: '#F5F1EA', ink: '#24212B', muted: '#6B6672', soft: '#3B3742', frame: '#DCC6A2' },
  night: { paper: '#1D1A21', ink: '#F1E9DC', muted: '#A8A097', soft: '#DDD4C6', frame: '#4C4550' },
} as const;
type Theme = (typeof THEMES)[keyof typeof THEMES];
const themeOf = (c: Conditions): Theme => (c.phase === 'night' ? THEMES.night : THEMES.day);
const rgbOf = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/* ------------------------------------------------------------------ type */

const require = createRequire(import.meta.url);
const fonts = new Map<number, Font>();
/** Spelled out in full so the serverless bundle's file tracing (and astro.config's includeFiles) can see them. */
const FONT_FILES = {
  500: '@fontsource/hanken-grotesk/files/hanken-grotesk-latin-500-normal.woff',
  600: '@fontsource/hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff',
} as const;
function font(weight: 500 | 600): Font {
  let f = fonts.get(weight);
  if (!f) {
    const file = require.resolve(FONT_FILES[weight]);
    f = opentype.parse(new Uint8Array(readFileSync(file)).buffer);
    fonts.set(weight, f);
  }
  return f;
}

interface Type {
  weight: 500 | 600;
  size: number;
  /** In em, like CSS letter-spacing. */
  track?: number;
}

function width(t: Type, s: string): number {
  return font(t.weight).getAdvanceWidth(s, t.size, { letterSpacing: t.track ?? 0 });
}

/** One line of text as an SVG path. `x` is the left edge, or the right edge when `align` is 'end'. */
function line(t: Type, s: string, x: number, baseline: number, fill: string, align: 'start' | 'end' = 'start'): string {
  const x0 = align === 'end' ? x - width(t, s) : x;
  const d = font(t.weight).getPath(s, x0, baseline, t.size, { letterSpacing: t.track ?? 0 }).toPathData(2);
  return `<path fill="${fill}" d="${d}"/>`;
}

/** Greedy word wrap to `max` pixels. */
function wrap(t: Type, s: string, max: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of s.split(/\s+/)) {
    const next = cur ? cur + ' ' + word : word;
    if (cur && width(t, next) > max) (out.push(cur), (cur = word));
    else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

/** Largest size (stepping down from t.size) at which `s` fits in `max` pixels on one line. */
function fit(t: Type, s: string, max: number, min: number): Type {
  let size = t.size;
  while (size > min && width({ ...t, size }, s) > max) size -= 2;
  return { ...t, size };
}

/* ------------------------------------------------------------------ pixels */

/**
 * The room drawn into a canvas of `cols`×`rows` art pixels, ready to be posed and redrawn frame by frame.
 * Extra width extends the walls and floor on both sides (the room centers itself); extra height extends
 * the floor toward the viewer.
 */
function roomPixels(cols: number, rows: number, ids: readonly ObjectId[], c: Conditions, active: ObjectId | null = null) {
  const base = LAYOUTS.wide;
  const L = { ...base, h: Math.max(base.h, rows) };
  const ox = Math.floor((cols - base.w) / 2);
  // The scene is drawn at its own width: two-part objects (Etch's board, Dish Watch's rack, MonkeyClaw's
  // Jetson) place their second part in core coordinates, so a wider canvas would shift those parts.
  // The extra walls and floor come from an empty room drawn at full width with the same vanishing point.
  const live = (s: SceneState) => {
    s.sun = c.sun;
    s.weather = c.weather;
    s.still = false;
    return s;
  };
  const st = live(staticState(c.phase, [...ids]));
  st.commit = c.commit;
  st.active = active;
  // A picked object is shown settled into its picked state, not starting its pick-up animation.
  st.activeT0 = -1000;
  const core = new Pix(base.w, L.h);
  const coreMask = lightMask(L, base.w, c.phase, st);
  const empty = live(staticState(c.phase, []));
  const ext = new Pix(cols, L.h);
  drawScene(ext, { ...L, furniture: () => {} }, empty);
  const extMask = lightMask(L, cols, c.phase, empty);
  // Each light level's palette packed as 0xRRGGBB. `& 255` truncates the graded floats exactly as storing
  // them into the card's Uint8Array would.
  const pal: number[][] = [];
  for (let lv = 0; lv < LEVELS; lv++) pal.push(paletteRGB(c.phase, lv, c.sun).map(([r, g, b]) => ((r & 255) << 16) | ((g & 255) << 8) | (b & 255)));
  return {
    cols,
    rows: L.h,
    ox,
    /** Redraws the room at time `t` of the loop. */
    at(t: number) {
      pose(st, t);
      drawScene(core, L, st);
    },
    /** Art pixel (x, y) as 0xRRGGBB. */
    rgb: (x: number, y: number): number => {
      const cx = x - ox;
      if (cx >= 0 && cx < base.w) return pal[coreMask[y * base.w + cx]][core.d[y * base.w + cx]];
      return pal[extMask[y * cols + x]][ext.d[y * cols + x]];
    },
  };
}

type Room = ReturnType<typeof roomPixels>;

/**
 * The offsets i in [0, n) that land on the card (0 <= d + i < limit) and on an art pixel inside both the
 * slice and the room (a + floor(i / scale) in [max(a, 0), min(a + len, size))). Always one run [lo, hi).
 */
function run(d: number, n: number, limit: number, a: number, len: number, size: number, scale: number): [number, number] {
  const lo = Math.max(0, -d, a < 0 ? -a * scale : 0);
  const hi = Math.min(n, limit - d, Math.min(size - a, len) * scale);
  return [lo, Math.max(lo, hi)];
}

/** Where a slice of the room lands on the card: art pixels [ax, ay, aw, ah] at `scale`, placed at (dx, dy). */
interface Slice {
  ax: number;
  ay: number;
  scale: number;
  /** Card position of the slice's corner. */
  dx: number;
  dy: number;
  /** The card pixels it covers, relative to (dx, dy): columns [x0, x1) and rows [y0, y1). */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function slice(room: Room, ax: number, ay: number, aw: number, ah: number, scale: number, dx: number, dy: number, dw: number, dh: number): Slice {
  const [x0, x1] = run(dx, dw, CARD.w, ax, aw, room.cols, scale);
  const [y0, y1] = run(dy, dh, CARD.h, ay, ah, room.rows, scale);
  return { ax, ay, scale, dx, dy, x0, x1, y0, y1 };
}

/** Copies the slice into the card's RGB buffer: each art row is enlarged once, then copied down `scale` rows. */
function paint(card: Uint8Array, room: Room, s: Slice) {
  if (s.x0 >= s.x1) return;
  const line = new Uint8Array((s.x1 - s.x0) * 3);
  let drawn = -1;
  for (let y = s.y0; y < s.y1; y++) {
    const sy = s.ay + Math.floor(y / s.scale);
    if (sy !== drawn) {
      let sx = -1;
      let c = 0;
      for (let x = s.x0, i = 0; x < s.x1; x++, i += 3) {
        const nx = s.ax + Math.floor(x / s.scale);
        if (nx !== sx) (sx = nx), (c = room.rgb(sx, sy));
        line[i] = c >> 16;
        line[i + 1] = (c >> 8) & 255;
        line[i + 2] = c & 255;
      }
      drawn = sy;
    }
    card.set(line, ((s.dy + y) * CARD.w + s.dx + s.x0) * 3);
  }
}

function blank(paper: string): Uint8Array {
  const rgb = rgbOf(paper);
  const card = new Uint8Array(CARD.w * CARD.h * 3);
  for (let i = 0; i < card.length; i += 3) card.set(rgb, i);
  return card;
}

/** The text layer, rasterized once per card and laid over every frame. */
async function overlay(svg: string): Promise<Uint8Array> {
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.w}" height="${CARD.h}">${svg}</svg>`;
  return new Uint8Array(await sharp(Buffer.from(doc)).ensureAlpha().raw().toBuffer());
}

/** Lays text-layer pixel `p` (an index into the card's pixels) over the card. */
function lay(card: Uint8Array, over: Uint8Array, p: number) {
  const q = p * 4;
  const a = over[q + 3];
  if (a === 0) return;
  const i = p * 3;
  if (a === 255) {
    card[i] = over[q];
    card[i + 1] = over[q + 1];
    card[i + 2] = over[q + 2];
    return;
  }
  const f = a / 255;
  card[i] += (over[q] - card[i]) * f;
  card[i + 1] += (over[q + 1] - card[i + 1]) * f;
  card[i + 2] += (over[q + 2] - card[i + 2]) * f;
}

/** A card as a run of frames: `frame(i)` is the full 1200×630 RGB picture at frame i of the loop. */
export interface Shot {
  frames: number;
  frame(i: number): Uint8Array;
}

/**
 * Every frame is paper, then the room's slice, then the text layer. Only the slice moves, so paper with the
 * text laid over it is built once, and the text is laid again only where it overlaps the slice.
 */
function shot(paper: string, room: Room, over: Uint8Array, s: Slice): Shot {
  const still = blank(paper);
  for (let p = 0; p < CARD.w * CARD.h; p++) lay(still, over, p);
  const overlap: number[] = [];
  for (let y = s.y0; y < s.y1; y++)
    for (let x = s.x0; x < s.x1; x++) {
      const p = (s.dy + y) * CARD.w + s.dx + x;
      if (over[p * 4 + 3] !== 0) overlap.push(p);
    }
  return {
    frames: FRAMES,
    frame(i) {
      room.at((i * LOOP_MS) / FRAMES);
      // A fresh buffer per frame: the MP4 encoder may still be holding the last one.
      const card = still.slice();
      paint(card, room, s);
      for (const p of overlap) lay(card, over, p);
      return card;
    },
  };
}

/* ------------------------------------------------------------------ cards */

export interface HomeCard {
  name: string;
  line: string;
  ids: readonly ObjectId[];
  now: Conditions;
}

/**
 * The room under a paper band with the name. 5× art pixels, so on a phone timeline (where the card shows
 * at about a quarter of this width) Ezzy and the Mac read as Ezzy and the Mac: the room's outer edges and
 * most of the floor fall outside the frame.
 */
export async function homeCard({ name, line: sub, ids, now }: HomeCard): Promise<Shot> {
  const theme = themeOf(now);
  const scale = 5;
  const band = 120;
  const base = LAYOUTS.wide;
  const cols = CARD.w / scale;
  const rows = Math.ceil((CARD.h - band) / scale);
  const room = roomPixels(base.w, base.h, ids, now);
  // Centered on the room's width; a few rows of ceiling go so the chair's wheels stay in.
  const ax = Math.round((base.w - cols) / 2);
  const ay = 4;
  const pad = 64;
  // Sized for a phone timeline, where the card shows at about a quarter of this width.
  const nameT: Type = { weight: 600, size: 72, track: -0.02 };
  const subT = fit({ weight: 500, size: 40, track: -0.01 }, sub, CARD.w - pad * 3 - width(nameT, name), 28);
  // Name and line share one baseline across the band, a little low to sit visually centered.
  const y = 86;
  const over = await overlay(line(nameT, name, pad, y, theme.ink) + line(subT, sub, CARD.w - pad, y, theme.muted, 'end'));
  return shot(theme.paper, room, over, slice(room, ax, ay, cols, rows, scale, 0, band, CARD.w, CARD.h - band));
}

export interface ProjectCard {
  id: ObjectId;
  name: string;
  byline: string;
  /** Optional approved line under the name (a project's `status`). */
  note?: string;
  ids: readonly ObjectId[];
  now: Conditions;
}

/** Text on paper at the left; on the right, a framed slice of the room around the project's object, large. */
export async function projectCard({ id, name, byline, note, ids, now }: ProjectCard): Promise<Shot> {
  const theme = themeOf(now);
  // The picture: an inset rounded panel, so the slice's cut edges read as a frame, not an accident.
  const inset = 28;
  const panel = { x: 540, y: inset, w: CARD.w - 540 - inset, h: CARD.h - inset * 2, r: 22 };
  const spot = LAYOUTS.wide.spots[id];
  if (!spot) throw new Error(`[og] no room spot for "${id}"`);
  const [bx, by, bw, bh] = spot.box;
  const scale = Math.max(6, Math.min(16, Math.floor(Math.min((panel.w * 0.6) / bw, (panel.h * 0.6) / bh))));
  const aw = Math.ceil(panel.w / scale);
  const ah = Math.ceil(panel.h / scale);
  // Enough canvas on every side that the slice never runs out of room.
  const room = roomPixels(LAYOUTS.wide.w + aw * 2, LAYOUTS.wide.h + ah, ids, now, id);
  const ax = Math.round(room.ox + bx + bw / 2 - aw / 2);
  const ay = Math.max(0, Math.min(room.rows - ah, Math.round(by + bh / 2 - ah / 2)));
  const { x, y: py, w, h, r } = panel;
  const hole = `M${x + r} ${py}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${py + r}V${py + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${py + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${py + h - r}V${py + r}A${r} ${r} 0 0 1 ${x + r} ${py}Z`;
  let svg = `<path fill="${theme.paper}" fill-rule="evenodd" d="M0 0H${CARD.w}V${CARD.h}H0Z${hole}"/>`;
  svg += `<path fill="none" stroke="${theme.frame}" stroke-width="2" d="${hole}"/>`;

  const pad = 64;
  const max = panel.x - pad - 32;
  const nameT = fit({ weight: 600, size: 84, track: -0.025 }, name, max, 52);
  // Sized for a phone timeline, where the card shows at about a quarter of this width.
  const noteT: Type = { weight: 500, size: 38, track: -0.01 };
  const byT: Type = { weight: 500, size: 32, track: 0 };
  let lines = note ? wrap(noteT, note, max) : [];
  if (lines.length > 3) {
    // Never cut approved copy short: leave it off the card instead.
    console.warn(`[og] "${name}": note runs to ${lines.length} lines on the card; leaving it off.`);
    lines = [];
  }
  // One block: byline, name, note. Optically centered, clear of X's domain label at the bottom left.
  const byCap = 23, gapBy = 32, cap = Math.round(nameT.size * 0.72), first = 68, lead = 50;
  const blockH = byCap + gapBy + cap + (lines.length ? first + (lines.length - 1) * lead : 0);
  let ty = Math.round((CARD.h - blockH) / 2 - 24 + byCap);
  svg += line(byT, byline, pad, ty, theme.muted);
  ty += gapBy + cap;
  svg += line(nameT, name, pad, ty, theme.ink);
  ty += first;
  for (const l of lines) (svg += line(noteT, l, pad, ty, theme.soft)), (ty += lead);
  const over = await overlay(svg);
  return shot(theme.paper, room, over, slice(room, ax, ay, aw, ah, scale, panel.x, panel.y, panel.w, panel.h));
}
