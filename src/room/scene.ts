/**
 * The room as a pure function of state: drawScene(pix, layout, state) writes palette indices.
 * The same code renders the build-time poster (no JS) and every animated frame in the browser.
 */
import { Pix, type Sprite } from './gfx.ts';
import { C, LIGHT, glowStrength, type Phase } from './palette.ts';
import { text, wrap } from './font.ts';
import { PHASE_SUN, type Sun, type Weather } from './sky.ts';
import { drawBoard, STICKY_AT } from './board.ts';
import { SECTION, type TunnelView } from './tunnel.ts';
import * as E from './sprites/ezzy.ts';
import * as O from './sprites/objects.ts';
import * as F from './sprites/furniture.ts';

export type ObjectId =
  | 'downright' | 'caveira' | 'monkeyclaw' | 'kutta' | 'etch' | 'dishwatch' | 'argyph'
  | 'flowe' | 'coops' | 'mathpilot' | 'izu';
export type Rect = readonly [number, number, number, number];
type Pt = readonly [number, number];

export interface Spot {
  /** Where the object is drawn (sprite top-left, core coordinates). */
  at: Pt;
  /** Second anchor for two-part objects (Dish Watch's rack, Etch's board). */
  at2?: Pt;
  /** Tight bounds: the future camera zoom target and the pop-in anchor. */
  box: Rect;
  /** Pointer and focus area; generous on purpose. */
  hit: Rect;
  /** Where the paper tag's string is pinned. */
  tag: Pt;
  /** Tag string length in art pixels (tags hang at different heights so they don't collide). */
  drop?: number;
  /** This object doubles as the room's lamp after dark. */
  lamp?: boolean;
  /** Catches a little light after dark, so it never sinks into the shadows. */
  glow?: boolean;
}

export interface Layout {
  name: 'wide' | 'tall';
  /** Core composition size. The canvas may be wider; extra columns extend the walls and floor. */
  w: number;
  h: number;
  floor: number;
  deskY: number;
  desk: readonly [number, number];
  ezzy: Pt;
  imac: Pt;
  keyboard: Pt;
  lamp: Pt;
  /** The wall light switch: flips the whole site between day paper and the night desk. */
  lightSwitch: Pt;
  window: Rect;
  /** The corkboard (the guestbook): its top-left corner. */
  board: Pt;
  spots: Partial<Record<ObjectId, Spot>>;
  furniture(p: Pix, ox: number, st: SceneState): void;
  /** Where the room pins the selection card (top edge, core y). */
  cardY: number;
}

type EzzyPose = 'type' | 'glance' | 'wave' | 'sip';

export interface SceneState {
  t: number;
  phase: Phase;
  /** The real sun (or a stand-in for the phase): moves the sun across the window and the sunbeam across the floor. */
  sun: Sun;
  weather: Weather | null;
  /** Objects on the desk right now, with their appear/disappear animation start time. */
  objects: Map<ObjectId, { in: boolean; t0: number }>;
  /** The object being hovered, focused or selected. */
  active: ObjectId | null;
  /** When `active` last changed, for one-shot reactions. */
  activeT0: number;
  ezzy: EzzyPose;
  /** Where his eyes go: toward a hovered object, or out the window at sunset. Unset is straight ahead. */
  gaze?: 'left' | 'right';
  /** Mid-yawn (late at night). */
  yawn?: boolean;
  /** Leaning in toward the screen (while a commit types out). */
  lean?: boolean;
  /** Which head he wears (they differ in the hair); the room lab switches it with ?ezzy=a|b|c|d. */
  look: E.Look;
  /** What he wears; the room lab switches it with ?outfit=hoodie|polo&color=forest|cobalt|cream. */
  outfit: E.OutfitName;
  color: E.ColorName;
  /** Typing frame toggles while true. */
  typing: boolean;
  /** The public commit on the idle screen (typed out); `latest` when it's the newest one. `age` is
   *  "2h ago" or "Nov 27"; `fresh` means pushed in the last 24 hours (a green light on the screen). */
  commit: { repo: string; message: string; latest: boolean; age: string; fresh: boolean } | null;
  typed: number;
  stars: boolean;
  still: boolean;
  /** Ezzy has gone home (the 404): an empty chair, the lamp left on, the screen idling. */
  away?: boolean;
  /** When a gull set off across the window (the hidden one: click the glass). */
  gull?: number;
  /** A tapped object hops: which one and when. */
  hop?: { id: ObjectId; t0: number };
  /** When the Mac's screen last switched commits: it blanks for a beat, then types the new one. */
  screenBlink?: number;
  /** The wind tunnel, running (the browser only; pictures draw calm lines instead). */
  tunnel?: TunnelView;
  /** The newest approved guestbook notes, once the guestbook is known to be open; `boardOn` while it's pointed at. */
  notes?: readonly Uint8Array[];
  boardOn?: boolean;
  /** Nodded off at the desk (the small hours, with nothing going on). */
  doze?: boolean;
  /** Something of his just landed on GitHub: he cheers and the Mac says so. */
  cheer?: { t0: number; word: string };
  /** The lamp is out for a beat: the flicker as it comes on from the wall switch. */
  lampOff?: boolean;
}

/** The lamp is on after sunset, at night, and before sunrise until the sun is properly up. */
export function lampLit(phase: Phase, sun: Sun): boolean {
  return phase === 'night' || phase === 'dusk' || (phase === 'morning' && sun.el < 2);
}

/** The lamp is actually burning right now (lit for the hour, and not mid-flicker). */
export function lampOn(st: SceneState): boolean {
  return lampLit(st.phase, st.sun) && !st.lampOff;
}

/** A low sun in the window behind the desk: on a clear evening it puts a warm edge on him. */
function sunsetRim(st: SceneState): boolean {
  return st.sun.az > 180 && st.sun.el > -1 && st.sun.el < 8 && (!st.weather || st.weather === 'clear');
}

/** How long he cheers, ms. */
export const CHEER_MS = 3200;
const cheering = (st: SceneState) => !!st.cheer && !st.still && st.t - st.cheer.t0 < CHEER_MS;

/** The wall switch's size, art px. */
export const SWITCH = { w: 5, h: 8 } as const;

/** How long a tapped object's hop lasts, ms. */
export const HOP_MS = 330;
/** Up three pixels and back, then a one-pixel rebound: a small spring. */
function hopOffset(st: SceneState, id: ObjectId): number {
  if (!st.hop || st.hop.id !== id || st.still) return 0;
  const e = st.t - st.hop.t0;
  if (e < 0 || e >= HOP_MS) return 0;
  if (e < 210) return -Math.round(3 * Math.sin((e / 210) * Math.PI));
  return -Math.round(Math.sin(((e - 210) / (HOP_MS - 210)) * Math.PI));
}

/** The Mac's screen in core coordinates (the tap target that cycles commits). */
export function screenRect(L: Layout): Rect {
  return [L.imac[0] + F.SCREEN.x, L.imac[1] + F.SCREEN.y, F.SCREEN.w, F.SCREEN.h];
}

/** The wall switch: a paper plate with its toggle up when the lamp is on (the night desk). */
function lightSwitch(p: Pix, x: number, y: number, on: boolean) {
  outlineRect(p, x, y, SWITCH.w, SWITCH.h, C.p);
  p.px(x + 1, y + SWITCH.h - 2, C.P);
  p.px(x + 3, y + SWITCH.h - 2, C.P);
  const ty = on ? y + 2 : y + 4;
  p.rect(x + 2, ty, 1, 2, C.K);
  p.px(x + 2, on ? ty - 1 : ty + 2, C.k);
  // A locator light under the toggle while the lamp is on, so the switch can be found in the dark.
  if (on) p.px(x + 2, y + SWITCH.h - 2, C.L);
}

/** How long the gull takes to cross the window, in ms. */
export const GULL_MS = 2600;

export function staticState(phase: Phase = 'day', ids: ObjectId[] = []): SceneState {
  return {
    t: 0, phase, sun: PHASE_SUN[phase], weather: null, active: null, activeT0: 0, ezzy: 'type', look: E.DEFAULT_LOOK, outfit: E.DEFAULT_OUTFIT, color: E.DEFAULT_COLOR, typing: false,
    commit: null, typed: 0, stars: false, still: true,
    objects: new Map(ids.map((id) => [id, { in: true, t0: -1e9 }])),
  };
}

const k = C.k;

/* ------------------------------------------------------------------ helpers */

function outlineRect(p: Pix, x: number, y: number, w: number, h: number, fill: number, edge = k) {
  p.rect(x, y, w, h, edge);
  p.rect(x + 1, y + 1, w - 2, h - 2, fill);
}

function shelf(p: Pix, x: number, y: number, w: number) {
  p.hline(x, y - 1, w, k);
  p.hline(x, y, w, C.q);
  p.hline(x, y + 1, w, C.o);
  p.hline(x, y + 2, w, k);
  p.vline(x, y - 1, 4, k);
  p.vline(x + w - 1, y - 1, 4, k);
  for (const bx of [x + 3, x + w - 6]) {
    p.rect(bx, y + 3, 3, 1, k);
    p.rect(bx + 1, y + 4, 2, 2, k);
    p.px(bx + 1, y + 3, C.K);
  }
}

/**
 * Wall, baseboard and plank floor across the whole canvas. Planks run toward the viewer; `depth` is the
 * composition's floor depth, so a taller canvas (the zoom's margin) just carries the same floor on.
 */
function room(p: Pix, floor: number, vx: number, depth = p.h - floor) {
  p.rect(0, 0, p.w, floor, C.W);
  p.hline(0, 0, p.w, C.V);
  p.hline(0, floor - 4, p.w, C.V);
  p.rect(0, floor - 3, p.w, 2, C.p);
  p.hline(0, floor - 1, p.w, C.P);
  p.rect(0, floor, p.w, p.h - floor, C.o);
  p.hline(0, floor, p.w, C.O);
  const n = Math.ceil(p.w / 9);
  for (let y = floor + 1; y < p.h; y++) {
    const d = (y - floor) / depth;
    const spread = 9 + d * 7;
    // Seams fan out from a point above the back wall, so the floor recedes.
    for (let i = -n; i <= n; i++) {
      // As far over as the next row down starts, so the ones that lean a long way stay unbroken.
      const x = Math.round(vx + i * spread), x2 = Math.round(vx + i * (spread + 7 / depth));
      p.hline(Math.min(x, x2 + 1), y, Math.max(1, Math.abs(x2 - x)), C.O);
    }
    // Staggered plank ends.
    const row = Math.floor((y - floor) / 9);
    if ((y - floor) % 9 === 0) {
      for (let i = -n; i <= n; i++) {
        if ((i + row) % 3 !== 0) continue;
        const x = Math.round(vx + i * spread);
        const len = Math.round(spread);
        for (let j = 1; j < len; j++) if (x + j >= 0 && x + j < p.w) p.px(x + j, y, C.O);
      }
    }
  }
}

