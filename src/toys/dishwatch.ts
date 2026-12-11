/**
 * Dish Watch's page opens on its camera's view of the sink, in pixels. Arms reach in and leave dishes; each one
 * is spotted, named and put on the clock; left too long, it's late. Press a dish and it gets washed and racked.
 * The names, the two-hour limit and the colors are the real app's; nothing in it is real footage.
 */
import { Pix } from '../room/gfx.ts';
import { C } from '../room/palette.ts';
import { text } from '../room/font.ts';
import { sound } from '../lib/sound.ts';
import { EXTRA, Stage, clamp, lerp, pick, smooth, spring } from './stage.ts';

type Kind = 'plate' | 'bowl' | 'pan' | 'cup';
/** The app's own colors: waiting, late, washed, its dark panels, its text. */
const COLORS = ['#e0a548', '#ef5f55', '#4cb782', '#111316', '#e8eaed', '#919aa4', '#8b8f99', '#6d717c', '#c9ccd4', '#d9cfbd', '#c8bca6', '#efe6d6'];
const [WAIT, LATE, OKAY, PANEL, TEXT, MUTED, STEEL, STEEL_D, STEEL_L, STONE, STONE_D, STONE_L] = COLORS.map((_, i) => EXTRA + i);
/** Two hours, the real limit, go by in this many ms. */
const LIMIT = 15000;
const REACH = 620, WASH = 900, FLY = 520, SPOT = 420;
/** How big each is, in art px: on phones, and with room to spare. */
const SMALL: Record<Kind, number> = { plate: 9, bowl: 7, pan: 8, cup: 4 };
const BIG: Record<Kind, number> = { plate: 12, bowl: 10, pan: 11, cup: 5 };

interface Dish {
  kind: Kind;
  x: number;
  y: number;
  slot: number;
  /** When it was put down; when the scrubbing started; when it left for the rack. */
  t: number;
  wash: number;
  fly: number;
  late: boolean;
  tint: number;
}
interface Arm {
  x: number;
  y: number;
  t: number;
  kind: Kind;
  slot: number;
  sleeve: number;
  /** Here to wash one of these instead of leaving one. */
  wash?: Dish;
  done: boolean;
}

