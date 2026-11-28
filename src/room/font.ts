import type { Pix } from './gfx.ts';

/** A 3×5 pixel font for the Mac screen and tiny labels. Text is drawn uppercase. */
const G: Record<string, string> = {
  A: '.#.#.#####.##.#', B: '##.#.###.#.###.', C: '.###..#..#...##', D: '##.#.##.##.###.', E: '####..##.#..###',
  F: '####..##.#..#..', G: '.###..#.##.#.##', H: '#.##.#####.##.#', I: '###.#..#..#.###', J: '..#..#..##.#.#.',
  K: '#.##.###.#.##.#', L: '#..#..#..#..###', M: '#.#####.##.##.#', N: '##.#.##.##.##.#', O: '.#.#.##.##.#.#.',
  P: '##.#.###.#..#..', Q: '.#.#.##.###..##', R: '##.#.###.#.##.#', S: '.###...#...###.', T: '###.#..#..#..#.',
  U: '#.##.##.##.####', V: '#.##.##.##.#.#.', W: '#.##.########.#', X: '#.##.#.#.#.##.#', Y: '#.##.#.#..#..#.',
  Z: '###..#.#.#..###', 0: '####.##.##.####', 1: '.#.##..#..#.###', 2: '##...#.#.#..###', 3: '##...#.#...###.',
  4: '#.##.####..#..#', 5: '####..##...###.', 6: '.###..####.####', 7: '###..#.#..#..#.', 8: '####.#####.####',
  9: '####.####..###.', '.': '.............#.', ',': '..........#.#..', ':': '....#.....#....', '-': '......###......',
  _: '............###', '/': '..#..#.#.#..#..', "'": '.#..#..........', '"': '#.##.#.........', '!': '.#..#..#.....#.',
  '?': '##...#.#.....#.', '#': '#.####.####.#.#', '(': '.#.#..#..#...#.', ')': '.#...#..#..#.#.', '>': '#...#...#.#.#..',
  '<': '..#.#.#...#...#', $: '.####..#..####.', '+': '....#.###.#....', '=': '...###...###...', '*': '#.#.#.#.#......',
  '&': '.#.#.#.#.#.#.##', '@': '####.##..#...##', '[': '##.#..#..#..##.', ']': '.##..#..#..#.##', '%': '#.#..#.#.#..#.#',
  '|': '.#..#..#..#..#.', '~': '...##.#.##.....',
};
// The table is written compactly; normalize every glyph to exactly 15 cells.
for (const k in G) G[k] = (G[k] + '...............').slice(0, 15);

export const GLYPH_W = 4;

export function textWidth(s: string): number {
  return s.length * GLYPH_W - 1;
}

/** Draws text; unknown characters render as spaces. Returns the x after the last glyph. */
export function text(p: Pix, s: string, x: number, y: number, c: number, maxX = Infinity): number {
  for (const ch of s.toUpperCase()) {
    if (x + 3 > maxX) break;
    const g = G[ch];
    if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '#') p.px(x + i, y + j, c);
    x += GLYPH_W;
  }
  return x;
}

/** Greedy word wrap into lines of at most `cols` characters. */
export function wrap(s: string, cols: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of s.replace(/\s+/g, ' ').trim().split(' ')) {
    let w = word;
    while (w.length > cols) {
      if (line) (out.push(line), (line = ''));
      out.push(w.slice(0, cols));
      w = w.slice(cols);
    }
    if (!line) line = w;
    else if (line.length + 1 + w.length <= cols) line += ' ' + w;
    else (out.push(line), (line = w));
  }
  if (line) out.push(line);
  return out;
}