export function desk(p: Pix, x0: number, x1: number, y: number, floor: number) {
  const w = x1 - x0;
  p.hline(x0, y - 1, w, k);
  p.hline(x0, y, w, C.q);
  p.rect(x0, y + 1, w, 2, C.o);
  p.hline(x0, y + 3, w, C.O);
  p.hline(x0, y + 4, w, k);
  p.vline(x0, y - 1, 5, k);
  p.vline(x1 - 1, y - 1, 5, k);
  const legBottom = floor + 7;
  for (const lx of [x0 + 2, x1 - 6]) {
    p.rect(lx, y + 5, 4, legBottom - y - 5, k);
    p.rect(lx + 1, y + 5, 2, legBottom - y - 6, C.O);
    p.vline(lx + 2, y + 5, legBottom - y - 6, C.o);
  }
}

function door(p: Pix, x: number, y: number, floor: number) {
  const w = 34, h = floor - y;
  p.rect(x - 3, y - 3, w + 6, h + 3, k);
  p.rect(x - 2, y - 2, w + 4, h + 2, C.p);
  p.vline(x + w + 1, y - 2, h + 2, C.P);
  p.rect(x, y, w, h, k);
  p.rect(x + 1, y + 1, w - 2, h - 1, C.o);
  p.hline(x + 1, y + 1, w - 2, C.q);
  p.vline(x + w - 2, y + 2, h - 2, C.O);
  for (const [py, ph] of [[6, 26], [38, 30]]) {
    p.rect(x + 6, y + py, w - 12, ph, C.O);
    p.rect(x + 7, y + py + 1, w - 13, ph - 1, C.q);
    p.rect(x + 7, y + py + 1, w - 14, ph - 2, C.o);
  }
  p.rect(x + 3, y + 35, 4, 4, k);
  p.rect(x + 4, y + 36, 2, 2, C.y);
}
function bookcase(p: Pix, x: number, y: number, bottom: number) {
  const w = 38, h = bottom - y, rows = 4, rh = Math.floor((h - 3) / rows);
  p.rect(x, y, w, h, k);
  p.rect(x + 1, y + 1, w - 2, h - 2, C.o);
  p.hline(x + 1, y + 1, w - 2, C.q);
  p.vline(x + w - 2, y + 2, h - 3, C.O);
  for (let r = 0; r < rows; r++) {
    const top = y + 4 + r * rh, deep = rh - 4;
    p.rect(x + 3, top, w - 6, deep, k);
    p.rect(x + 4, top, w - 8, deep, C.n);
    // Books: one leans, one lies down, and there's room for more.
    let bx = x + 5;
    for (let i = 0; bx < x + w - 9 - ((r * 5) % 11); i++) {
      const q = (i * 7 + r * 5) % 6, bw = 3 + (q % 3), bh = deep - 3 - ((i * 3 + r) % 4);
      p.rect(bx, top + deep - bh, bw, bh, k);
      p.rect(bx, top + deep - bh, bw - 1, bh, [C.r, C.G, C.B, C.P, C.y, C.D][q]);
      p.hline(bx, top + deep - bh + 3, bw - 1, [C.y, C.g, C.b, C.o, C.Y, C.B][q]);
      bx += bw;
    }
  }
}

export function rug(p: Pix, cx: number, y0: number, y1: number, halfTop: number) {
  for (let y = y0; y < y1; y++) {
    const half = halfTop + Math.round((y - y0) * 0.45);
    for (let x = cx - half; x <= cx + half; x++) {
      const edge = y === y0 || y === y1 - 1 || x === cx - half || x === cx + half;
      const stripe = y === y0 + 2 || y === y1 - 3;
      p.px(x, y, edge ? C.G : stripe ? C.p : C.g);
    }
    if (y % 2 === 0) (p.px(cx - half - 1, y, C.p), p.px(cx + half + 1, y, C.p));
  }
}

/* ------------------------------------------------------------------ window */

export function drawWindow(p: Pix, x: number, y: number, w: number, h: number, st: SceneState) {
  outlineRect(p, x, y, w, h, C.p);
  p.vline(x + w - 2, y + 1, h - 2, C.P);
  p.hline(x + 1, y + h - 2, w - 2, C.P);
  const gx = x + 3, gy = y + 3, gw = w - 6, gh = h - 6;
  p.rect(gx - 1, gy - 1, gw + 2, gh + 2, k);
  drawView(p, gx, gy, gw, gh, st);
  // Mullion and transom.
  const mx = gx + (gw >> 1);
  p.rect(mx - 1, gy, 3, gh, k);
  p.vline(mx, gy, gh, C.p);
  // Sill.
  p.rect(x - 3, y + h, w + 6, 4, k);
  p.hline(x - 2, y + h, w + 4, C.p);
  p.rect(x - 2, y + h + 1, w + 4, 2, C.P);
}

const GULL_FLAP = ['x...x', '.x.x.', '..x..'];
const GULL_GLIDE = ['.x.x.', 'x.x.x'];
function drawGull(p: Pix, gx: number, gy: number, gw: number, hz: number, e: number, night: boolean) {
  if (e < 0 || e >= GULL_MS) return;
  const f = e / GULL_MS;
  const x = Math.round(gx + gw + 2 - f * (gw + 9));
  const y = Math.round(gy + 6 + f * 4 + Math.sin(e / 380) * 1.5);
  const rows = e % 1300 < 700 && Math.floor(e / 170) % 2 === 0 ? GULL_FLAP : GULL_GLIDE;
  const c = night ? C.P : C.K;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const px = x + i, py = y + j;
      if (row[i] === 'x' && px >= gx && px < gx + gw && py >= gy && py < hz - 1) p.px(px, py, c);
    }
  });
}

function drawView(p: Pix, gx: number, gy: number, gw: number, gh: number, st: SceneState) {
  const { phase, weather, t, sun } = st;
  const hz = gy + Math.round(gh * 0.56);
  const night = phase === 'night';
  const am = sun.az < 180;
  // The sky's stage, from the real sun: night, blue hour, golden hour, soft light, day.
  const el = sun.el;
  const golden = el >= -3 && el < 4;
  const grey = weather === 'rain' || weather === 'fog';
  // Sky in hard bands; no dithering.
  const bands: number[] = el < -8
    ? [C.D, C.D, C.D, C.B]
    : el < -3
      ? grey ? [C.D, C.K, C.K, C.V] : [C.D, C.D, C.K, C.r]
      : golden
        ? grey ? [C.K, C.K, C.V, C.V] : am ? [C.b, C.b, C.z, C.y] : [C.B, C.q, C.y, C.r]
        : el < 12
          ? grey ? [C.m, C.m, C.P, C.P] : am ? [C.b, C.b, C.p, C.y] : [C.b, C.b, C.p, C.q]
          : grey ? [C.m, C.m, C.P, C.P] : [C.b, C.b, C.b, C.p];
  const sh = hz - gy;
  for (let yy = gy; yy < hz; yy++) {
    const f = (yy - gy) / sh;
    const c = bands[f < 0.45 ? 0 : f < 0.7 ? 1 : f < 0.88 ? 2 : 3];
    p.hline(gx, yy, gw, c);
  }
  // Sun, moon, stars. The window looks south over the bay, so the sun rises on the left, arcs across
  // and sets on the right, wherever it really is; the cliff and the wharf hide it when it's behind them.
  const sunX = gx + Math.round(gw / 2 + ((sun.az - 180) / 90) * (gw / 2 + 4));
  const sunY = Math.max(gy + 1, Math.round(hz - 1 - (el * (sh - 4)) / 36));
  const sunUp = !grey && el > -1.5 && sunX > gx - 4 && sunX < gx + gw + 4;
  if (!grey) {
    if (el < -6) {
      const stars: Pt[] = [[3, 2], [9, 5], [15, 1], [22, 4], [28, 2], [35, 6], [41, 3], [47, 1], [53, 5], [58, 2], [12, 9], [31, 9], [44, 8], [63, 7]];
      // Stars come out one by one as the sky darkens.
      const shown = Math.round(stars.length * Math.min(1, (-6 - el) / 8));
      stars.slice(0, shown).forEach(([sx, sy], i) => {
        if (sx < gw && gy + sy < hz - 2 && (st.still || (Math.floor(t / 900) + i * 5) % 11 !== 0)) p.px(gx + sx, gy + sy, C.L);
      });
    }
    if (night) {
      const mx = gx + gw - 12;
      p.rect(mx, gy + 2, 3, 4, C.L);
      p.px(mx + 3, gy + 2, C.L);
      p.px(mx + 3, gy + 5, C.L);
      p.vline(mx - 1, gy + 3, 2, C.L);
    }
    if (sunUp) {
      const clipSun = (xx: number, yy: number, w: number) => {
        const a = Math.max(gx, xx), b = Math.min(gx + gw, xx + w);
        if (b > a && yy >= gy && yy < hz) p.hline(a, yy, b - a, C.L);
      };
      if (el < 8) {
        // Low and big: a wide disc the horizon cuts.
        clipSun(sunX - 2, sunY - 3, 4);
        for (let j = -2; j <= 1; j++) clipSun(sunX - 3, sunY + j, 6);
        clipSun(sunX - 2, sunY + 2, 4);
      } else {
        clipSun(sunX - 1, sunY - 2, 2);
        clipSun(sunX - 2, sunY - 1, 4);
        clipSun(sunX - 2, sunY, 4);
        clipSun(sunX - 1, sunY + 1, 2);
      }
    }
  }
  // Clouds drift slowly.
  if (weather === 'cloudy' || (!weather && !night)) {
    const n = weather === 'cloudy' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const span = gw + 24;
      const cx = gx - 12 + ((Math.floor((st.still ? 0 : t) / 220) + i * 29 + 10) % span);
      const cy = gy + 3 + i * 4;
      const col = el < -3 ? C.K : golden ? (am ? C.z : C.y) : C.p;
      for (let j = 0; j < 9; j++) if (cx + j >= gx && cx + j < gx + gw) p.px(cx + j, cy + 1, col);
      for (let j = 2; j < 7; j++) if (cx + j >= gx && cx + j < gx + gw) p.px(cx + j, cy, col);
    }
  }
  // A gull, if someone tapped the glass: right to left, flapping, then gliding.
  if (st.gull !== undefined && !st.still) drawGull(p, gx, gy, gw, hz, st.t - st.gull, night);
  // Sea.
  const sea = el < -3 ? C.D : C.B;
  p.rect(gx, hz, gw, gh - (hz - gy), sea);
  p.hline(gx, hz, gw, night ? C.B : grey ? C.m : C.b);
  const glints = el < -3 ? C.K : golden ? C.y : C.b;
  for (let i = 0; i < 9; i++) {
    const yy = hz + 2 + ((i * 3) % (gh - (hz - gy) - 2));
    const xx = gx + ((i * 17 + Math.floor((st.still ? 0 : t) / 1400) * (i % 2 ? 1 : -1) * 2) % gw + gw) % gw;
    p.hline(xx, yy, 3, glints);
  }
  // Moon or low-sun path on the water.
  if (!grey && (night || (sunUp && el < 10))) {
    const px0 = night ? gx + gw - 12 : sunX - 1;
    for (let yy = hz + 2; yy < gy + gh; yy += 2) {
      const xx = px0 + ((yy >> 1) % 2);
      if (xx >= gx && xx + 3 <= gx + gw) p.hline(xx, yy, 3, night ? C.L : C.y);
    }
  }
  // Cliff with a cypress and the lighthouse, on the left.
  const cl = gx;
  for (let yy = hz - 6; yy < gy + gh; yy++) {
    const reach = Math.min(gw * 0.34, 8 + (yy - (hz - 6)) * 1.6);
    p.hline(cl, yy, Math.round(reach), yy === hz - 6 ? C.g : C.G);
    p.px(cl + Math.round(reach), yy, C.O);
  }
  // Cypress.
  const tx = cl + 3, ty = hz - 13;
  p.rect(tx, ty + 2, 7, 3, C.G);
  p.rect(tx + 1, ty + 1, 5, 1, C.G);
  p.rect(tx + 4, ty, 4, 2, C.G);
  p.rect(tx + 6, ty + 3, 3, 2, C.G);
  p.vline(tx + 3, ty + 5, 3, C.n);
  // Lighthouse.
  const lx = cl + 11, ly = hz - 12;
  p.rect(lx, ly + 2, 3, 5, C.p);
  p.hline(lx, ly + 4, 3, C.r);
  p.rect(lx, ly, 3, 2, C.k);
  const lit = el < -4;
  const beam = lit && (st.still || Math.floor(t / 1500) % 2 === 0);
  p.px(lx + 1, ly + 1, lit ? C.L : C.y);
  if (beam) {
    p.hline(lx + 3, ly + 1, 3, C.L);
  }
  // The wharf on the right: a long low deck on pilings, with a few buildings.
  const wy = hz + 3;
  const wx = gx + Math.round(gw * 0.52);
  p.hline(wx, wy, gx + gw - wx, C.O);
  for (let xx = wx + 1; xx < gx + gw; xx += 4) p.vline(xx, wy + 1, 2, C.n);
  p.rect(wx + 6, wy - 2, 4, 2, C.r);
  p.rect(wx + 12, wy - 3, 6, 3, C.p);
  p.rect(wx + 20, wy - 2, 3, 2, C.q);
  if (el < -3) {
    for (const xx of [wx + 7, wx + 13, wx + 16, wx + 21]) p.px(xx, wy - 1, C.L);
  }
  // Fog: a marine layer that swallows the horizon.
  if (weather === 'fog') {
    for (let yy = hz - 5; yy < hz + 6; yy++) {
      const band = yy % 2 === 0 || Math.abs(yy - hz) < 3;
      if (band) p.hline(gx, yy, gw, night ? C.K : C.P);
    }
    const drift = Math.floor((st.still ? 0 : t) / 300) % gw;
    for (let i = 0; i < 3; i++) p.hline(gx + ((drift + i * 19) % gw), hz - 7 + i * 6, 10, night ? C.K : C.p);
  }
  // Rain: streaks on the glass.
  if (weather === 'rain') {
    const tt = st.still ? 0 : t;
    for (let i = 0; i < 14; i++) {
      const xx = gx + ((i * 11 + 3) % gw);
      const yy = gy + ((Math.floor(tt / 40) * 2 + i * 7) % gh);
      for (let j = 0; j < 3; j++) if (yy + j < gy + gh) p.px(xx - j, yy + j, night ? C.m : C.p);
    }
  }
}

