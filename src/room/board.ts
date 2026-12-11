/**
 * The corkboard on the wall: the guestbook. Visitors draw a 12×12 note (src/room/guestbook.ts); the newest
 * approved ones hang here at full size. Argyph's terminal sticky keeps its own place (a project, drawn with
 * the other objects).
 */
import type { Pix } from './gfx.ts';
import { C, KEYS } from './palette.ts';

export const NOTE = 12;
export const BOARD = { w: 44, h: 31 } as const;
/** What a note can be drawn in: palette keys, and '.' for bare paper. */
export const INKS = 'kmcroyngGbBDz';
export const NOTE_RE = new RegExp(`^[.${INKS}]{${NOTE * NOTE}}$`);

/** The board's six places, left to right, top to bottom: [x, y] from its corner. The third is Argyph's. */
const place = (i: number) => [3 + (i % 3) * 13, 3 + Math.floor(i / 3) * 13] as const;
export const STICKY_AT = place(2);
/** How many visitors' notes it holds: the first place is always a blank one to draw on. */
export const HANGING = 4;

/** A drawing's text (144 keys) as palette indices; anything malformed is a blank note. */
export function notePixels(px: string): Uint8Array {
  const out = new Uint8Array(NOTE * NOTE).fill(C.p);
  if (NOTE_RE.test(px)) for (let i = 0; i < px.length; i++) if (px[i] !== '.') out[i] = KEYS.indexOf(px[i]);
  return out;
}

export function drawNote(p: Pix, x: number, y: number, px: Uint8Array) {
  p.hline(x + 1, y + NOTE, NOTE, C.n);
  p.vline(x + NOTE, y + 1, NOTE, C.n);
  for (let j = 0; j < NOTE; j++) for (let i = 0; i < NOTE; i++) p.px(x + i, y + j, px[j * NOTE + i]);
}

/** Index cards, for a board with nobody's notes on it yet: lines of "writing", pinned. */
function card(p: Pix, x: number, y: number, seed: number) {
  p.hline(x + 1, y + 10, 11, C.n);
  p.rect(x, y + 1, 12, 9, C.p);
  for (let j = 0; j < 3; j++) p.hline(x + 1, y + 4 + j * 2, 10 - ((seed * 5 + j * 3) % 5), C.P);
  p.px(x + 5, y + 2, seed % 2 ? C.r : C.B);
}

/** `notes` is undefined until the guestbook is known to be open; then it's the newest few. */
export function drawBoard(p: Pix, x: number, y: number, notes: readonly Uint8Array[] | undefined, lit: boolean) {
  const { w, h } = BOARD;
  p.rect(x, y, w, h, C.k);
  p.rect(x + 1, y + 1, w - 2, h - 2, C.O);
  p.hline(x + 1, y + h - 2, w - 2, C.q);
  p.vline(x + w - 2, y + 1, h - 2, C.q);
  for (let j = 2; j < h - 2; j++) for (let i = 2; i < w - 2; i++) p.px(x + i, y + j, (i * 7 + j * 5 + ((i * j) % 3)) % 4 < 2 ? C.q : C.o);
  for (let i = 0; i < 6; i++) {
    if (i === 2) continue;
    const [dx, dy] = place(i);
    const X = x + dx, Y = y + dy;
    if (i === 0 && notes) {
      // A blank one, with a pencil: yours.
      const lift = lit ? 1 : 0;
      p.hline(X + 1, Y + 11, 11, C.n);
      p.rect(X, Y - lift, 12, 11, lit ? C.L : C.p);
      p.px(X + 5, Y - lift, C.r);
      p.px(X + 6, Y - lift, C.r);
      for (let k = 0; k < 5; k++) (p.px(X + 3 + k, Y + 8 - k - lift, C.y), p.px(X + 4 + k, Y + 8 - k - lift, C.k));
      p.px(X + 2, Y + 9 - lift, C.k);
      p.px(X + 8, Y + 3 - lift, C.r);
      p.px(X + 8, Y + 2 - lift, C.r);
      continue;
    }
    const n = i < 2 ? i - 1 : i - 2;
    const note = notes?.[n];
    if (note) drawNote(p, X, Y, note);
    else card(p, X, Y, i);
  }
}
