import { C, KEYS } from './palette.ts';

/** A palette-indexed sprite. 0 is transparent. */
export interface Sprite {
  w: number;
  h: number;
  d: Uint8Array;
}

/** Parses a grid of palette keys. Throws on ragged rows or unknown keys, so a typo fails the build. */
export function grid(rows: readonly string[]): Sprite {
  const h = rows.length;
  // Rows may omit trailing transparency; they are right-padded to the widest row.
  const w = Math.max(...rows.map((r) => r.length));
  rows = rows.map((r) => r.padEnd(w, "."));
  const d = new Uint8Array(w * h);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`sprite row ${y} is ${row.length} wide, expected ${w}: "${row}"`);
    for (let x = 0; x < w; x++) {
      const i = KEYS.indexOf(row[x]);
      if (i < 0) throw new Error(`unknown palette key "${row[x]}" in row ${y}`);
      d[y * w + x] = i;
    }
  });
  return { w, h, d };
}

/** Swaps keys in a sprite, e.g. recolor({ y: 'm' }). */
export function recolor(s: Sprite, map: Record<string, string>): Sprite {
  const m = new Uint8Array(KEYS.length).map((_, i) => i);
  for (const [a, b] of Object.entries(map)) m[C[a]] = C[b];
  return { w: s.w, h: s.h, d: s.d.map((v) => m[v]) };
}

/** An indexed framebuffer with the few primitives the room needs. */
export class Pix {
  w: number;
  h: number;
  d: Uint8Array;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.d = new Uint8Array(w * h);
  }
  px(x: number, y: number, c: number) {
    x |= 0;
    y |= 0;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h && c) this.d[y * this.w + x] = c;
  }
  get(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0;
  }
  rect(x: number, y: number, w: number, h: number, c: number) {
    if (!c || !(w > 0 && h > 0)) return;
    const right = x + Math.ceil(w);
    const bottom = y + Math.ceil(h);
    // Keep px()'s per-coordinate truncation and wrapping for non-grid input.
    if (x !== (x | 0) || y !== (y | 0) || right > 0x80000000 || bottom > 0x80000000) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
      return;
    }
    const left = Math.max(0, x);
    const end = Math.min(this.w, right);
    if (left >= end) return;
    const endY = Math.min(this.h, bottom);
    for (let row = Math.max(0, y); row < endY; row++) {
      const offset = row * this.w;
      this.d.fill(c, offset + left, offset + end);
    }
  }
  hline(x: number, y: number, w: number, c: number) {
    this.rect(x, y, w, 1, c);
  }
  vline(x: number, y: number, h: number, c: number) {
    this.rect(x, y, 1, h, c);
  }
  /** Draws a sprite. `flip` mirrors it horizontally; `clipH` draws only the bottom rows (for pop-in). */
  blit(s: Sprite, x: number, y: number, flip = false, clipTop = 0) {
    for (let j = clipTop; j < s.h; j++)
      for (let i = 0; i < s.w; i++) {
        const v = s.d[j * s.w + (flip ? s.w - 1 - i : i)];
        if (v) this.px(x + i, y + j, v);
      }
  }
  /** Draws a sprite squashed or stretched vertically around its bottom edge (for drop/pop). */
  blitScaled(s: Sprite, x: number, y: number, sx: number, sy: number) {
    const w = Math.max(1, Math.round(s.w * sx));
    const h = Math.max(1, Math.round(s.h * sy));
    const ox = x + Math.round((s.w - w) / 2);
    const oy = y + s.h - h;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const v = s.d[Math.min(s.h - 1, Math.floor((j * s.h) / h)) * s.w + Math.min(s.w - 1, Math.floor((i * s.w) / w))];
        if (v) this.px(ox + i, oy + j, v);
      }
  }
}