/* ------------------------------------------------------------------ objects */

type Draw = (p: Pix, s: Spot, st: SceneState, on: number, since: number, x: number, y: number) => void;

/**
 * A two-part object's second anchor, moved by however much the first part was (the canvas offset `ox`
 * on wide canvases, a pop-in hop, or a scratch buffer), so both parts always stay together.
 */
const second = (s: Spot, x: number, y: number): Pt | null => (s.at2 ? [s.at2[0] + x - s.at[0], s.at2[1] + y - s.at[1]] : null);

const blink = (t: number, period: number) => Math.floor(t / period) % 2 === 0;

const DRAW: Record<ObjectId, Draw> = {
  downright(p, s, st, on, since, x, y) {
    p.blit(O.NOTEBOOK, x, y);
    if (st.stars) {
      // A gold star sticker on the cover corner, only when there's a real star count to go with it.
      const sx = x + 19, sy = y + 6;
      p.px(sx + 2, sy, k);
      p.rect(sx + 1, sy + 1, 3, 1, C.y);
      p.rect(sx, sy + 2, 5, 1, C.y);
      p.px(sx + 1, sy + 3, C.y);
      p.px(sx + 3, sy + 3, C.y);
    }
    if (on && !st.still) {
      const ph = (since % 1100) / 1100;
      if (ph < 0.18) p.blit(O.NOTEBOOK_FLIP[0], x, y - 7);
      else if (ph < 0.36) p.blit(O.NOTEBOOK_FLIP[1], x, y - 7);
    } else if (on) p.blit(O.NOTEBOOK_FLIP[0], x, y - 7);
  },
  caveira(p, s, st, on, since, x, y) {
    p.blit(O.MUG, x, y);
    if (on) {
      const tt = st.still ? 600 : since;
      for (let w = 0; w < 3; w++) {
        const base = x + 3 + w * 3;
        for (let j = 0; j < 9; j++) {
          const life = ((tt / 90 + j + w * 3) % 12) / 12;
          const yy = y - 2 - j;
          const xx = base + Math.round(Math.sin((tt / 260) + j * 0.7 + w) * 1.2);
          if (life < 0.75 && (j + w) % 2 === 0) p.px(xx, yy, C.p);
        }
      }
    }
  },
  monkeyclaw(p, s, st, on, since, x, y) {
    const [jx, jy] = second(s, x, y) ?? [x + 20, y + 12];
    p.blit(O.JETSON, jx, jy);
    if (on && !st.still) {
      // Pointed at, the monkey comes up from under its trophy and hoists it.
      const f = Math.min(1, since / 320);
      const up = since < 320 ? Math.round(O.MONKEY.h * (1 + 2.2 * (f - 1) ** 3 + 1.2 * (f - 1) ** 2)) : O.MONKEY.h - (Math.floor(since / 260) % 2);
      const sill = y + O.TROPHY.h;
      const m = blink(since, 260) ? O.MONKEY : O.MONKEY_2;
      for (let j = 0; j < Math.min(m.h, up); j++)
        for (let i = 0; i < m.w; i++) p.px(x + 1 + i, sill - up + j, m.d[j * m.w + i]);
      y -= up;
    }
    p.blit(O.TROPHY, x, y);
    // A glint sweeps the cup: on hover, and once in a while on its own.
    const period = on ? 1300 : 7000;
    const ph = st.still ? (on ? 0.45 : -1) : ((on ? since : st.t) % period) / 600;
    if (ph >= 0 && ph <= 1) {
      const d = Math.round(-4 + ph * 22);
      for (let yy = 0; yy < 14; yy++)
        for (const dx of [0, 1]) {
          const xx = d + dx - yy + 6;
          const c = p.get(x + xx, y + yy);
          if (c === C.y || c === C.Y) p.px(x + xx, y + yy, C.L);
        }
    }
    // Picked up (a tap, or the mouse arriving): a short burst of sparkles flies off the cup.
    if (on && !st.still && since < 720) {
      const k2 = since / 720;
      const r = 4 + Math.round(k2 * 10);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.4;
        const px = Math.round(x + 9 + Math.cos(a) * r * 1.2), py = Math.round(y + 7 + Math.sin(a) * r * 0.9);
        const c = i % 2 ? C.L : C.y;
        p.px(px, py, c);
        if (k2 < 0.55) (p.px(px - 1, py, c), p.px(px + 1, py, c), p.px(px, py - 1, c), p.px(px, py + 1, c));
      }
    }
    if (on) {
      const tw = st.still ? 1 : Math.floor(since / 160) % 4;
      const sx = x + 16, sy = y - 1;
      if (tw !== 3) {
        p.px(sx, sy, C.L);
        if (tw > 0) (p.px(sx - 1, sy, C.L), p.px(sx + 1, sy, C.L), p.px(sx, sy - 1, C.L), p.px(sx, sy + 1, C.L));
        if (tw === 1) (p.px(sx - 2, sy, C.L), p.px(sx + 2, sy, C.L), p.px(sx, sy - 2, C.L), p.px(sx, sy + 2, C.L));
      }
    }
  },
  kutta(p, s, st, on, since, x, y) {
    // Test section: a pale blue field behind the glass.
    p.rect(x + 9, y + 2, 34, 13, C.b);
    const T = st.tunnel;
    if (T) {
      const [sx, sy, sw, sh] = SECTION;
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) p.px(x + sx + i, y + sy + j, T.px[j * sw + i]);
    }
    // Calm streamlines over the car.
    const speed = on ? 0.06 : 0.012;
    const tt = st.still ? 0 : st.t;
    const lanes = [3, 6, 9, 12];
    if (!T) for (const [li, ly] of lanes.entries()) {
      for (let xx = 0; xx < 34; xx++) {
        const cx = xx - 21;
        const bump = Math.round(Math.max(0, 1 - (cx * cx) / 70) * (ly >= 9 ? -3 : ly >= 6 ? -2 : -1));
        const ph = (xx - tt * speed + li * 5) % 10;
        const solid = ((ph + 10) % 10) < (on ? 4 : 6);
        if (solid && (li !== 3 || cx < -7 || cx > 8)) p.px(x + 9 + xx, y + ly + bump, C.p);
      }
    }
    p.blit(O.CAR, x + O.CAR_AT[0] + (T?.x ?? 0), y + O.CAR_AT[1] + (T?.y ?? 0));
    p.blit(O.TUNNEL, x, y);
    // Fan blades turn.
    const f = st.still ? 0 : Math.floor(st.t / (on ? 60 : 240)) % 2;
    for (let j = 0; j < 4; j++) {
      p.px(x + 3 + (f ? 0 : 1), y + 4 + j * 3, C.m);
      p.px(x + 5 - (f ? 0 : 1), y + 5 + j * 3, C.m);
    }
  },
  etch(p, s, st, on, since, x, y) {
    const [bx, by] = second(s, x, y) ?? [x, y + 24];
    p.blit(O.BOARD, bx, by);
    if (on) {
      // Signals run along the traces.
      const n = st.still ? 3 : Math.floor(since / 90);
      for (let i = 0; i < 3; i++) {
        const pos = (n + i * 6) % 18;
        p.px(bx + pos, by + 1 + (i % 2) * 4, C.L);
      }
      p.px(bx + 8, by + 3, C.L);
    }
    p.blit(O.MAGNIFIER, x, y, true);
    if (s.lamp && lampOn(st)) on = 1;
    // Lens: glass by day, a lit ring when on.
    const lx = x + O.MAGNIFIER.w - 16, ly = y + 2;
    for (let j = 0; j < 5; j++) p.hline(lx + 3, ly + 1 + j, 10, on ? C.L : C.b);
    p.px(lx + 4, ly + 1, C.p);
    p.px(lx + 5, ly + 1, C.p);
    if (on) for (let i = 0; i < 12; i++) p.px(lx + 2 + i, ly + 7, C.L);
  },
  dishwatch(p, s, st, on, since, x, y) {
    const [rx, ry] = second(s, x, y) ?? [x - 30, y + 20];
    p.blit(O.DISHRACK, rx, ry);
    p.blit(O.CAMERA, x, y);
    const lit = st.still ? true : on ? blink(since, 140) : blink(st.t, 1000);
    p.px(x + 7, y, lit ? C.X : C.K);
    p.px(x + 8, y, lit ? C.X : C.K);
    if (on) {
      // A detection box around the plates, drawn in marching ants.
      const bx = rx + 7, by = ry - 1, bw = 16, bh = 12;
      const ant = st.still ? 0 : Math.floor(since / 120) % 2;
      for (let i = 0; i < bw; i++) {
        if ((i + ant) % 3 !== 2) (p.px(bx + i, by, C.X), p.px(bx + i, by + bh - 1, C.X));
      }
      for (let j = 0; j < bh; j++) {
        if ((j + ant) % 3 !== 2) (p.px(bx, by + j, C.X), p.px(bx + bw - 1, by + j, C.X));
      }
      p.rect(bx, by - 3, 7, 3, C.X);
    }
  },
  argyph(p, s, st, on, since, x, y) {
    // Pointed at, it lifts off the cork a little.
    const lift = on ? 1 : 0;
    p.rect(x + 1, y + 1, 12, 12, C.n);
    p.blit(O.STICKY, x, y - lift);
    p.px(x + 5, y - lift, C.r);
    p.px(x + 6, y - lift, C.r);
    const cur = st.still || blink(on ? since : st.t, on ? 260 : 700);
    if (cur) p.hline(x + 6, y + 4 - lift, 3, C.E);
  },
  flowe(p, s, st, on, since, x, y) {
    // It buzzes and wakes: FlowE's white swirl on black.
    const jit = on && !st.still && since < 420 ? (Math.floor(since / 50) % 2 ? 1 : -1) : 0;
    p.blit(O.PHONE, x + jit, y);
    if (on)
      for (let j = 2; j < 8; j++)
        for (let i = 2; i < 6; i++) {
          const v = p.get(x + i + jit, y + j);
          p.px(x + i + jit, y + j, v === C.p ? C.L : k);
        }
  },
  coops(p, s, st, on, since, x, y) {
    p.blit(O.MAP, x, y);
    if (on) {
      const path: Pt[] = [[3, 8], [4, 7], [5, 6], [6, 5], [7, 5], [8, 6], [9, 7], [10, 7], [11, 6], [12, 5], [12, 4], [11, 3]];
      const n = st.still ? 0 : Math.floor(since / 160);
      for (let i = 0; i < 3; i++) {
        const [px, py] = path[(n + i * 4) % path.length];
        p.px(x + px + 1, y + py + 1, i === 0 ? C.r : C.y);
      }
    }
  },
  mathpilot(p, s, st, on, since, x, y) {
    p.blit(O.BOOK, x + (on ? -1 : 0), y - (on ? 2 : 0));
  },
  izu(p, s, st, on, since, x, y) {
    p.blit(O.GRAPH, x, y);
    if (!on) return;
    // A new commit runs down the branch and merges; the merge commit lights up, then it goes again.
    // The branch it has run down so far turns blue; once it's in, the merge commit and main after it go green.
    const path = O.GRAPH_BRANCH;
    const n = st.still ? path.length : Math.floor(since / 70) % (path.length + 9);
    for (let i = 0; i < Math.min(n, path.length); i++) p.px(x + path[i][0], y + path[i][1], C.B);
    if (n < path.length) {
      const [hx, hy] = path[n];
      p.px(x + hx, y + hy, C.y);
    } else {
      p.rect(x + 13, y + 4, 3, 1, C.g);
      p.vline(x + 14, y + 3, 3, C.g);
      p.hline(x + 15, y + 4, 1, C.g);
    }
  },
};

