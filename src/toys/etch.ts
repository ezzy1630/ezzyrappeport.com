/**
 * Etch's page opens on its tournament. Three chips at a time, each a little network of wires that has to bring
 * every color out at its own pad. They're tested one wire at a time: one wrong answer and the chip is out, and
 * of the ones that are left the smallest wins and has the next round's chips made from it. Press a chip to put
 * a bug in it. The wiring really is checked; nothing here is scripted except the order.
 */
import { Pix } from '../room/gfx.ts';
import { C } from '../room/palette.ts';
import { text } from '../room/font.ts';
import { sound } from '../lib/sound.ts';
import { EXTRA, Stage, clamp, lerp, pick, smooth, spring } from './stage.ts';

const N = 5;
const COLORS = ['#e8604c', '#f2b63d', '#7cc46a', '#4fb4dc', '#b98be0', '#17211c', '#23362c', '#2f5a41', '#3d7351', '#d8b25c', '#f4e3ae', '#4a5a50', '#101814'];
const LANE = COLORS.slice(0, N).map((_, i) => EXTRA + i);
const [DIE, DIE_L, PCB, PCB_L, GOLD, GOLD_L, WIRE, DIE_D] = COLORS.slice(N).map((_, i) => EXTRA + N + i);
/** A chip's wiring: which neighbors swap in each column (the upper one's lane), left to right. */
type Net = number[];

interface Chip {
  net: Net;
  letter: string;
  /** Where each color comes out. */
  out: number[];
  /** How far the testing has got, in lanes, and when this chip arrived. */
  tested: number;
  t: number;
  /** The lane that came out wrong, or -1. */
  wrong: number;
  state: 'testing' | 'proven' | 'out' | 'won';
  /** When `state` changed. */
  since: number;
  poked: boolean;
}

/** Where lane `i` is after each column. */
const path = (net: Net, i: number): number[] => {
  const at = [i];
  for (const s of net) {
    const y = at[at.length - 1];
    at.push(y === s ? s + 1 : y === s + 1 ? s : y);
  }
  return at;
};
const ends = (net: Net) => Array.from({ length: N }, (_, i) => path(net, i).at(-1)!);
const same = (a: number[], b: number[]) => a.every((v, i) => v === b[i]);
const rnd = (n: number) => Math.floor(Math.random() * n);

/** Two swaps in a row of the same pair do nothing: the fat there is to trim. */
function trim(net: Net): Net {
  const out = net.slice();
  for (let i = 0; i + 1 < out.length; i++)
    for (let j = i + 1; j < out.length; j++) {
      if (out[j] === out[i]) return (out.splice(j, 1), out.splice(i, 1), out);
      if (Math.abs(out[j] - out[i]) === 1) break;
    }
  return out;
}
function fatten(net: Net): Net {
  const out = net.slice(), s = rnd(N - 1), i = rnd(out.length + 1);
  out.splice(i, 0, s, s);
  return out;
}
function bug(net: Net): Net {
  const out = net.slice();
  if (out.length > 3 && Math.random() < 0.5) out.splice(rnd(out.length), 1);
  else out.splice(rnd(out.length + 1), 0, rnd(N - 1));
  return out;
}

