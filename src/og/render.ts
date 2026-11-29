/**
 * Build-time link-preview cards (1200×630). The pixels come from the room itself: drawScene renders the
 * day room into an indexed buffer, which is scaled by a whole number (nearest neighbour, never smoothed).
 * Text is Hanken Grotesk, turned into SVG paths here so the rasterizer needs no installed fonts.
 * sharp lays the text over the room and writes the PNG.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import opentype, { type Font } from 'opentype.js';
import sharp from 'sharp';
import { Pix } from '../room/gfx.ts';
import { LEVELS, paletteRGB } from '../room/palette.ts';
import { drawScene, lightMask, LAYOUTS, staticState, type ObjectId } from '../room/scene.ts';

export const CARD = { w: 1200, h: 630 } as const;

const INK = '#24212B';
const MUTED = '#6B6672';
const INK_SOFT = '#3B3742';
const PAPER_HEX = '#F5F1EA';
const PAPER: [number, number, number] = [0xf5, 0xf1, 0xea];
/** Hairline around the picture: the room's own wall shade, so it reads as part of the art. */
const FRAME = '#DCC6A2';

/* ------------------------------------------------------------------ type */

const require = createRequire(import.meta.url);
const fonts = new Map<number, Font>();
function font(weight: 500 | 600): Font {
  let f = fonts.get(weight);
  if (!f) {
    const file = require.resolve(`@fontsource/hanken-grotesk/files/hanken-grotesk-latin-${weight}-normal.woff`);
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
 * The day room drawn into a canvas of `cols`×`rows` art pixels. Extra width extends the walls and floor on
 * both sides (the room centers itself); extra height extends the floor toward the viewer.
 */
function roomPixels(cols: number, rows: number, ids: readonly ObjectId[], active: ObjectId | null = null) {
  const base = LAYOUTS.wide;
  const L = { ...base, h: Math.max(base.h, rows) };
  const ox = Math.floor((cols - base.w) / 2);
  // The scene is drawn at its own width: two-part objects (Etch's board, Dish Watch's rack, MonkeyClaw's
  // Jetson) place their second part in core coordinates, so a wider canvas would shift those parts.
  // The extra walls and floor come from an empty room drawn at full width with the same vanishing point.
  const core = new Pix(base.w, L.h);
  const st = staticState('day', [...ids]);
  st.active = active;
  drawScene(core, L, st);
  const coreMask = lightMask(L, base.w, 'day', st);
  const ext = new Pix(cols, L.h);
  const empty = staticState('day', []);
  drawScene(ext, { ...L, furniture: () => {} }, empty);
  const extMask = lightMask(L, cols, 'day', empty);
  const pal: [number, number, number][][] = [];
  for (let lv = 0; lv < LEVELS; lv++) pal.push(paletteRGB('day', lv));
  return {
    cols,
    rows: L.h,
    ox,
    rgb: (x: number, y: number): [number, number, number] => {
      const cx = x - ox;
      if (cx >= 0 && cx < base.w) return pal[coreMask[y * base.w + cx]][core.d[y * base.w + cx]];
      return pal[extMask[y * cols + x]][ext.d[y * cols + x]];
    },
  };
}

type Room = ReturnType<typeof roomPixels>;

/** Copies art pixels [ax, ay, aw, ah] at `scale` into the card's RGB buffer at (dx, dy), clipped to the card. */
function paint(card: Uint8Array, room: Room, ax: number, ay: number, aw: number, ah: number, scale: number, dx: number, dy: number, dw: number, dh: number) {
  for (let y = 0; y < dh; y++) {
    const cy = dy + y;
    if (cy < 0 || cy >= CARD.h) continue;
    const sy = ay + Math.floor(y / scale);
    if (sy < 0 || sy >= room.rows || sy >= ay + ah) continue;
    for (let x = 0; x < dw; x++) {
      const cx = dx + x;
      if (cx < 0 || cx >= CARD.w) continue;
      const sx = ax + Math.floor(x / scale);
      if (sx < 0 || sx >= room.cols || sx >= ax + aw) continue;
      const [r, g, b] = room.rgb(sx, sy);
      const i = (cy * CARD.w + cx) * 3;
      card[i] = r;
      card[i + 1] = g;
      card[i + 2] = b;
    }
  }
}

function blank(): Uint8Array {
  const card = new Uint8Array(CARD.w * CARD.h * 3);
  for (let i = 0; i < card.length; i += 3) card.set(PAPER, i);
  return card;
}

async function encode(card: Uint8Array, svg: string): Promise<Uint8Array<ArrayBuffer>> {
  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.w}" height="${CARD.h}">${svg}</svg>`;
  const out = await sharp(Buffer.from(card.buffer, card.byteOffset, card.byteLength), { raw: { width: CARD.w, height: CARD.h, channels: 3 } })
    .composite([{ input: Buffer.from(overlay), top: 0, left: 0 }])
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
  return new Uint8Array(out);
}

/* ------------------------------------------------------------------ cards */

export interface HomeCard {
  name: string;
  line: string;
  ids: readonly ObjectId[];
}

/** The whole room, full bleed at 4×, under a paper band with the name. */
export async function homeCard({ name, line: sub, ids }: HomeCard): Promise<Uint8Array<ArrayBuffer>> {
  const scale = 4;
  const band = 120;
  const cols = CARD.w / scale;
  const rows = Math.ceil((CARD.h - band) / scale);
  const room = roomPixels(cols, rows, ids);
  const card = blank();
  paint(card, room, 0, 0, cols, rows, scale, 0, band, CARD.w, CARD.h - band);
  const pad = 64;
  // Sized for a phone timeline, where the card shows at about a quarter of this width.
  const nameT: Type = { weight: 600, size: 72, track: -0.02 };
  const subT = fit({ weight: 500, size: 40, track: -0.01 }, sub, CARD.w - pad * 3 - width(nameT, name), 28);
  // Name and line share one baseline across the band, a little low to sit visually centered.
  const base = 86;
  const svg = line(nameT, name, pad, base, INK) + line(subT, sub, CARD.w - pad, base, MUTED, 'end');
  return encode(card, svg);
}

export interface ProjectCard {
  id: ObjectId;
  name: string;
  byline: string;
  /** Optional approved line under the name (a project's `status`). */
  note?: string;
  ids: readonly ObjectId[];
}

/** Text on paper at the left; on the right, a framed slice of the room around the project's object, large. */
export async function projectCard({ id, name, byline, note, ids }: ProjectCard): Promise<Uint8Array<ArrayBuffer>> {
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
  const room = roomPixels(LAYOUTS.wide.w + aw * 2, LAYOUTS.wide.h + ah, ids, id);
  const ax = Math.round(room.ox + bx + bw / 2 - aw / 2);
  const ay = Math.max(0, Math.min(room.rows - ah, Math.round(by + bh / 2 - ah / 2)));
  const card = blank();
  paint(card, room, ax, ay, aw, ah, scale, panel.x, panel.y, panel.w, panel.h);
  const { x, y: py, w, h, r } = panel;
  const hole = `M${x + r} ${py}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${py + r}V${py + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${py + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${py + h - r}V${py + r}A${r} ${r} 0 0 1 ${x + r} ${py}Z`;
  let svg = `<path fill="${PAPER_HEX}" fill-rule="evenodd" d="M0 0H${CARD.w}V${CARD.h}H0Z${hole}"/>`;
  svg += `<path fill="none" stroke="${FRAME}" stroke-width="2" d="${hole}"/>`;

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
  svg += line(byT, byline, pad, ty, MUTED);
  ty += gapBy + cap;
  svg += line(nameT, name, pad, ty, INK);
  ty += first;
  for (const l of lines) (svg += line(noteT, l, pad, ty, INK_SOFT)), (ty += lead);
  return encode(card, svg);
}