/** z-order: wall things first, then desk things back to front. */
const ORDER: ObjectId[] = ['argyph', 'coops', 'izu', 'mathpilot', 'dishwatch', 'monkeyclaw', 'kutta', 'etch', 'flowe', 'caveira', 'downright'];

/* ------------------------------------------------------------------ Ezzy */

/** How long a blink keeps his eyes shut, ms. */
const BLINK_MS = 120;
/**
 * Whether he's mid-blink at time t: once every 4–6 seconds, at a different point in each 5-second slot,
 * so it never ticks like a metronome. Pure, so every frame and every canvas agrees.
 */
function eyesShut(t: number): boolean {
  const slot = Math.floor(t / 5000);
  const r = ((Math.imul(slot + 1, 2654435761) >>> 0) % 1000) / 1000;
  const at = slot * 5000 + 2000 + r * 1000;
  return t >= at && t < at + BLINK_MS;
}

function drawEzzy(p: Pix, L: Layout, st: SceneState, ox: number) {
  // (x, y) is the top of his collar; the seat is 13 rows lower. The head goes down first so the collar
  // covers the neck. Heads are anchored by the bottom of the neck, which shows in the collar's opening.
  const [x0, y0] = L.ezzy;
  const cheer = cheering(st);
  const x = x0 + ox, y = y0 - (cheer && Math.floor(st.t / 150) % 2 ? 1 : 0);
  const head = E.LOOKS[st.look];
  const o = E.dressed(st.outfit, st.color);
  const neck = (s: Sprite) => y + E.NECK_DROP + 1 - s.h;
  p.blit(E.CHAIR, x - 4, y0 + 3);
  if (st.away) return;
  const t = st.t;
  const shut = !st.still && (st.doze || eyesShut(t));
  const face = shut ? head.blink : head;
  if (st.ezzy === 'wave' || cheer) {
    const f = st.still ? 0 : Math.floor(t / (cheer ? 150 : 220)) % 2;
    p.blit(face.smile, x - 1, neck(face.smile));
    p.blit(o.body, x, y - o.top);
    p.blit(o.wave[f], x + o.waveAt[0], y + o.waveAt[1]);
    return;
  }
  // A blink wins over a glance; a yawn shuts the eyes anyway.
  const look = shut ? null : st.gaze;
  const front = look === 'left' ? head.look.left : look === 'right' ? head.look.right : face.front;
  const side = st.yawn && !st.still ? head.yawn : look ? head.look.sideOn : face.side;
  // Leaning in: the head comes a pixel forward and down; the collar covers the neck.
  const lean = st.lean && st.ezzy === 'type' ? 1 : 0;
  const hs = st.ezzy === 'glance' ? front : side;
  // Nodding off: his chin sinks, comes up a little, sinks again.
  const nod = st.doze && !st.still ? 2 + (Math.floor(t / 1900) % 3 === 0 ? 1 : 0) : 0;
  const hx = x - 1 + lean + (nod ? 1 : 0), hy = neck(hs) + lean + nod;
  if (nod) snore(p, hx + 13, hy - 4, t);
  p.blit(hs, hx, hy);
  // After dark the Mac lights his screen side (a sunset through the window takes that side over).
  const screenLit = lampOn(st) && !sunsetRim(st);
  if (sunsetRim(st)) rimLight(p, hs, hx, hy);
  else if (screenLit) {
    screenRim(p, hs, hx, hy);
    if (look !== 'left') glint(p, hs, hx, hy);
  }
  p.blit(o.body, x, y - o.top);
  if (st.ezzy === 'sip') {
    p.blit(o.sip, x + o.sipAt[0], y + o.sipAt[1]);
    if (screenLit) screenRim(p, o.sip, x + o.sipAt[0], y + o.sipAt[1]);
    // A wisp of steam over the mug.
    const sx = x + o.sipAt[0] + 10, sy = y + o.sipAt[1] - 2;
    if (!st.still) p.px(sx + (Math.floor(t / 300) % 2), sy, C.p);
    return;
  }
  const f = st.typing && !st.still ? Math.floor(t / 130) % 2 : 0;
  p.blit(o.type[f], x + o.typeAt[0], y + o.typeAt[1]);
  if (screenLit) screenRim(p, o.type[f], x + o.typeAt[0], y + o.typeAt[1]);
}

/** Two Zs drift up from his head. */
function snore(p: Pix, x: number, y: number, t: number) {
  for (const off of [0, 0.5]) {
    const f = (t / 3600 + off) % 1;
    if (f < 0.08 || f > 0.86) continue;
    text(p, 'Z', x + Math.round(f * 7 + Math.sin(f * 9) * 1.5), y - Math.round(f * 14), C.k);
  }
}

/** What the screen's rim catches: skin, hair and his top. Glasses, outlines and the mouth stay as they are. */
const RIM_TAKES = new Set([C.f, C.F, C.s, C.z, C.j, C.J, C.u, C.c, ...'123456789'.split('').map((ch) => C[ch])]);
/**
 * The screen's cool rim: on each row, the first pixel inside the outline on the screen side (his right)
 * goes to the Mac's cyan. Emissive, so it reads as light on him in any grade, and only one pixel wide.
 */
function screenRim(p: Pix, s: Sprite, x: number, y: number) {
  for (let j = 0; j < s.h; j++) {
    let i = s.w - 1;
    while (i >= 0 && !s.d[j * s.w + i]) i--;
    if (i < 0) continue;
    // Step in past the outline.
    while (i >= 0 && (s.d[j * s.w + i] === C.k || s.d[j * s.w + i] === C.w)) i--;
    if (i >= 0 && RIM_TAKES.has(s.d[j * s.w + i])) p.px(x + i, y + j, C.i);
  }
}

/** The screen in his glasses: the topmost lens pixel on the screen side catches its light. */
function glint(p: Pix, s: Sprite, x: number, y: number) {
  for (let j = 0; j < s.h; j++)
    for (let i = s.w - 1; i >= 0; i--)
      if (s.d[j * s.w + i] === C.l) return void p.px(x + i, y + j, C.E);
}

/**
 * A warm rim on the window side of his head: the outermost pixel inside the outline on each row,
 * hair or skin, goes to a warm gold the dusk light turns orange.
 */