export function mountDishwatch(root: HTMLElement) {
  const tally = root.querySelector<HTMLElement>('[data-tally]')!;
  const say = root.querySelector<HTMLElement>('[data-say]')!;
  const washAll = root.querySelector<HTMLButtonElement>('[data-wash]')!;
  let W = 1, H = 1, R = SMALL;
  let dishes: Dish[] = [];
  let arm: Arm | null = null;
  let next = 900, washed = 0, racked = 4, scrubbed = 0;
  let big = { x: 0, y: 0, w: 0, h: 0 }, small = big, rack = big;
  let slots: [number, number][] = [];
  const bubbles: { x: number; y: number; vx: number; vy: number; t: number; r: number }[] = [];
  const last: Kind[] = [];

  const stage = new Stage(root, {
    colors: COLORS,
    cell: [3, 4],
    layout(w, h) {
      W = w;
      H = h;
      const tight = w < 180;
      R = tight ? SMALL : BIG;
      const top = Math.round(h * (tight ? 0.26 : 0.28));
      const bw = Math.round(w * (tight ? 0.36 : 0.3)), bh = Math.round(h * 0.54);
      big = { x: Math.round(w * (tight ? 0.05 : 0.17)), y: top + 8, w: bw, h: bh };
      small = { x: big.x + bw + 4, y: top + 8, w: Math.round(bw * 0.7), h: bh };
      const rx = small.x + small.w + (tight ? 6 : 12);
      rack = { x: rx, y: top + 10, w: Math.min(tight ? 34 : 56, w - rx - 4), h: bh - 8 };
      const spots = (b: typeof big, list: [number, number][]) => list.map(([a, c]): [number, number] => [Math.round(b.x + b.w * a), Math.round(b.y + b.h * c)]);
      slots = [...spots(big, tight ? [[0.26, 0.3], [0.74, 0.78], [0.75, 0.31], [0.25, 0.79]] : [[0.22, 0.32], [0.5, 0.7], [0.79, 0.34], [0.2, 0.76]]), ...spots(small, tight ? [[0.5, 0.3], [0.5, 0.79]] : [[0.5, 0.3], [0.5, 0.76]])];
      // Where there's counter to spare, a couple get left on that too.
      if (!tight) slots.push([Math.round(big.x / 2), big.y + Math.round(bh * 0.3)], [Math.round(big.x / 2), big.y + Math.round(bh * 0.78)]);
      for (const d of dishes) [d.x, d.y] = slots[d.slot % slots.length];
      arm = null;
      if (!dishes.length) {
        // It never opens on an empty sink; that's the whole problem.
        put('plate', 0, -5200);
        put('bowl', 4, -1800);
      }
    },
    step,
    draw,
    press(x, y) {
      const d = find(x, y);
      if (d) scrub(d);
    },
    hot: (x, y) => !!find(x, y),
  });

  const find = (x: number, y: number) =>
    dishes.filter((d) => !d.wash && Math.hypot(d.x - x, d.y - y) < R[d.kind] + 5).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  const out = () => dishes.filter((d) => !d.wash);

  function put(kind: Kind, slot: number, ago = 0) {
    const [x, y] = slots[slot];
    dishes.push({ kind, x, y, slot, t: stage.now + ago, wash: 0, fly: 0, late: false, tint: pick([C.p, C.p, C.b, C.W]) });
    report();
  }
  function scrub(d: Dish) {
    if (d.wash) return;
    d.wash = stage.now;
    scrubbed++;
    sound.tick();
    report();
  }
  washAll.addEventListener('click', () => {
    const d = out().sort((a, b) => a.t - b.t)[0];
    if (d) scrub(d);
    stage.refresh();
  });

  function report(line?: string) {
    const n = out().length, late = out().filter((d) => d.late).length;
    tally.textContent = `${n} out${late ? `, ${late} late` : ''} · ${washed} washed`;
    washAll.disabled = !n;
    const now = line ?? (!n ? 'Clean sink. It won’t last.' : late ? 'Two hours are up.' : scrubbed ? '' : 'Tap a dish to wash it.');
    if (now && say.textContent !== now) say.textContent = now;
  }

  function step(dt: number) {
    const now = stage.now;
    if (arm) {
      const a = arm, e = now - a.t;
      if (!a.done && e > REACH) {
        a.done = true;
        if (a.wash) scrub(a.wash), report('Somebody washed one. It happens.');
        else {
          put(a.kind, a.slot);
          sound.set();
        }
      }
      if (e > REACH * 2.1) arm = null;
    } else if ((next -= dt) <= 0) {
      const free = slots.map((_, i) => i).filter((i) => !dishes.some((d) => d.slot === i));
      const n = out().length;
      if (free.length && n < Math.min(6, slots.length)) {
        const slot = pick(free);
        const roomy = slot < 4;
        let kind: Kind;
        do kind = pick(roomy ? (['plate', 'bowl', 'pan', 'cup'] as const) : (['plate', 'bowl', 'cup'] as const));
        while (kind === last[0]);
        last[0] = kind;
        reach(slot, kind);
        next = 1600 + n * 900;
      } else {
        // Full. Eventually somebody gives in.
        const d = pick(out().filter((d) => d.late));
        if (d) reach(d.slot, d.kind, d);
        next = 5200;
      }
    }
    for (const d of dishes) {
      if (!d.wash && !d.late && now - d.t > LIMIT) {
        d.late = true;
        sound.clang();
        report();
      }
      if (d.wash && !d.fly) {
        if (Math.random() < dt / 45) bubbles.push({ x: d.x + (Math.random() - 0.5) * R[d.kind] * 2, y: d.y + (Math.random() - 0.5) * R[d.kind], vx: (Math.random() - 0.5) * 0.012, vy: -0.012 - Math.random() * 0.016, t: now, r: Math.random() < 0.4 ? 2 : 1 });
        if (now - d.wash > WASH) {
          d.fly = now;
          washed++;
          sound.bell();
          report();
        }
      }
    }
    dishes = dishes.filter((d) => {
      if (!d.fly || now - d.fly < FLY) return true;
      racked++;
      sound.set();
      return false;
    });
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (now - b.t > 900) bubbles.splice(i, 1);
    }
  }
  function reach(slot: number, kind: Kind, wash?: Dish) {
    const [x, y] = slots[slot];
    arm = { x, y, t: stage.now, kind, slot, sleeve: pick([C.r, C.D, C.G, C.y]), wash, done: false };
  }

  /* ---------------------------------------------------------------- drawing */

  function disc(p: Pix, x: number, y: number, r: number, c: number) {
    for (let j = -r; j <= r; j++) {
      const n = Math.round(Math.sqrt(r * r + r * 0.8 - j * j));
      p.hline(x - n, y + j, n * 2 + 1, c);
    }
  }
  function dish(p: Pix, kind: Kind, x: number, y: number, clean: boolean, tint: number) {
    x = Math.round(x);
    y = Math.round(y);
    const r = R[kind];
    if (kind === 'pan') {
      p.rect(x + r - 1, y - 2, 11, 5, C.k);
      p.rect(x + r, y - 1, 9, 3, C.n);
      p.hline(x + r, y - 1, 9, C.O);
    }
    if (kind === 'cup') (p.rect(x + 3, y - 2, 5, 5, C.k), p.rect(x + 4, y - 1, 3, 3, STEEL));
    disc(p, x, y, r, C.k);
    const rim = kind === 'pan' ? C.K : kind === 'bowl' ? C.B : kind === 'cup' ? C.r : tint;
    disc(p, x, y, r - 1, rim);
    if (kind === 'plate') {
      disc(p, x, y, r - 3, C.P);
      disc(p, x, y, r - 4, C.p);
    } else if (kind === 'bowl') disc(p, x, y, r - 2, C.D);
    else if (kind === 'pan') (disc(p, x, y, r - 2, C.k), disc(p, x, y, r - 3, C.K));
    else disc(p, x, y, r - 2, C.n);
    // A glint on the near-window side.
    for (let i = 0; i < Math.max(2, r - 4); i++) p.px(x + r - 3 - (i >> 1), y - r + 3 + i, kind === 'pan' ? C.m : C.L);
    if (clean) return;
    const mess: [number, number, number][] =
      kind === 'plate' ? [[-2, 1, C.r], [-1, 1, C.r], [-1, 2, C.O], [2, -1, C.o], [1, -1, C.o], [0, 3, C.g], [3, 2, C.O], [-3, -1, C.y], [-2, -2, C.y]]
      : kind === 'bowl' ? [[-1, 0, C.q], [0, 0, C.q], [1, 1, C.q], [-2, 1, C.q], [2, -1, C.o], [0, -2, C.q], [-1, 2, C.o]]
      : kind === 'pan' ? [[-2, 1, C.O], [-1, 2, C.o], [0, 1, C.O], [1, 0, C.o], [2, 2, C.O], [-3, -1, C.O], [1, -2, C.n]]
      : [];
    for (const [a, b, c] of mess) p.px(x + a, y + b, c);
  }

  function box(p: Pix, d: Dish) {
    const now = stage.now, q = now - d.t;
    if (q < 0 || d.wash) return;
    const f = spring(q / SPOT);
    const c = d.late ? (now % 700 < 420 ? LATE : C.r) : q < 240 ? TEXT : WAIT;
    const r = Math.round(lerp(R[d.kind] + 14, R[d.kind] + 2, f));
    const x0 = d.x - r, y0 = d.y - r, s = r * 2 + 1, n = 4;
    for (const [a, b, sx, sy] of [[x0, y0, 1, 1], [x0 + s - 1, y0, -1, 1], [x0, y0 + s - 1, 1, -1], [x0 + s - 1, y0 + s - 1, -1, -1]])
      for (let i = 0; i < n; i++) (p.px(a + i * sx, b, c), p.px(a, b + i * sy, c));
    if (q < SPOT) return;
    // What it is, and how much of the two hours it's had: 0:00 up to 2:00.
    const mins = Math.min(120, Math.floor((q / LIMIT) * 12) * 10);
    const clock = `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
    const label = d.late ? 'LATE' : q < 2200 ? d.kind : clock;
    const tw = label.length * 4 + 1;
    const tx = clamp(d.x - (tw >> 1), 2, W - tw - 2), ty = y0 - 8;
    p.rect(tx, ty, tw + 1, 7, d.late ? LATE : PANEL);
    text(p, label, tx + 1, ty + 1, d.late ? PANEL : WAIT);
  }

  function basin(p: Pix, b: typeof big) {
    p.rect(b.x - 1, b.y - 1, b.w + 2, b.h + 2, C.k);
    p.rect(b.x, b.y, b.w, b.h, STEEL_L);
    p.rect(b.x + 2, b.y + 2, b.w - 4, b.h - 4, STEEL_D);
    p.rect(b.x + 3, b.y + 5, b.w - 6, b.h - 8, STEEL);
    for (let x = b.x + 4; x < b.x + b.w - 4; x += 5) p.hline(x, b.y + b.h - 6, 2, STEEL_D);
    for (const [x, y] of [[b.x, b.y], [b.x + b.w - 1, b.y], [b.x, b.y + b.h - 1], [b.x + b.w - 1, b.y + b.h - 1]]) p.px(x, y, C.k);
    const cx = b.x + (b.w >> 1), cy = b.y + (b.h >> 1);
    disc(p, cx, cy, 3, STEEL_D);
    disc(p, cx, cy, 2, C.k);
    p.px(cx, cy, STEEL_D);
  }

  function draw(p: Pix) {
    const now = stage.now;
    const top = big.y - 8;
    // The wall behind, tiled; the counter; the two basins.
    p.rect(0, 0, W, top, C.W);
    for (let y = 12, row = 0; y < top; y += 7, row++) {
      p.hline(0, y, W, C.V);
      for (let x = row % 2 ? 6 : 0; x < W; x += 13) p.vline(x, y, 7, C.V);
    }
    p.rect(0, top - 2, W, 2, C.k);
    p.rect(0, top, W, H - top, STONE);
    p.hline(0, top, W, STONE_L);
    for (let i = 0; i < (W * H) / 70; i++) {
      const x = (i * 73 + ((i * i) % 31)) % W, y = top + 2 + ((i * 41 + (i % 7) * 13) % Math.max(1, H - top - 2));
      p.px(x, y, i % 3 ? STONE_D : STONE_L);
    }
    const edge = H - 7;
    p.rect(0, edge, W, 1, C.k);
    p.rect(0, edge + 1, W, H - edge, C.g);
    p.hline(0, edge + 1, W, C.G);
    basin(p, big);
    basin(p, small);
    // The tap, over the gap between them.
    const fx = small.x - 2;
    p.rect(fx - 4, top - 4, 9, 6, C.k);
    p.rect(fx - 3, top - 3, 7, 4, C.m);
    p.rect(fx - 2, top - 14, 5, 12, C.k);
    p.rect(fx - 1, top - 13, 3, 11, C.m);
    p.vline(fx + 1, top - 13, 11, C.p);
    p.rect(fx - 2, top - 1, 5, 13, C.k);
    p.rect(fx - 1, top, 3, 11, C.m);
    p.vline(fx + 1, top, 11, C.p);
    // The sponge.
    const sx = fx + 12;
    p.rect(sx, top - 1, 11, 6, C.k);
    p.rect(sx + 1, top, 9, 4, C.y);
    p.rect(sx + 1, top + 3, 9, 1, C.G);
    // Soap.
    const px = big.x + 8;
    p.rect(px, top - 9, 8, 11, C.k);
    p.rect(px + 1, top - 8, 6, 9, C.g);
    p.rect(px + 2, top - 5, 4, 4, C.p);
    p.rect(px + 2, top - 13, 4, 5, C.k);
    p.hline(px + 1, top - 13, 8, C.k);
    p.rect(px + 3, top - 12, 2, 3, C.m);
    // The rack: what's been washed, up on edge.
    const { x: rx, y: ry, w: rw, h: rh } = rack;
    p.rect(rx - 2, ry - 2, rw + 4, rh + 4, C.k);
    p.rect(rx - 1, ry - 1, rw + 2, rh + 2, C.K);
    p.rect(rx, ry, rw, rh, STEEL_D);
    for (let x = rx + 1; x < rx + rw; x += 6) (p.vline(x, ry, rh, C.m), p.px(x, ry, C.p));
    for (const y of [ry + 1, ry + (rh >> 1) - 1, ry + (rh >> 1) + 1, ry + rh - 2]) p.hline(rx, y, rw, C.m);
    const room = Math.max(1, Math.floor((rw - 4) / 6));
    const rows = 2;
    for (let i = 0; i < Math.min(racked, room * rows); i++) {
      const x = rx + 3 + (i % room) * 6, y = ry + 3 + Math.floor(i / room) * Math.floor(rh / rows);
      const ph = Math.min(Math.floor(rh / rows) - 5, 22);
      p.rect(x, y, 4, ph, C.k);
      p.rect(x + 1, y + 1, 2, ph - 2, [C.p, C.b, C.W][i % 3]);
    }

    for (const d of dishes) {
      if (d.fly) continue;
      const drop = clamp((now - d.t) / 160);
      const jig = d.wash && !stage.still ? Math.round(Math.sin((now - d.wash) / 45)) : 0;
      dish(p, d.kind, d.x + jig, d.y - Math.round((1 - drop) * 3), !!d.wash && now - d.wash > WASH * 0.6, d.tint);
      if (d.wash) {
        const a = (now - d.wash) / 110;
        const bx = Math.round(d.x + Math.cos(a) * 4), by = Math.round(d.y + Math.sin(a) * 3);
        p.rect(bx - 5, by - 3, 10, 6, C.k);
        p.rect(bx - 4, by - 2, 8, 4, C.y);
        p.rect(bx - 4, by + 1, 8, 1, C.G);
      }
    }
    for (const d of dishes) if (!d.fly && now - d.t >= 0) box(p, d);
    for (const d of dishes) {
      if (!d.fly) continue;
      const f = smooth((now - d.fly) / FLY);
      dish(p, d.kind, lerp(d.x, rx + rw / 2, f), lerp(d.y, ry + rh / 2, f) - Math.sin(f * Math.PI) * 20, true, d.tint);
    }
    for (const b of bubbles) {
      const x = Math.round(b.x), y = Math.round(b.y);
      if (b.r > 1) (p.rect(x - 1, y - 1, 3, 3, C.p), p.px(x, y, C.b));
      else p.px(x, y, C.p);
    }
    if (arm) drawArm(p, arm, now);
    header(p, now);
  }

  /** An arm in from the bottom: sleeve, hand, and whatever it's leaving. */
  function drawArm(p: Pix, a: Arm, now: number) {
    const e = now - a.t;
    const f = e < REACH ? smooth(e / REACH) : 1 - smooth((e - REACH) / (REACH * 1.1));
    const r = R[a.kind];
    const hx = Math.round(lerp(a.x + 26, a.x + 2, f)), hy = Math.round(lerp(H + 22, a.y + r - 1, f));
    if (!a.done && !a.wash) dish(p, a.kind, hx - 2, hy - r + 1, false, C.p);
    const n = H - hy + 20;
    for (let i = 0; i < n; i++) {
      const x = hx + Math.round(i * 0.3) - 4, y = hy + 5 + i;
      const sleeve = i > 9;
      const w = sleeve ? 11 : 8;
      p.hline(x - (sleeve ? 1 : 0), y, w + 1, C.k);
      p.hline(x + (sleeve ? 0 : 1), y, w - 1, sleeve ? (i === 10 ? C.p : a.sleeve) : C.f);
      if (!sleeve) p.px(x + 1, y, C.F);
    }
    p.rect(hx - 5, hy - 2, 11, 8, C.k);
    p.rect(hx - 4, hy - 1, 9, 6, C.f);
    for (const i of [-4, -1, 2]) (p.rect(hx + i, hy - 4, 3, 4, C.k), p.px(hx + i + 1, hy - 3, C.f), p.px(hx + i + 1, hy - 2, C.f));
    p.vline(hx - 4, hy, 5, C.F);
    // It's seen the hand too. Whose it is, it asks.
    if (e < REACH * 1.5) {
      const x0 = hx - 8, y0 = hy - 6;
      for (let i = 0; i < 20; i++) if ((i + Math.floor(now / 90)) % 3) (p.px(x0 + i, y0, TEXT), p.px(x0 + i, y0 + 18, TEXT), i < 18 && (p.px(x0, y0 + i, TEXT), p.px(x0 + 19, y0 + i, TEXT)));
      p.rect(x0 + 19, y0, 17, 7, PANEL);
      text(p, 'WHO?', x0 + 20, y0 + 1, TEXT);
    }
  }

  /** The strip along the top, as in the app's live view. */
  function header(p: Pix, now: number) {
    p.rect(0, 0, W, 11, PANEL);
    const on = stage.still || now % 1400 < 900;
    text(p, 'DISH WATCH', 4, 3, TEXT);
    const word = 'WATCHING';
    const x = W - 4 - word.length * 4;
    p.rect(x - 5, 4, 3, 3, on ? OKAY : MUTED);
    text(p, word, x, 3, OKAY);
  }
  report();
}
