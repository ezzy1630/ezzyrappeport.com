/**
 * The header of every project page: a slice of the room around the project's object, in the day palette
 * (or the night one, for the night desk), drawn large at a whole-number scale. The room's zoom (zoom.ts) lands on exactly this slice, so the
 * last frame of the zoom is the page header and the hand-off has nothing to jump.
 *
 * Everything about the header's geometry lives here. The project page renders the slice at build time
 * and passes these numbers to its CSS as custom properties; the zoom renders the same slice in the
 * browser with the same function and lands it with `landing()`. The only page measurements this file
 * assumes are the top bar and the page grid, listed in PAGE (keep in step with [slug].astro and
 * tokens.css).
 */
import { Pix } from './gfx.ts';
import { KEYS, paletteRGB, pngLevel, type Phase } from './palette.ts';
import { drawScene, lightMask, LAYOUTS, staticState, type ObjectId, type Rect } from './scene.ts';

/** Phones get the tall room (Room.astro: `max-width: 639px`), and the header follows the same split. */
export type HeaderMode = 'tall' | 'wide';
export const TALL_MAX_PX = 639;
export const modeFor = (vw: number): HeaderMode => (vw <= TALL_MAX_PX ? 'tall' : 'wide');

/** The page around the header, in CSS px and rem. */
export const PAGE = {
  /** .topbar padding-top (rem) + the 44px home link + the gap above the band (rem). */
  topRem: 0.75,
  linkPx: 44,
  gapRem: 0.5,
  /** The page grid's wide column (tokens.css --wide) and gutters (--gutter, wider from 48rem). */
  wideRem: 64,
  gutterRem: 1.25,
  gutterWideRem: 2,
  gutterWideFromRem: 48,
} as const;

/** Band height to aim for (CSS px; the real height is a whole number of art rows) and the widest band. */
const BAND = { tall: { h: 216, maxW: 640 }, wide: { h: 288, maxW: 1024 } } as const;

/**
 * How each object is framed: scale `k`, and how far (art px) to move the camera from the object's center
 * so its surface reads and neighbors stay at the edges.
 */
interface Frame { k: number; dx?: number; dy?: number }
const FRAMES: Record<ObjectId, Record<HeaderMode, Frame>> = {
  downright: { tall: { k: 7, dy: -4 }, wide: { k: 9, dy: 1 } },
  caveira: { tall: { k: 7, dy: 1 }, wide: { k: 9, dx: 10, dy: 1 } },
  monkeyclaw: { tall: { k: 5, dy: 2 }, wide: { k: 7, dx: 20, dy: 2 } },
  kutta: { tall: { k: 5, dx: 8, dy: -2 }, wide: { k: 7, dx: -8, dy: 2 } },
  dishwatch: { tall: { k: 4, dx: -6 }, wide: { k: 6, dx: -6, dy: 2 } },
  izu: { tall: { k: 7, dx: -4, dy: -2 }, wide: { k: 11, dx: 12 } },
  etch: { tall: { k: 5 }, wide: { k: 7, dx: -16, dy: 1 } },
  argyph: { tall: { k: 5 }, wide: { k: 6 } },
  flowe: { tall: { k: 7 }, wide: { k: 9 } },
  coops: { tall: { k: 7 }, wide: { k: 9 } },
  mathpilot: { tall: { k: 7 }, wide: { k: 9 } },
};

/** Room drawn around the core composition, so a slice never runs out of wall or floor. */
const MARGIN_X = 160;
const MARGIN_Y = 80;

export interface Slice {
  mode: HeaderMode;
  /** CSS px per art px. */
  k: number;
  /** The slice image, art px: wide enough for the widest band, exactly as tall as the band. */
  cols: number;
  rows: number;
  /** Core-composition coords of the image's top-left pixel. */
  x0: number;
  y0: number;
  /** The image column the band is centered on. */
  cx: number;
  /** The object's tight box inside the image, art px. */
  obj: Rect;
  /** One palette index per pixel (light level × KEYS + key), and the palette. */
  px: Uint8Array;
  /** The object alone, obj-sized; index 0 is transparent. */
  cut: Uint8Array;
  palette: [number, number, number][];
}

/** The header's phases: the page is day paper or the night desk, and its header follows. */
export type HeaderPhase = Extract<Phase, 'day' | 'night'>;

/** One phase's palette at every light level, indexed like `px`. */
function phasePalette(phase: HeaderPhase): [number, number, number][] {
  const pal: [number, number, number][] = [];
  for (let lv = 0; lv < 5; lv++) pal.push(...paletteRGB(phase, lv));
  return pal;
}