function rimLight(p: Pix, s: Sprite, x: number, y: number) {
  const warm = new Set([C.j, C.J, C.u, C.f, C.F, C.s]);
  for (let j = 0; j < s.h; j++) {
    for (let i = s.w - 1; i >= 0; i--) {
      const v = s.d[j * s.w + i];
      if (!v || v === C.k || v === C.w) continue;
      if (warm.has(v)) p.px(x + i, y + j, v === C.f || v === C.F || v === C.s ? C.q : C.H);
      break;
    }
  }
}

/* ------------------------------------------------------------------ Mac screen */

/** One round of what MonkeyClaw does, told on the Mac: ms, and when each of its three words comes up. */
const CLAW_MS = 4200;
const CLAW_WORDS: readonly [number, string, number][] = [[0, 'ATTACK', C.X], [1400, 'FIX IT', C.y], [2600, 'BLOCKED', C.g]];

/** Raw Markdown, and the same words as a document: what Downright does, on the Mac's 32 × 20 screen. */
const mdPix = { raw: new Pix(F.SCREEN.w, F.SCREEN.h), doc: new Pix(F.SCREEN.w, F.SCREEN.h), word: new Pix(24, 5), done: false };
function markdown() {
  const { raw, doc, word } = mdPix;
  if (mdPix.done) return mdPix;
  mdPix.done = true;
  raw.rect(0, 0, raw.w, raw.h, k);
  text(raw, '#', 2, 2, C.y);
  text(raw, 'HELLO', 8, 2, C.L);
  text(raw, '-[X]', 2, 9, C.E);
  raw.hline(20, 11, 9, C.m);
  text(raw, '-[ ]', 2, 15, C.E);
  raw.hline(20, 17, 6, C.m);
  doc.rect(0, 0, doc.w, doc.h, C.p);
  // The heading, set big.
  text(word, 'HELLO', 0, 0, 1);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 24; i++) if (word.get(i, (j * 5) >> 3)) doc.px(3 + i, 1 + j, k);
  for (const [y, w, done] of [[11, 15, 1], [16, 11, 0]] as const) {
    doc.rect(3, y, 4, 4, C.B);
    if (!done) doc.rect(4, y + 1, 2, 2, C.p);
    doc.hline(10, y + 1, w, done ? C.P : C.m);
  }
  return mdPix;
}

const SCREEN_ART: Partial<Record<ObjectId, (p: Pix, x: number, y: number, st: SceneState, since: number) => void>> = {
  downright(p, x, y, st, since) {
    // Plain Markdown, and a line sweeping across that turns it into a document.
    const { raw, doc } = markdown();
    const t = since % 3400;
    const edge = st.still ? F.SCREEN.w : Math.round(Math.max(0, Math.min(1, (t - 600) / 700)) * (F.SCREEN.w + 1));
    for (let j = 0; j < F.SCREEN.h; j++) for (let i = 0; i < F.SCREEN.w; i++) p.px(x + i, y + j, (i < edge ? doc : raw).get(i, j));
    if (edge > 0 && edge < F.SCREEN.w) p.vline(x + edge, y, F.SCREEN.h, C.E);
  },
  caveira(p, x, y) {
    const cx = x + 10, cy = y + 3;
    p.rect(cx + 1, cy, 10, 12, C.p);
    p.rect(cx, cy + 1, 12, 10, C.p);
    p.rect(cx + 4, cy + 3, 5, 6, C.k);
    p.rect(cx + 3, cy + 4, 7, 4, C.k);
    p.hline(cx + 5, cy + 2, 3, C.k);
  },
  monkeyclaw(p, x, y, st, since) {
    // Attack, fix, blocked: the loop, a word at a time, under the shield it's all about.
    const t = st.still ? CLAW_MS - 1 : since % CLAW_MS;
    const i = CLAW_WORDS.findLastIndex(([at]) => t >= at);
    const [at, word, color] = CLAW_WORDS[i];
    const q = t - at;
    const jolt = i === 0 && q > 380 && q < 620 ? (Math.floor(q / 40) % 2 ? 1 : -1) : 0;
    const sx = x + 12 + jolt, sy = y + 1;
    const c = i === 0 ? (q > 380 ? C.X : C.m) : i === 1 ? (q > 600 ? C.y : C.X) : C.g;
    p.rect(sx, sy, 9, 7, c);
    p.rect(sx + 1, sy + 7, 7, 2, c);
    p.rect(sx + 3, sy + 9, 3, 1, c);
    if (i === 2) for (const [a, b] of [[2, 4], [3, 5], [4, 4], [5, 3], [6, 2]]) p.px(sx + a, sy + b, C.p);
    else if (c === C.X) for (const [a, b] of [[4, 0], [5, 1], [4, 2], [3, 3], [4, 4], [5, 5], [4, 6], [4, 7]]) p.px(sx + a, sy + b, k);
    text(p, word, x + 16 - Math.floor((word.length * 4 - 1) / 2), y + 14, color);
  },
  kutta(p, x, y, st) {
    // The tunnel's readout: the colors' scale up the side, and how much the car drags.
    for (let j = 0; j < 18; j++) p.hline(x + 1, y + 1 + j, 3, [C.X, C.y, C.g, C.b, C.B, C.D][Math.floor(j / 3)]);
    const f = st.tunnel?.drag ?? 1;
    text(p, 'DRAG', x + 8, y + 2, C.L);
    text(p, f.toFixed(1) + 'X', x + 8, y + 9, f > 1.6 ? C.X : C.E);
    p.rect(x + 8, y + 16, 22, 2, C.K);
    p.rect(x + 8, y + 16, Math.max(2, Math.min(22, Math.round(f * 5))), 2, f > 1.6 ? C.X : C.g);
  },
  etch(p, x, y) {
    p.rect(x + 3, y + 2, 26, 16, C.G);
    p.rect(x + 11, y + 6, 10, 8, C.k);
    for (let i = 0; i < 4; i++) {
      p.hline(x + 4, y + 7 + i * 2, 7, C.y);
      p.hline(x + 21, y + 7 + i * 2, 7, C.y);
    }
    p.rect(x + 13, y + 8, 6, 4, C.K);
  },
  dishwatch(p, x, y, st, since) {
    p.rect(x + 2, y + 2, 28, 16, C.K);
    p.rect(x + 2, y + 13, 28, 5, C.m);
    for (const px of [6, 10, 14]) (p.rect(x + px, y + 7, 3, 7, C.p), p.vline(x + px + 2, y + 7, 7, C.P));
    p.rect(x + 20, y + 10, 5, 4, C.b);
    const ant = st.still ? 0 : Math.floor(since / 150) % 2;
    for (let i = 0; i < 13; i++) if ((i + ant) % 3 !== 2) (p.px(x + 5 + i, y + 5, C.X), p.px(x + 5 + i, y + 15, C.X));
    for (let j = 0; j < 11; j++) if ((j + ant) % 3 !== 2) (p.px(x + 5, y + 5 + j, C.X), p.px(x + 17, y + 5 + j, C.X));
    if (blink(st.t, 500) || st.still) p.rect(x + 26, y + 3, 2, 2, C.X);
  },
  argyph(p, x, y, st) {
    text(p, '>', x + 3, y + 3, C.E);
    text(p, 'ARGYPH', x + 7, y + 3, C.L);
    const rows = [[5, 8], [7, 12], [9, 6], [7, 10], [9, 9]];
    rows.forEach(([ix, w], i) => {
      p.px(x + ix - 2, y + 10 + i * 2, C.E);
      p.hline(x + ix, y + 10 + i * 2, w, i % 2 ? C.L : C.m);
    });
    if (st.still || blink(st.t, 400)) p.rect(x + 3, y + 10 + 5 * 2, 3, 1, C.L);
  },
  flowe(p, x, y) {
    text(p, 'TODAY', x + 3, y + 3, C.L);
    for (let i = 0; i < 4; i++) {
      p.rect(x + 3, y + 10 + i * 2, 1, 1, i < 2 ? C.g : C.m);
      p.hline(x + 6, y + 10 + i * 2, 8 + ((i * 5) % 9), i < 2 ? C.m : C.L);
    }
  },
  coops(p, x, y, st, since) {
    p.rect(x + 2, y + 2, 28, 16, C.g);
    p.rect(x + 2, y + 13, 9, 5, C.B);
    for (const [hx, hy] of [[8, 5], [18, 4], [23, 10], [14, 11]] as Pt[]) (p.rect(x + hx, y + hy, 3, 2, C.p), p.hline(x + hx, y + hy - 1, 3, C.r));
    const n = st.still ? 0 : Math.floor(since / 200) % 10;
    p.px(x + 10 + n, y + 8, C.k);
  },
  izu(p, x, y, st, since) {
    // An agent's change on its own branch: its check runs on the merged code, passes, and it lands on main.
    const t = st.still ? 3000 : since % 3600;
    const stage = t < 1400 ? 0 : t < 2300 ? 1 : 2;
    p.hline(x + 2, y + 5, 28, C.m);
    p.rect(x + 3, y + 4, 2, 2, C.L);
    p.rect(x + 13, y + 4, 2, 2, C.L);
    const down: Pt[] = [[7, 6], [8, 7], [9, 8], [10, 9]];
    const up: Pt[] = [[20, 9], [21, 8], [22, 7], [23, 6]];
    for (const [i, j] of down) p.px(x + i, y + j, C.E);
    p.hline(x + 11, y + 10, 9, C.E);
    for (const [i, j] of up) p.px(x + i, y + j, stage === 2 ? C.E : (i + j) % 2 ? C.K : k);
    const ok = stage > 0;
    if (ok || blink(since, 220)) p.rect(x + 15, y + 9, 2, 2, ok ? C.g : C.y);
    if (stage === 2) {
      p.rect(x + 24, y + 4, 2, 2, C.g);
      p.hline(x + 26, y + 5, 4, C.g);
    }
    const label = stage === 0 ? 'CHECK' + '.'.repeat(Math.floor(t / 350) % 3) : stage === 1 ? 'PASS' : 'LANDED';
    text(p, label, x + 2, y + 13, stage === 0 ? C.y : C.g, x + 31);
  },
  mathpilot(p, x, y) {
    text(p, '∫'.length ? 'F(X)' : '', x + 3, y + 3, C.L);
    for (let i = 0; i < 24; i++) p.px(x + 4 + i, y + 14 - Math.round(Math.sin(i / 4) * 3), C.E);
  },
};