export function mountEtch(root: HTMLElement) {
  const say = root.querySelector<HTMLElement>('[data-say]')!;
  const tally = root.querySelector<HTMLElement>('[data-tally]')!;
  const poke = root.querySelector<HTMLButtonElement>('[data-poke]')!;
  let W = 1, H = 1, sp = 8, col = 5, most = 10;
  let goal: number[] = [], chips: Chip[] = [], best: Net = [], round = 1, bugs = 0;
  let phase: 'test' | 'rank' = 'test', phaseT = 0, idle = 0;
  const LANE_MS = 520;
  const sparks: { x: number; y: number; vx: number; vy: number; t: number; c: number }[] = [];

  const stage = new Stage(root, {
    colors: COLORS,
    cell: [3, 4],
    layout(w, h) {
      W = w;
      H = h;
      const tight = w < 180;
      col = tight ? 2 : 6;
      most = tight ? 8 : 10;
      sp = Math.max(6, Math.min(tight ? 9 : 14, Math.floor((h - 48) / N)));
      if (!chips.length) begin();
    },
    step,
    draw,
    press(x, y) {
      const i = chips.findIndex((_, i) => inside(i, x, y));
      if (i >= 0) sabotage(i);
    },
    hot: (x, y) => phase === 'test' && chips.some((_, i) => inside(i, x, y)),
  });
  const wide = (c: Chip) => 15 + c.net.length * col;
  const tall = () => N * sp + 5;
  const cx = (i: number) => Math.round((W * (i * 2 + 1)) / 6);
  const inside = (i: number, x: number, y: number) => Math.abs(x - cx(i)) < Math.max(22, wide(chips[i]) / 2 + 3) && Math.abs(y - mid()) < tall() / 2 + 6;
  const mid = () => Math.round(H / 2) + 1;

  function chip(net: Net, i: number, ago = 0): Chip {
    return { net, letter: 'ABC'[i], out: ends(net), tested: 0, t: stage.now - ago + i * 130, wrong: -1, state: 'testing', since: stage.now, poked: false };
  }
  /** A new thing to build: an order for the colors to come out in, and a long-winded first try at it. */
  function begin() {
    do {
      best = Array.from({ length: 5 }, () => rnd(N - 1));
      for (let i = 0; i < 8; i++) best = trim(best);
    } while (best.length < 4 || best.length > most - 2);
    goal = ends(best);
    while (best.length + 2 <= most && best.length < 8) best = fatten(best);
    round = 1;
    breed();
  }
  function breed() {
    const kids: Net[] = [best];
    while (kids.length < 3) {
      const r = Math.random();
      const k = r < 0.45 ? trim(best) : r < 0.75 ? bug(best) : bug(trim(best));
      if (k.length <= most) kids.push(k);
    }
    chips = kids.map((k, i) => chip(k, i));
    phase = 'test';
    phaseT = stage.now;
    idle = 0;
    tally.textContent = `Round ${round} · ${bugs} ${bugs === 1 ? 'bug' : 'bugs'} found`;
    tell(bugs || round > 1 ? 'Three chips. Every wire gets tested.' : 'Tap a chip to slip a bug in.');
  }
  const tell = (line: string) => {
    if (say.textContent !== line) say.textContent = line;
  };
  function sabotage(i: number) {
    const c = chips[i];
    if (phase !== 'test' || c.state === 'out') return;
    let net = c.net;
    for (let n = 0; n < 30 && same(ends(net), goal); n++) net = bug(c.net);
    
    Object.assign(c, { net, out: ends(net), tested: 0, t: stage.now, state: 'testing', poked: true, since: stage.now });
    spray(cx(i), mid(), 12, [C.X, C.y]);
    sound.crack();
    tell('You slipped a bug in. Let’s see if it gets past.');
    idle = 0;
  }
  poke.addEventListener('click', () => {
    const ok = chips.map((c, i) => [c, i] as const).filter(([c]) => c.state !== 'out' && !c.poked);
    if (ok.length) sabotage(pick(ok)[1]);
    stage.refresh();
  });
  function spray(x: number, y: number, n: number, cs: number[]) {
    for (let i = 0; i < n; i++) sparks.push({ x, y, vx: (Math.random() - 0.5) * 0.14, vy: (Math.random() - 0.7) * 0.1, t: stage.now, c: cs[i % cs.length] });
  }

  function step(dt: number) {
    const now = stage.now;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 0.00022 * dt;
      if (now - s.t > 700) sparks.splice(i, 1);
    }
    if (phase === 'test') {
      for (const [i, c] of chips.entries()) {
        if (c.state !== 'testing' || now < c.t + 500) continue;
        const was = Math.floor(c.tested);
        c.tested += dt / LANE_MS;
        if (Math.floor(c.tested) === was) continue;
        // One more color has come out the far end.
        if (c.out[was] !== goal[was]) {
          Object.assign(c, { state: 'out', wrong: was, since: now });
          bugs++;
          const [x, y] = pad(i, c.out[was]);
          spray(x, y, 16, [C.X, C.r, C.y]);
          sound.clang();
          tally.textContent = `Round ${round} · ${bugs} ${bugs === 1 ? 'bug' : 'bugs'} found`;
          tell(c.poked ? `It found your bug. ${c.letter} is out.` : `Wrong answer. ${c.letter} is out, however small it is.`);
        } else if (c.tested >= N) {
          Object.assign(c, { state: 'proven', since: now });
          sound.set();
        } else sound.tick();
      }
      if (chips.every((c) => c.state !== 'testing')) {
        if (!idle) idle = now;
        else if (now - idle > 700) {
          const ok = chips.filter((c) => c.state === 'proven').sort((a, b) => a.net.length - b.net.length);
          phase = 'rank';
          phaseT = now;
          if (ok[0]) {
            ok[0].state = 'won';
            ok[0].since = now;
            best = ok[0].net;
            sound.bell();
            tell(ok.length > 1 && ok[0].net.length < ok[1].net.length ? `${ok[0].letter} wins: right, and the smallest.` : `${ok[0].letter} goes through.`);
          } else tell('All three failed. Back to the last good one.');
        }
      }
    } else if (now - phaseT > 1900) {
      round++;
      // As small as it gets: on to the next thing.
      let t = best;
      for (let i = 0; i < 8; i++) t = trim(t);
      if (t.length === best.length && round > 3) begin();
      else breed();
    }
  }

  /** Where output pad `lane` of chip `i` is. */
  function pad(i: number, lane: number): [number, number] {
    return [cx(i) + Math.round(wide(chips[i]) / 2) + 1, laneY(lane)];
  }
  const laneY = (lane: number) => mid() - Math.round(((N - 1) / 2 - lane) * sp);

  /* ---------------------------------------------------------------- drawing */

  function draw(p: Pix) {
    const now = stage.now;
    p.rect(0, 0, W, H, PCB);
    // The board: traces running off every which way, and a few vias.
    for (let y = 5; y < H; y += 9) {
      const off = (y * 37) % 23;
      for (let x = -off; x < W; x += 46) {
        p.hline(x, y, 22, PCB_L);
        for (let i = 0; i < 5; i++) p.px(x + 22 + i, y + i, PCB_L);
        p.hline(x + 27, y + 5, 12, PCB_L);
        p.rect(x + 39, y + 4, 3, 3, PCB_L);
        p.px(x + 40, y + 5, PCB);
      }
    }
    for (const [i, c] of chips.entries()) die(p, c, i, now);
    for (const s of sparks) (p.px(Math.round(s.x), Math.round(s.y), s.c), p.px(Math.round(s.x) + 1, Math.round(s.y), s.c));
    // What's going on, on a sign at the top.
    const sign = phase === 'test' ? 'WHICH ONE IS WIRED RIGHT?' : chips.some((c) => c.state === 'won') ? 'THE SMALLEST THAT WORKS' : 'NONE OF THEM';
    const sw = sign.length * 4 + 5, sx = (W - sw) >> 1, sy = Math.max(4, Math.round((mid() - tall() / 2) / 2) - 6);
    p.rect(sx, sy, sw, 11, C.k);
    p.rect(sx + 1, sy + 1, sw - 2, 9, phase === 'test' ? C.p : GOLD_L);
    text(p, sign, sx + 3, sy + 3, C.k);
  }

  function die(p: Pix, c: Chip, i: number, now: number) {
    const w = wide(c), h = tall();
    const age = now - c.t;
    let x = cx(i), y = mid();
    // In from above; out, if it lost, off the bottom.
    if (age < 420) y = Math.round(lerp(-h, y, stage.still ? 1 : spring(age / 420)));
    const leaving = phase === 'rank' && c.state !== 'won' ? clamp((now - phaseT - 900) / 500) : 0;
    y += Math.round(leaving * leaving * (H * 0.9));
    if (phase === 'rank' && c.state === 'won') x = Math.round(lerp(x, cx(0), smooth((now - phaseT - 1300) / 800)));
    const dead = c.state === 'out', won = c.state === 'won';
    if (dead && now - c.since < 300 && !stage.still) x += Math.floor((now - c.since) / 40) % 2 ? 1 : -1;
    const x0 = x - Math.round(w / 2), y0 = y - Math.round(h / 2);
    // Legs, package, die.
    for (let n = 0; n < N; n++) {
      const ly = y + laneY(n) - mid();
      p.rect(x0 - 5, ly - 1, 6, 3, C.k);
      p.hline(x0 - 4, ly, 5, GOLD);
      p.rect(x0 + w - 1, ly - 1, 6, 3, C.k);
      p.hline(x0 + w - 1, ly, 5, GOLD);
    }
    if (won) (p.rect(x0 - 2, y0 - 2, w + 4, h + 4, now % 400 < 200 ? GOLD_L : GOLD));
    p.rect(x0, y0, w, h, C.k);
    p.rect(x0 + 1, y0 + 1, w - 2, h - 2, dead ? DIE_D : DIE);
    p.hline(x0 + 1, y0 + 1, w - 2, dead ? DIE : DIE_L);
    p.px(x0 + 3, y0 + 3, WIRE);

    // The wiring. Lanes that have been tested stay lit in their color, up to wherever the signal has got.
    const a = x0 + 6;
    const colX = (n: number) => a + n * col;
    for (let pass = 0; pass < 2; pass++)
      for (let lane = 0; lane < N; lane++) {
        const ys = path(c.net, lane).map((l) => y + laneY(l) - mid());
        const run = clamp(c.tested - lane);
        const lit = pass ? run * (c.net.length * col + 4) : 0;
        if (pass && !lit) continue;
        const bad = dead && c.wrong === lane;
        const color = pass ? (dead && !bad ? WIRE : bad ? (now % 260 < 130 ? C.X : C.r) : LANE[lane]) : WIRE;
        const dot = (px: number, py: number) => {
          if (!pass || px - x0 <= lit + 4) p.px(px, py, color);
        };
        for (let px = x0 + 2; px < a; px++) dot(px, ys[0]);
        for (let n = 0; n < c.net.length; n++)
          for (let s = 0; s < col; s++) {
            const f = col > 1 ? s / col : 0;
            const from = ys[n], to = ys[n + 1];
            const y1 = Math.round(lerp(from, to, f)), y2 = Math.round(lerp(from, to, (s + 1) / col));
            for (let q = Math.min(y1, y2); q <= Math.max(y1, y2); q++) dot(colX(n) + s, q);
          }
        for (let px = colX(c.net.length); px < x0 + w - 2; px++) dot(px, ys.at(-1)!);
        // The signal itself.
        if (pass && run > 0 && run < 1) {
          const hx = x0 + 2 + lit, n = clamp(Math.floor((hx - a) / col), 0, c.net.length - 1);
          const f = clamp((hx - colX(n)) / col);
          const hy = hx < a ? ys[0] : Math.round(lerp(ys[n], ys[n + 1], f));
          p.rect(Math.round(hx) - 1, hy - 1, 3, 3, C.L);
        }
      }
    // The pads: what goes in on the left, and what should come out on the right.
    for (let n = 0; n < N; n++) {
      const ly = y + laneY(n) - mid();
      p.rect(x0 - 6, ly - 2, 4, 5, C.k);
      p.rect(x0 - 5, ly - 1, 2, 3, LANE[n]);
      const want = goal.indexOf(n);
      const bad = dead && c.out[c.wrong] === n;
      p.rect(x0 + w + 2, ly - 2, 4, 5, bad ? C.X : C.k);
      p.rect(x0 + w + 3, ly - 1, 2, 3, LANE[want]);
    }
    if (dead) {
      // A crack, corner to corner.
      let kx = x0 + w - 4;
      for (let ky = y0 + 1; ky < y0 + h - 1; ky++) {
        kx += [-1, 0, -1, 1, 0, -1][(ky * 7) % 6] * (w > 34 ? 1 : ky % 2);
        kx = clamp(kx, x0 + 2, x0 + w - 3);
        p.px(kx, ky, C.k);
        p.px(kx + 1, ky, DIE_L);
      }
    }
    if (leaving || age < 420) return;
    const [word, color] = dead ? ['BUG', C.X] : won ? ['WINS', GOLD_L] : c.state === 'proven' ? ['PROVEN', LANE[2]] : ['TESTING', C.W];
    const label = `${c.letter} ${word}`;
    const tw = label.length * 4 + 3;
    const ly = y0 + h + 5;
    p.rect(x - (tw >> 1), ly, tw + 1, 9, C.k);
    text(p, label, x - (tw >> 1) + 2, ly + 2, color);
  }
}
