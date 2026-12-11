/** The wind tunnel's red car, drawn for any length in cells: palette keys in a grid, nose to the left. */
import { C } from '../room/palette.ts';

type Pt = readonly [number, number];
/** Drawn on a 64 × 22 board. */
const BODY: Pt[] = [[0.6, 15], [1.6, 12.6], [7, 10.6], [19, 8.8], [26.5, 3.4], [33, 1.6], [41, 2], [53, 7.6], [60, 8], [62.6, 6.4], [63.4, 7.4], [62.8, 16.6], [60, 18.4], [3, 18.6], [1, 17.4]];
const SHINE: Pt[] = [[8, 11.6], [20, 9.8], [27.6, 4.6], [33.4, 2.7], [41, 3.1], [41, 4], [33.6, 3.7], [28.4, 5.4], [21, 10.8], [8, 12.6]];
const GLASS: Pt[][] = [[[23.6, 8.8], [28.4, 5.2], [33.2, 4.4], [33.2, 8.8]], [[35, 8.8], [35, 4.4], [40.6, 4.6], [48.4, 8.6]]];
const WHEELS: Pt[] = [[13, 17.6], [50, 17.6]];

function inside(poly: readonly Pt[], x: number, y: number) {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}

export interface Shape {
  w: number;
  h: number;
  /** Palette index per cell; 0 is air. */
  d: Uint8Array;
}

export function car(len: number): Shape {
  const s = len / 64;
  const w = Math.round(len), h = Math.round(22 * s);
  const d = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const px = (x + 0.5) / s, py = (y + 0.5) / s;
      let c = 0;
      if (inside(BODY, px, py)) c = C.r;
      if (c && py > 14.6) c = C.O;
      if (c && inside(SHINE, px, py)) c = C.q;
      if (GLASS.some((g) => inside(g, px, py))) c = C.b;
      for (const [wx, wy] of WHEELS) {
        const r = Math.hypot(px - wx, py - wy);
        if (r < 4.4) c = r < 1.5 ? C.m : C.K;
      }
      d[y * w + x] = c;
    }
  // An ink line round the outside, like everything else in the room.
  const out = d.slice();
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = d[y * w + x];
      if (c && (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1))) out[y * w + x] = C.k;
    }
  return { w, h, d: out };
}