function drawScreen(p: Pix, L: Layout, st: SceneState, ox: number) {
  const x = L.imac[0] + ox + F.SCREEN.x, y = L.imac[1] + F.SCREEN.y;
  const { w, h } = F.SCREEN;
  p.rect(x, y, w, h, k);
  if (cheering(st)) {
    const e = st.t - st.cheer!.t0;
    if (e < 160) return;
    if (Math.floor(e / 260) % 2) p.rect(x, y, w, h, C.G);
    text(p, st.cheer!.word, x + 2, y + 8, C.L, x + w);
    for (let i = 0; i < 9; i++) p.px(x + 2 + ((i * 11 + 3) % (w - 4)), y + 1 + ((Math.floor(e / 45) + i * 5) % (h - 2)), [C.y, C.r, C.E, C.g][i % 4]);
    return;
  }
  const art = st.active && SCREEN_ART[st.active];
  if (art) {
    art(p, x, y, st, st.t - st.activeT0);
    return;
  }
  if (st.away) {
    // Nobody at the desk: a prompt and a slow cursor.
    const end = text(p, '~', x + 2, y + 2, C.E, x + w - 1);
    if (st.still || blink(st.t, 900)) p.rect(end + 1, y + 2, 3, 5, C.L);
    return;
  }
  if (st.screenBlink !== undefined && !st.still && st.t - st.screenBlink < 140) return;
  if (st.commit) {
    // Which commit this is, then the repo, typed out as he types: LATEST / COMMIT / KUTTA. Once it's
    // typed, the last line trades places with how long ago it was pushed (2H AGO). The screen fits seven
    // characters a line, so the message itself lives on the card.
    const repo = st.commit.repo.slice(0, 7);
    const head = st.commit.latest ? 'LATEST' : 'EARLIER';
    const done = st.still || st.typed >= head.length + 'COMMIT'.length + repo.length + 3;
    const third = done && !st.still && Math.floor(st.t / 2600) % 2 === 1 ? st.commit.age.slice(0, 7) : repo;
    const lines: [string, number][] = [[head, C.y], ['COMMIT', C.L], [third, C.E]];
    let left = st.still ? Infinity : st.typed;
    let cy = y + 2;
    for (const [line, col] of lines) {
      const part = line.slice(0, Math.max(0, left));
      left -= line.length + 1;
      const end = text(p, part, x + 2, cy, col, x + w - 1);
      if (left < 0 && end + 3 <= x + w && (st.still || blink(st.t, 400))) p.rect(end, cy, 3, 5, C.L);
      if (left < 0) break;
      cy += 6;
    }
    // Pushed in the last day: a small green light by LATEST.
    if (st.commit.latest && st.commit.fresh && (st.still || blink(st.t, 900))) p.rect(x + w - 4, y + 3, 2, 2, C.g);
    return;
  }
  // No real commit to show: abstract code, scrolling as he types.
  const scroll = st.still ? 0 : Math.floor(st.typed / 6);
  for (let i = 0; i < 6; i++) {
    const n = i + scroll;
    const ind = (n * 7) % 3;
    const len = 6 + ((n * 13) % 15);
    const col = [C.E, C.L, C.y, C.g][(n * 5) % 4];
    p.hline(x + 2 + ind * 2, y + 2 + i * 3, Math.min(len, w - 4 - ind * 2), col);
  }
}

/* ------------------------------------------------------------------ appear / disappear */

const scratch = new Map<string, Pix>();
function scratchPix(w: number, h: number): Pix {
  const key = w + 'x' + h;
  let s = scratch.get(key);
  if (!s) scratch.set(key, (s = new Pix(w, h)));
  s.d.fill(0);
  return s;
}

/** Returns [dy, sx, sy, dust] for an object's appear/disappear animation, or null when hidden. */
function popTransform(o: { in: boolean; t0: number }, t: number, still: boolean): [number, number, number, number] | null {
  const e = t - o.t0;
  if (o.in) {
    if (still || e > 760) return [0, 1, 1, 0];
    if (e < 240) {
      const k2 = e / 240;
      return [Math.round(-30 * (1 - k2 * k2)), 0.9, 1.1, 0];
    }
    const k3 = (e - 240) / 520;
    const sq = Math.exp(-k3 * 5) * Math.cos(k3 * 14);
    return [0, 1 + 0.16 * sq, 1 - 0.2 * sq, k3 < 0.5 ? k3 : 0];
  }
  if (still || e > 200) return null;
  const k4 = e / 200;
  return [0, 1 + 0.25 * k4, 1 - k4, 0];
}

/* ------------------------------------------------------------------ the scene */

export function drawScene(p: Pix, L: Layout, st: SceneState) {
  const ox = Math.floor((p.w - L.w) / 2);
  p.d.fill(0);
  room(p, L.floor, L.ezzy[0] + ox + 20, L.h - L.floor);
  L.furniture(p, ox, st);
  if (st.weather === 'rain') rainOnWall(p, L, st, ox);
  drawBoard(p, L.board[0] + ox, L.board[1], st.notes, !!st.boardOn);
  lightSwitch(p, L.lightSwitch[0] + ox, L.lightSwitch[1], st.phase === 'night');
  for (const id of ORDER) {
    const s = L.spots[id];
    const o = st.objects.get(id);
    if (!s || !o) continue;
    const tf = popTransform(o, st.t, st.still);
    if (!tf) continue;
    const on = st.active === id ? 1 : 0;
    const since = st.t - st.activeT0;
    const [dy0, sx, sy, dust] = tf;
    const dy = dy0 + hopOffset(st, id);
    const [bx, by, bw, bh] = s.box;
    if (sx === 1 && sy === 1) {
      DRAW[id](p, s, st, on, since, s.at[0] + ox, s.at[1] + dy);
      continue;
    }
    // Draw into scratch, then squash around the base.
    const m = 16;
    const sp = scratchPix(bw + m * 2, bh + m * 2);
    DRAW[id](sp, s, st, on, since, s.at[0] - bx + m, s.at[1] - by + m);
    const spr: Sprite = { w: sp.w, h: sp.h, d: sp.d };
    p.blitScaled(spr, bx + ox - m, by - m + dy, sx, sy);
    if (dust > 0) {
      const spread = Math.round(dust * 10);
      for (const dir of [-1, 1]) {
        const cx = bx + ox + (dir < 0 ? -1 : bw) + dir * spread;
        p.px(cx, by + bh - 2, C.P);
        p.px(cx + dir, by + bh - 3, C.P);
      }
    }
  }
  p.blit(F.IMAC, L.imac[0] + ox, L.imac[1]);
  p.blit(F.KEYBOARD, L.keyboard[0] + ox, L.keyboard[1]);
  if (lampOn(st)) screenOnDesk(p, L, ox);
  drawEzzy(p, L, st, ox);
  drawScreen(p, L, st, ox);
}

/**
 * After dark the screen catches on the desk: a short pale strip on the desk top under the Mac (solid in the
 * middle, broken toward the ends) and the tops of the keys. Pale blue, so the screen's glow grades it cyan.
 */
function screenOnDesk(p: Pix, L: Layout, ox: number) {
  const ix = L.imac[0] + ox, cx = ix + 18;
  for (let x = ix - 2; x < ix + 38; x++) {
    const d = Math.abs(x - cx);
    if (p.get(x, L.deskY) === C.q && (d < 11 || (d < 19 && x % 2 === 0))) p.px(x, L.deskY, C.b);
  }
  const [kx, ky] = L.keyboard;
  for (let i = 0; i < F.KEYBOARD.w; i++) if (p.get(kx + ox + i, ky + 1) === C.p) p.px(kx + ox + i, ky + 1, C.b);
}

/** Rain on the glass throws faint streaks down the wall under the window, sliding slowly down. */
function rainOnWall(p: Pix, L: Layout, st: SceneState, ox: number) {
  const [wx, wy, ww, wh] = L.window;
  const top = wy + wh + 4, bottom = L.floor - 5, span = bottom - top;
  if (span < 6) return;
  const tt = st.still ? 0 : st.t;
  for (let i = 0; i < Math.floor(ww / 6); i++) {
    const x = wx + ox + 3 + i * 6 + (i * 7) % 3;
    for (const off of [0, 0.55]) {
      const y = top + Math.floor((tt / 90 + i * 13 + off * span) % span);
      for (let j = 0; j < 3; j++) if (y + j < bottom && p.get(x, y + j) === C.W) p.px(x, y + j, C.V);
    }
  }
}

/* ------------------------------------------------------------------ light */

/** The window faces the bay, due south as drawn: the sun rises on its left and sets on its right. */
const WINDOW_FACES = 180;

/**
 * Sunlight through the window, from the real sun. The patch on the floor sits where the light actually
 * lands: close under the window when the sun is high, far out toward the viewer when it's low, and it
 * swings from right to left as the sun crosses the sky (a morning sun from the left lights the right).
 * When the sun is low, thin shafts hang in the air between the glass and the floor. Kept faint on purpose.
 */
function sunbeam(L: Layout, W: number, H: number, m: Uint8Array, ox: number, sun: Sun, weather: Weather | null, moon = false) {
  const rel = ((sun.az - WINDOW_FACES + 540) % 360) - 180;
  // No beam under cloud, rain or fog, or while the sun is down or behind the wall.
  if (sun.el <= 0.5 || Math.abs(rel) > 80 || (weather && weather !== 'clear')) return;
  const [wx0, wy, ww, wh] = L.window;
  const wx = wx0 + ox;
  const cot = 1 / Math.tan((Math.max(sun.el, 2) * Math.PI) / 180);
  const side = -Math.tan((rel * Math.PI) / 180);
  /** Floor rows per unit of height above the floor, and screen px sideways per unit, both foreshortened. */
  const DEPTH = 0.2, SIDE = 0.15;
  const hb = L.floor - (wy + wh), ht = L.floor - wy;
  const mid = wx + (ww >> 1);
  const inWindow = (x: number, y: number) => x >= wx && x < wx + ww && y >= wy && y < wy + wh;
  const set = (x: number, y: number, lv: number) => {
    if (x < 0 || x >= W || y < 0 || y >= H || inWindow(x, y)) return;
    const i = y * W + x;
    if (moon ? m[i] === LIGHT.ambient : m[i] < lv && m[i] !== LIGHT.screen) m[i] = moon ? LIGHT.moon : lv;
  };
  // The patch: each floor row gets light from the slice of window at the height that lands there.
  for (let y = L.floor; y < H; y++) {
    const h = (y - L.floor) / (cot * DEPTH);
    if (h < hb || h > ht) continue;
    const shift = side * h * cot * SIDE;
    const x0 = Math.round(wx + 3 + shift), x1 = Math.round(wx + ww - 3 + shift);
    const m0 = Math.round(mid + shift);
    for (let x = x0; x < x1; x++) if (Math.abs(x - m0) > 1) set(x, y, LIGHT.sun);
  }
  // Shafts, only while the sun is low enough to slant into the room (the moon's take only the dark).
  if (sun.el > 28) return;
  for (const f of [0.2, 0.36, 0.68, 0.84]) {
    const sx = wx + Math.round(ww * f);
    const sy = wy + wh;
    const ex = sx + side * hb * cot * SIDE;
    const ey = L.floor + hb * cot * DEPTH;
    const n = Math.ceil(ey - sy);
    for (let j = 0; j <= n; j++) {
      const x = Math.round(sx + ((ex - sx) * j) / n), y = sy + j;
      set(x, y, LIGHT.fringe);
      set(x + 1, y, LIGHT.fringe);
      // The moon's are broader and softer: a haze with a dithered edge.
      if (moon) (set(x + 2, y, LIGHT.fringe), set(x - 1, y, LIGHT.fringe), (x + y) % 2 && set(x + 3, y, LIGHT.fringe));
    }
  }
}

