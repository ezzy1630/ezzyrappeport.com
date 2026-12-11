/**
 * The room for a terminal: a corner of it (Ezzy, the Mac, the window) as it is right now, in half-block
 * characters, 80 columns wide, with who he is underneath.
 */
import { Pix } from '../room/gfx.ts';
import { LEVELS, paletteRGB } from '../room/palette.ts';
import { desk, drawScene, drawWindow, lightMask, rug, staticState, LAYOUTS, type Layout } from '../room/scene.ts';
import type { Conditions } from '../og/conditions';
import * as F from '../room/sprites/furniture.ts';

const W = 80;
const ESC = '\x1b[';
const RESET = `${ESC}0m`;

/** The room rearranged to fit: the window behind him, the Mac, the mug. Two rows of pixels to a line of text. */
const CORNER: Layout = {
  ...LAYOUTS.wide,
  w: W,
  h: 62,
  floor: 54,
  deskY: 44,
  desk: [1, 79],
  ezzy: [10, 33],
  imac: [31, 12],
  keyboard: [26, 40],
  lamp: [49, 8],
  lightSwitch: [-40, -40],
  window: [3, 2, 36, 27],
  board: [-99, -99],
  spots: { caveira: { at: [66, 31], box: [66, 31, 16, 13], hit: [0, 0, 0, 0], tag: [0, 0] } },
  furniture(p, ox, st) {
    const [wx, wy, ww, wh] = CORNER.window;
    drawWindow(p, wx + ox, wy, ww, wh, st);
    p.blit(F.PENDANT, CORNER.lamp[0] + ox - 8, 0);
    desk(p, CORNER.desk[0] + ox, CORNER.desk[1] + ox, CORNER.deskY, CORNER.floor);
    rug(p, 16 + ox, 56, 62, 18);
  },
};

/** The picture, as lines of ▀: the top pixel is the character's color, the bottom one its background. */
export function picture(now: Conditions): string {
  const st = staticState(now.phase, ['caveira']);
  st.sun = now.sun;
  st.weather = now.weather;
  st.commit = now.commit;
  st.typed = 1e6;
  const p = new Pix(W, CORNER.h);
  drawScene(p, CORNER, st);
  const mask = lightMask(CORNER, W, now.phase, st);
  const pals = Array.from({ length: LEVELS }, (_, lv) => paletteRGB(now.phase, lv, now.sun));
  const rgb = (x: number, y: number) => pals[mask[y * W + x]][p.d[y * W + x]].join(';');
  const out: string[] = [];
  for (let y = 0; y < CORNER.h; y += 2) {
    let line = '', fg = '', bg = '';
    for (let x = 0; x < W; x++) {
      const a = rgb(x, y), b = rgb(x, y + 1);
      if (a !== fg) line += `${ESC}38;2;${(fg = a)}m`;
      if (b !== bg) line += `${ESC}48;2;${(bg = b)}m`;
      line += '▀';
    }
    out.push(line + RESET);
  }
  return out.join('\n');
}

export const bold = (s: string) => `${ESC}1m${s}${RESET}`;
export const dim = (s: string) => `${ESC}2m${s}${RESET}`;

/** Word wrap to the terminal's width, indented. */
export function block(s: string, indent = 2, cols = W): string {
  const out: string[] = [];
  let line = '';
  for (const word of s.split(/\s+/)) {
    if (line && line.length + 1 + word.length > cols - indent * 2) (out.push(line), (line = word));
    else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  return out.map((l) => ' '.repeat(indent) + l).join('\n');
}