/**
 * The header slice for `id` in `mode`. The room is drawn with this one project in it: furniture, Ezzy and
 * the iMac stay, the other projects' objects don't, so nothing competes with the subject (in the zoom
 * they recede with the rest of the room). Pure: the build and the browser get the same pixels.
 */
export function headerSlice(id: ObjectId, mode: HeaderMode, phase: HeaderPhase = 'day'): Slice {
  const L = LAYOUTS[mode];
  if (!L.spots[id]) throw new Error(`[header] "${id}" has no spot in the ${mode} room`);
  const W = L.w + MARGIN_X * 2, H = L.h + MARGIN_Y;
  // The object is drawn switched on (the mug steams, the lamp lights), but the rest of the room stays
  // calm: an active project also takes over the iMac's screen, which would compete with the subject.
  const st = staticState(phase, [id]);
  st.active = id;
  const lit = new Pix(W, H);
  drawScene(lit, L, st);
  const empty = staticState(phase, []);
  empty.active = id;
  const bare = new Pix(W, H);
  drawScene(bare, L, empty);
  const calm = staticState(phase, [id]);
  calm.away = true;
  const full = new Pix(W, H);
  drawScene(full, L, calm);
  // The object's own pixels (the lit room with it, minus the lit room without it) go over the calm room.
  for (let i = 0; i < full.d.length; i++) if (lit.d[i] !== bare.d[i]) full.d[i] = lit.d[i];
  let bx0 = W, by0 = H, bx1 = -1, by1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (lit.d[y * W + x] !== bare.d[y * W + x]) {
        if (x < bx0) bx0 = x;
        if (x > bx1) bx1 = x;
        if (y < by0) by0 = y;
        if (y > by1) by1 = y;
      }
  const mask = lightMask(L, W, phase, st, H);
  const n = KEYS.length;

  const f = FRAMES[id][mode];
  const k = f.k;
  const rows = Math.round(BAND[mode].h / k);
  const cols = Math.ceil(BAND[mode].maxW / k / 2) * 2 + 2;
  const ox = Math.floor((W - L.w) / 2);
  const centerX = Math.round((bx0 + bx1 + 1) / 2 + (f.dx ?? 0));
  const centerY = Math.round((by0 + by1 + 1) / 2 + (f.dy ?? 0));
  const ix = centerX - cols / 2;
  const iy = Math.max(0, Math.min(H - rows, centerY - Math.round(rows / 2)));

  const px = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = (iy + y) * W + ix + x;
      px[y * cols + x] = pngLevel(mask[i]) * n + full.d[i];
    }
  const ow = bx1 - bx0 + 1, oh = by1 - by0 + 1;
  const cut = new Uint8Array(ow * oh);
  for (let y = 0; y < oh; y++)
    for (let x = 0; x < ow; x++) {
      const i = (by0 + y) * W + bx0 + x;
      if (lit.d[i] !== bare.d[i]) cut[y * ow + x] = pngLevel(mask[i]) * n + lit.d[i];
    }
  return {
    mode, k, cols, rows, x0: ix - ox, y0: iy, cx: cols / 2,
    obj: [bx0 - ix, by0 - iy, ow, oh], px, cut, palette: phasePalette(phase),
  };
}

/** The band's rect on the page at scroll 0, CSS px, for a viewport `vw` wide (clientWidth). */
export function bandRect(vw: number, rem: number, s: Pick<Slice, 'mode' | 'rows' | 'k'>) {
  const y = PAGE.topRem * rem + PAGE.linkPx + PAGE.gapRem * rem;
  const h = s.rows * s.k;
  if (s.mode === 'tall') return { x: 0, y, w: vw, h };
  const gutter = (vw >= PAGE.gutterWideFromRem * rem ? PAGE.gutterWideRem : PAGE.gutterRem) * rem;
  const w = Math.min(PAGE.wideRem * rem, vw - gutter * 2);
  return { x: (vw - w) / 2, y, w, h };
}

/** Where the slice lands: the band, the image's top-left in it, and the object's rect, CSS px. */
export function landing(vw: number, rem: number, s: Slice) {
  const band = bandRect(vw, rem, s);
  // The image is centered on column `cx`: left = 50% − cx·k, as in [slug].astro.
  const ix = band.x + band.w / 2 - s.cx * s.k;
  const iy = band.y;
  const [ox, oy, ow, oh] = s.obj;
  return { band, ix, iy, obj: { x: ix + ox * s.k, y: iy + oy * s.k, w: ow * s.k, h: oh * s.k } };
}