/** Where the moon's light comes from: from the right (the moon sits in the window's right pane), low enough to slant in. */
const MOON_AT: Sun = { el: 26, az: 200 };

/** The room as it stands (no motion), by layout, size, phase and what's on the desk: for halos and shadows. */
const sceneCache = new Map<string, Pix>();
function stillScene(L: Layout, W: number, H: number, phase: Phase, st: SceneState | null): Pix {
  const ids = st ? [...st.objects].filter(([, o]) => o.in).map(([id]) => id).sort() : [];
  const away = !!st?.away;
  const key = `${L.name}:${W}:${H}:${phase}:${away}:${ids.join(',')}`;
  let p = sceneCache.get(key);
  if (p) return p;
  if (sceneCache.size > 24) sceneCache.clear();
  p = new Pix(W, H);
  const still = staticState(phase, ids);
  still.away = away;
  drawScene(p, L, still);
  sceneCache.set(key, p);
  return p;
}

/** One step darker: the lamp's pool to its fringe, the screen's inner ring to its outer, anything faint to dark. */
const SHADE: Partial<Record<number, number>> = {
  [LIGHT.glowHi]: LIGHT.glow,
  [LIGHT.glow]: LIGHT.ambient,
  [LIGHT.pool]: LIGHT.fringe,
  [LIGHT.fringe]: LIGHT.ambient,
  [LIGHT.moon]: LIGHT.ambient,
};

/**
 * After dark: small halos round the room's own little lights, the Kutta tunnel lit from behind, and
 * shadows. Ezzy throws his silhouette on the wall behind him, away from the screen; the things on the
 * desk throw short shadows on the wall and a contact shadow on the desk top, away from the lamp.
 */
function lightsAndShadows(L: Layout, W: number, H: number, m: Uint8Array, ox: number, phase: Phase, st: SceneState | null, him: Uint8Array, inWindow: (x: number, y: number) => boolean) {
  const sc = stillScene(L, W, H, phase, st).d;
  const at = (x: number, y: number) => (x >= 0 && x < W && y >= 0 && y < H ? sc[y * W + x] : 0);
  const [sx, sy, sw, sh] = screenRect(L);
  const inScreen = (x: number, y: number) => x >= sx + ox - 1 && x <= sx + ox + sw && y >= sy - 1 && y <= sy + sh;
  const lift = (x: number, y: number, lv: number) => {
    if (x < 0 || x >= W || y < 0 || y >= H || inWindow(x, y)) return;
    const i = y * W + x;
    if (m[i] === LIGHT.ambient || m[i] === LIGHT.moon) m[i] = lv;
  };
  // Halos: every lit pixel outside the window and the screen (LEDs, the switch's locator, the corkboard
  // cursor, the lamp's lens) warms the dark round it: one pixel solid, a second dithered.
  const LIT = new Set([C.L, C.E, C.X, C.i]);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!LIT.has(sc[y * W + x]) || inWindow(x, y) || inScreen(x, y)) continue;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const r = Math.abs(dx) + Math.abs(dy);
          if (r <= 1 || (r <= 3 && Math.max(Math.abs(dx), Math.abs(dy)) < 3 && (x + dx + y + dy) % 2 === 0)) lift(x + dx, y + dy, LIGHT.fringe);
        }
    }
  // The wind tunnel's test section is lit from behind: true color behind the glass, and a little of its
  // light spilling out of the front onto what it stands on.
  const kut = L.spots.kutta;
  if (kut && st?.objects.get('kutta')?.in) {
    const [kx, ky] = [kut.at[0] + ox, kut.at[1]];
    for (let y = ky + 2; y < ky + 15; y++) for (let x = kx + 9; x < kx + 43; x++) if (x >= 0 && x < W) m[y * W + x] = LIGHT.screen;
    for (let y = ky + 15; y < ky + 19; y++)
      for (let x = kx + 9; x < kx + 43; x++) if (y < ky + 17 || (x + y) % 2 === 0) lift(x, y, LIGHT.glow);
  }
  // Shadows: only on the wall (and the desk top), only where there's light to take away, once each.
  const done = new Uint8Array(W * H);
  const isWall = (v: number) => v === C.W || v === C.V;
  const shade = (x: number, y: number) => {
    if (x < 0 || x >= W || y < 0 || y >= H || inWindow(x, y)) return;
    const i = y * W + x;
    const to = SHADE[m[i]];
    if (done[i] || to === undefined || him[i]) return;
    done[i] = 1;
    m[i] = to;
  };
  // Ezzy, cast to the left (the screen is on his right) and a little down.
  for (let y = 0; y < H - 2; y++)
    for (let x = 5; x < W; x++)
      if (him[y * W + x] && y + 2 < L.floor - 4 && isWall(at(x - 5, y + 2))) shade(x - 5, y + 2);
  // The desk's things, away from the lamp.
  const lx = L.lamp[0] + ox;
  const [ix, iy] = [L.imac[0] + ox, L.imac[1]];
  const isMac = (x: number, y: number) => x >= ix && x < ix + F.IMAC.w && y >= iy && y < iy + F.IMAC.h;
  for (let y = Math.max(0, L.deskY - 26); y < L.deskY; y++)
    for (let x = 0; x < W; x++) {
      const v = at(x, y);
      if (!v || isWall(v) || him[y * W + x] || isMac(x, y) || inWindow(x, y)) continue;
      const dir = x < lx ? -1 : 1;
      if (isWall(at(x + dir * 2, y + 1))) shade(x + dir * 2, y + 1);
      if (y === L.deskY - 1)
        for (const k2 of [1, 2]) if (at(x + dir * k2, L.deskY) === C.q && isWall(at(x + dir * k2, y)) ) shade(x + dir * k2, L.deskY);
    }
}

/** Light mask: lamp pool at night and dusk, sunlight from the real sun, true color for screens. */
/** Where Ezzy is, sitting at the desk (the room drawn with him, against it drawn without), by layout and size. */
const ezzyCache = new Map<string, Uint8Array>();
function ezzyPixels(L: Layout, W: number, H: number): Uint8Array {
  const key = `${L.name}:${W}:${H}`;
  let out = ezzyCache.get(key);
  if (out) return out;
  const a = new Pix(W, H), b = new Pix(W, H);
  const away = staticState('day', []);
  away.away = true;
  drawScene(a, L, staticState('day', []));
  drawScene(b, L, away);
  out = new Uint8Array(W * H);
  for (let i = 0; i < out.length; i++) out[i] = a.d[i] !== b.d[i] ? 1 : 0;
  ezzyCache.set(key, out);
  return out;
}

export function lightMask(L: Layout, W: number, phase: Phase, st: SceneState | null, H = L.h): Uint8Array {
  const ox = Math.floor((W - L.w) / 2);
  const m = new Uint8Array(W * H);
  const [wx, wy, ww, wh] = L.window;
  const inWindow = (x: number, y: number) => x >= wx + ox && x < wx + ox + ww && y >= wy && y < wy + wh;
  const sun = st?.sun ?? PHASE_SUN[phase];
  const lamp = lampLit(phase, sun) && !st?.lampOff;
  const weather = st?.weather ?? null;
  // In fog the air holds the light: every glow spreads wider, breaking into a dither at its edge.
  const fog = weather === 'fog';
  if (lamp) {
    const [lx0, ly] = L.lamp;
    const lx = lx0 + ox;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let lv = 0;
        if (y >= ly) {
          const half = 7 + (y - ly) * 0.85;
          const d = Math.abs(x + 0.5 - lx) - half;
          lv = d <= 0 ? 2 : d <= 5 ? 1 : fog && d <= 10 && (x + y) % 2 === 0 ? 1 : 0;
        } else {
          const d = Math.hypot((x - lx) / 2.2, (y - ly) / 1.2);
          lv = d < 5 ? 2 : d < 8 ? 1 : fog && d < 12 && (x + y) % 2 === 0 ? 1 : 0;
        }
        if (phase !== 'night' && lv === 2) lv = 1;
        if (inWindow(x, y)) lv = 0;
        m[y * W + x] = lv;
      }
  }
  sunbeam(L, W, H, m, ox, sun, weather);
  // Moonlight: on a clear night the moon (high in the window's right pane) lays a cold patch on the floor.
  if (phase === 'night' && sun.el < -6) sunbeam(L, W, H, m, ox, MOON_AT, weather, true);
  // The Mac screen lights itself.
  const sx = L.imac[0] + ox + F.SCREEN.x, sy = L.imac[1] + F.SCREEN.y;
  for (let y = sy; y < sy + F.SCREEN.h; y++) for (let x = sx; x < sx + F.SCREEN.w; x++) m[y * W + x] = LIGHT.screen;
  if (lamp) {
    // With the room dim, the screen glows: two stepped oval rings of cool light around the glass, wider
    // toward Ezzy so he sits in them, and broken into a dither at the outer edge. The inner ring shows
    // through the lamp's warm pool too (near the glass the screen wins); the outer one only takes the dark.
    // Ezzy sits in front of it, in his own warm, dim light (as he always had): no ring's edge cuts across
    // his face and the screen doesn't bleach him.
    const [sw, sh] = [F.SCREEN.w, F.SCREEN.h];
    // On the 404 he's gone home: no one to keep warm, and no shadow.
    const him = st?.away ? new Uint8Array(W * H) : ezzyPixels(L, W, H);
    const set = (x: number, y: number, ring: number) => {
      const i = y * W + x;
      if (him[i]) {
        if (m[i] < LIGHT.fringe || m[i] === LIGHT.moon) m[i] = LIGHT.fringe;
        return;
      }
      const lv = ring;
      if (m[i] === LIGHT.screen || (m[i] >= LIGHT.glow && m[i] !== LIGHT.moon)) {
        if (m[i] === LIGHT.glow && lv === LIGHT.glowHi) m[i] = lv;
        return;
      }
      if (m[i] === LIGHT.moon || (lv === LIGHT.glowHi ? m[i] <= LIGHT.pool : m[i] < LIGHT.pool)) m[i] = lv;
    };
    // Ellipses around the screen's centre (the glass's corners sit at 1.41), wider on Ezzy's side.
    const ccx = sx + sw / 2, ccy = sy + sh / 2;
    // Its reach follows how dark it is (and fog spreads it): the glass's corners sit at 1.41.
    const reach = (0.8 + 0.2 * glowStrength(sun, phase)) * (fog ? 1.3 : 1);
    const HI = 1 + 0.55 * reach, LO = 1 + 0.95 * reach, EDGE = 1 + (fog ? 1.5 : 1.12) * reach, TOWARD = 1.35, AWAY = 1.05;
    const rxMax = (sw / 2) * TOWARD * EDGE, ryMax = (sh / 2) * EDGE;
    for (let y = Math.max(0, Math.floor(ccy - ryMax)); y < Math.min(H, Math.ceil(ccy + ryMax)); y++)
      for (let x = Math.max(0, Math.floor(ccx - rxMax)); x < Math.min(W, Math.ceil(ccx + rxMax)); x++) {
        const cx = x + 0.5, cy = y + 0.5;
        const rx = (sw / 2) * (cx < ccx ? TOWARD : AWAY);
        const d = Math.hypot((cx - ccx) / rx, (cy - ccy) / (sh / 2));
        if (d <= HI || (d <= HI + 0.14 && (x + y) % 2 === 0)) set(x, y, LIGHT.glowHi);
        else if (d <= LO || (d <= EDGE && (x + y) % 2 === 0)) set(x, y, LIGHT.glow);
      }
    lightsAndShadows(L, W, H, m, ox, phase, st, him, inWindow);
    // The wall switch catches a little light too: it's the way back to day, so it shouldn't vanish.
    const [wx0, wy0] = L.lightSwitch;
    for (let y = wy0 - 1; y < wy0 + SWITCH.h + 1; y++)
      for (let x = wx0 + ox - 1; x < wx0 + ox + SWITCH.w + 1; x++) {
        const i = y * W + x;
        if (x >= 0 && x < W && y >= 0 && (m[i] < 2 || m[i] === LIGHT.moon)) m[i] = 2;
      }
    for (const s of Object.values(L.spots)) {
      if (!s?.glow) continue;
      const [bx, by, bw, bh] = s.box;
      for (let y = by - 2; y < by + bh; y++)
        for (let x = bx + ox - 1; x < bx + ox + bw + 1; x++) {
          const i = y * W + x;
          if (x >= 0 && x < W && y >= 0 && (m[i] < 2 || m[i] === LIGHT.moon)) m[i] = 2;
        }
    }
  }
  if (st?.active === 'etch' && L.spots.etch) {
    const s = L.spots.etch;
    const [bx, by, bw, bh] = s.box;
    for (let y = by; y < by + bh + 2; y++) for (let x = bx + ox; x < bx + ox + bw; x++) if (m[y * W + x] < 2 || m[y * W + x] === LIGHT.moon) m[y * W + x] = 2;
  }
  return m;
}

/* ------------------------------------------------------------------ layouts */

const WIDE: Layout = {
  name: 'wide',
  w: 256,
  h: 144,
  floor: 104,
  deskY: 86,
  desk: [58, 206],
  ezzy: [95, 75],
  imac: [118, 54],
  keyboard: [112, 82],
  lamp: [136, 27],
  lightSwitch: [150, 38],
  window: [160, 8, 86, 50],
  board: [60, 11],
  cardY: 108,
  spots: {
    argyph: { at: [60 + STICKY_AT[0], 11 + STICKY_AT[1]], box: [60 + STICKY_AT[0], 11 + STICKY_AT[1], 13, 13], hit: [59 + STICKY_AT[0], 8 + STICKY_AT[1], 16, 16], tag: [66 + STICKY_AT[0], 24 + STICKY_AT[1]], drop: 3 },
    coops: { at: [110, 18], box: [110, 18, 18, 14], hit: [108, 16, 22, 18], tag: [119, 32], drop: 4 },
    mathpilot: { at: [14, 31], box: [14, 31, 7, 15], hit: [12, 28, 11, 19], tag: [17, 46], drop: 3 },
    dishwatch: { at: [40, 37], at2: [8, 65], box: [8, 37, 47, 43], hit: [4, 34, 54, 48], tag: [28, 80], drop: 4 },
    monkeyclaw: { at: [165, 37], at2: [185, 49], box: [165, 37, 33, 21], hit: [162, 32, 38, 28], tag: [174, 62], drop: 3, glow: true },
    kutta: { at: [208, 71], box: [208, 71, 47, 19], hit: [206, 66, 50, 26], tag: [231, 92], drop: 4 },
    etch: { at: [60, 64], at2: [70, 79], box: [60, 64, 27, 22], hit: [58, 60, 30, 28], tag: [76, 91], drop: 9 },
    flowe: { at: [156, 73], box: [156, 73, 8, 13], hit: [154, 68, 11, 19], tag: [160, 91], drop: 3 },
    caveira: { at: [165, 73], box: [165, 73, 16, 13], hit: [164, 66, 17, 21], tag: [172, 91], drop: 9 },
    downright: { at: [182, 75], box: [182, 75, 25, 11], hit: [181, 68, 25, 19], tag: [194, 91], drop: 3 },
    izu: { at: [108, 15], box: [108, 15, 18, 14], hit: [106, 13, 22, 18], tag: [117, 29], drop: 4 },
  },
  furniture(p, ox, st) {
    // Past the ends of the desk, for screens wide enough to see it: the door, and a bookcase.
    door(p, ox - 48, 30, WIDE.floor);
    bookcase(p, ox + 264, 36, WIDE.floor + 8);
    p.blit(F.PLANT, ox + 276, 26);
    // Kitchenette on the left: shelf, counter, green cabinet, faucet.
    shelf(p, ox + 4, 46, 54);
    p.blit(F.PLANT, ox + 25, 34);
    p.blit(F.BOOKS, ox + 4, 31);
    const cy = 80;
    p.hline(ox + 1, cy - 1, 58, k);
    p.rect(ox + 1, cy, 58, 3, C.P);
    p.hline(ox + 1, cy, 58, C.p);
    p.hline(ox + 1, cy + 3, 58, k);
    p.vline(ox + 1, cy - 1, 5, k);
    p.vline(ox + 58, cy - 1, 5, k);
    outlineRect(p, ox + 3, cy + 4, 54, 104 - cy - 3 + 5, C.g);
    p.vline(ox + 30, cy + 5, 24, k);
    for (const dx of [5, 32]) {
      outlineRect(p, ox + dx, cy + 6, 23, 19, C.G);
      p.rect(ox + dx + 2, cy + 8, 19, 15, C.g);
    }
    p.rect(ox + 26, cy + 14, 2, 4, C.m);
    p.rect(ox + 34, cy + 14, 2, 4, C.m);
    p.blit(F.FAUCET, ox + 46, cy - 9);
    // Window, lamp, desk, credenza.
    const [wx, wy, ww, wh] = WIDE.window;
    drawWindow(p, wx + ox, wy, ww, wh, st);
    p.blit(F.SUCCULENT, wx + ox + ww - 14, wy + wh - 7);
    p.vline(WIDE.lamp[0] + ox, 0, 20, k);
    p.blit(F.PENDANT, WIDE.lamp[0] + ox - 8, 19);
    desk(p, WIDE.desk[0] + ox, WIDE.desk[1] + ox, WIDE.deskY, WIDE.floor);
    const cx = 207 + ox;
    outlineRect(p, cx, 90, 48, 22, C.O);
    p.hline(cx + 1, 90, 46, C.q);
    p.hline(cx + 1, 91, 46, C.o);
    outlineRect(p, cx + 3, 94, 20, 15, C.o);
    outlineRect(p, cx + 25, 94, 20, 15, C.o);
    p.rect(cx + 20, 100, 1, 3, C.k);
    p.rect(cx + 27, 100, 1, 3, C.k);
    rug(p, 101 + ox, 106, 130, 22);
  },
};

const TALL: Layout = {
  name: 'tall',
  w: 120,
  h: 204,
  floor: 156,
  deskY: 138,
  desk: [-6, 126],
  ezzy: [7, 127],
  imac: [30, 106],
  keyboard: [24, 134],
  lamp: [63, 88],
  lightSwitch: [108, 60],
  window: [50, 6, 68, 44],
  board: [2, 4],
  cardY: 160,
  spots: {
    argyph: { at: [2 + STICKY_AT[0], 4 + STICKY_AT[1]], box: [2 + STICKY_AT[0], 4 + STICKY_AT[1], 13, 13], hit: [1 + STICKY_AT[0], 2 + STICKY_AT[1], 15, 16], tag: [8 + STICKY_AT[0], 17 + STICKY_AT[1]], drop: 3 },
    coops: { at: [25, 38], box: [25, 38, 18, 14], hit: [23, 36, 22, 18], tag: [34, 52], drop: 3 },
    monkeyclaw: { at: [54, 29], at2: [74, 41], box: [54, 29, 33, 21], hit: [52, 24, 38, 28], tag: [63, 54], drop: 3, glow: true },
    mathpilot: { at: [5, 54], box: [5, 54, 7, 15], hit: [1, 51, 15, 19], tag: [8, 69], drop: 3 },
    dishwatch: { at: [26, 60], at2: [2, 82], box: [2, 60, 39, 37], hit: [0, 57, 44, 42], tag: [13, 100], drop: 0 },
    etch: { at: [45, 78], at2: [56, 95], box: [45, 78, 27, 24], hit: [44, 74, 28, 30], tag: [73, 105], drop: 3, lamp: true },
    kutta: { at: [73, 83], box: [73, 83, 47, 19], hit: [72, 78, 48, 26], tag: [104, 105], drop: 7 },
    flowe: { at: [67, 125], box: [67, 125, 8, 13], hit: [61, 118, 15, 20], tag: [71, 143], drop: 3 },
    caveira: { at: [76, 125], box: [76, 125, 16, 13], hit: [76, 116, 17, 22], tag: [83, 143], drop: 9 },
    downright: { at: [94, 127], box: [94, 127, 25, 11], hit: [93, 118, 27, 20], tag: [106, 143], drop: 3 },
    izu: { at: [28, 37], box: [28, 37, 18, 14], hit: [26, 36, 22, 17], tag: [37, 51], drop: 1 },
  },
  furniture(p, ox, st) {
    const [wx, wy, ww, wh] = TALL.window;
    drawWindow(p, wx + ox, wy, ww, wh, st);
    p.blit(F.SUCCULENT, wx + ox + ww - 12, wy + wh - 7);
    // Left wall shelves: books and the camera up top, the dish rack below.
    shelf(p, ox + 1, 69, 42);
    p.blit(F.PLANT, ox + 13, 57);
    shelf(p, ox + 0, 97, 42);
    // The workbench shelf for the board and the tunnel.
    shelf(p, ox + 43, 102, 78);
    desk(p, TALL.desk[0] + ox, TALL.desk[1] + ox, TALL.deskY, TALL.floor);
    rug(p, 26 + ox, 159, 192, 22);
  },
};

export const LAYOUTS = { wide: WIDE, tall: TALL } as const;
