/**
 * Izu's page opens on main as a train. Agents each build a car in a shed of their own, and a car only couples
 * if its hook fits the train as it is now: if somebody else's car got there first, it may not any more. With
 * Izu the car is checked against the real train at the gate, and sent back to be redone if it doesn't fit.
 * Without, it's coupled anyway, and main comes off the rails.
 */
import { Pix, grid } from '../room/gfx.ts';
import { C } from '../room/palette.ts';
import { text } from '../room/font.ts';
import { sound } from '../lib/sound.ts';
import { Stage, clamp, lerp, pick, smooth, spring } from './stage.ts';

interface Car {
  /** The agent that built it: its color. */
  by: number;
  /** The hooks on its left and right ends: 0, 1 or 2. They have to match to couple. */
  left: number;
  right: number;
}
type Where = 'shed' | 'belt' | 'down' | 'road' | 'gate' | 'join' | 'back' | 'crash';
interface Job {
  car: Car;
  where: Where;
  /** When it got there, and how long building takes. */
  t: number;
  build: number;
  x: number;
  y: number;
  fx: number;
  fy: number;
  ok: boolean;
  tries: number;
}

const CW = 22, CH = 13, GAP = 5;
const HOOKS = [C.r, C.y, C.B];
const BODY = [C.o, C.g, C.b, C.z];
const BODY_D = [C.O, C.G, C.B, C.F];
const ROBOT = grid([
  '....k....',
  '....y....',
  '.kkkkkkk.',
  '.kmmmmmk.',
  '.kmEmEmk.',
  '.kmmmmmk.',
  '.kkkkkkk.',
  'kmkPPPkmk',
  'k.kPPPk.k',
  '..kkkkk..',
  '..kk.kk..',
]);
const ENGINE = grid([
  '......kkkk..........',
  '......kKKk...kkkkkkk',
  '......kkkk...kRRRRRk'.replaceAll('R', 'D'),
  '..kk...kk....kDbbbDk',
  '..kyk.kkkkkkkkDbbbDk',
  '.kkkkkrrrrrrrkDDDDDk',
  '.krrrrrrrrrrrkrrrrrk',
  '.krqrrrrrrrrrkrrrrrk',
  'kkrrrrrrrrrrrkrrrrrk',
  'kkOOOOOOOOOOOkOOOOOk',
  'kkkkkkkkkkkkkkkkkkkk',
  '.kkKKkkKKkkkkkKKKkk.',
  '..kKmkkKmkkkkkKmKk..',
  '...kk..kk.....kkk...',
]);

export function mountIzu(root: HTMLElement) {
  const say = root.querySelector<HTMLElement>('[data-say]')!;
  const tally = root.querySelector<HTMLElement>('[data-tally]')!;
  const flip = root.querySelector<HTMLButtonElement>('[data-flip]')!;
  let W = 1, H = 1, rail = 0, belt = 0, gate = 0, sheds: { x: number; y: number; w: number; h: number }[] = [];
  let train: Car[] = [{ by: 2, left: 0, right: 1 }];
  /** The train slides left as it grows: px still to go. */
  let slide = 0;
  let jobs: Job[] = [];
  let checks = true;
  let landed = 0, caught = 0, broke = 0, crash = -9999, shake = -9999, bump = -9999, hush = 0;
  const bits: { x: number; y: number; vx: number; vy: number; t: number; c: number; life: number }[] = [];

  const tail = () => train[train.length - 1].right;
  const stage = new Stage(root, {
    cell: [3, 4],
    layout(w, h) {
      W = w;
      H = h;
      rail = h - 11;
      const n = w < 180 ? 3 : 4;
      const sh = Math.min(38, Math.round(h * 0.36));
      const sw = Math.min(48, Math.floor((w - 8) / n) - 4);
      const x0 = Math.round((w - n * (sw + 4) + 4) / 2);
      sheds = Array.from({ length: n }, (_, i) => ({ x: x0 + i * (sw + 4), y: 8, w: sw, h: sh }));
      belt = 8 + sh + 3;
      gate = Math.round(w * (w < 180 ? 0.46 : 0.5));
      jobs = jobs.slice(0, n);
      while (jobs.length < n) jobs.push(fresh(jobs.length, 900 + jobs.length * 1300));
      for (const j of jobs) if (j.where !== 'shed') shed(j);
      for (const [i, j] of jobs.entries()) home(j, i);
    },
    step,
    draw,
    press(x, y) {
      const i = sheds.findIndex((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
      const j = jobs[i];
      if (!j || j.where !== 'shed') return;
      // Hurry up.
      j.t -= j.build;
      sound.set();
    },
    hot: (x, y) => sheds.some((s, i) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h && jobs[i]?.where === 'shed'),
  });

  function fresh(by: number, build: number): Job {
    // Started from main as it is right now.
    const left = tail();
    return { car: { by, left, right: Math.random() < 0.35 ? left : pick([0, 1, 2]) }, where: 'shed', t: stage?.now ?? 0, build, x: 0, y: 0, fx: 0, fy: 0, ok: true, tries: 0 };
  }
  function home(j: Job, i: number) {
    const s = sheds[i];
    if (j.where !== 'shed') return;
    j.x = s.x + Math.round((s.w - CW) / 2) + 5;
    j.y = s.y + s.h - CH - 1;
  }
  function shed(j: Job) {
    j.where = 'shed';
    j.t = stage.now;
    home(j, jobs.indexOf(j));
  }
  const to = (j: Job, where: Where) => ((j.where = where), (j.t = stage.now), (j.fx = j.x), (j.fy = j.y));
  function puff(x: number, y: number, n: number, cs: number[], k = 1) {
    for (let i = 0; i < n; i++) bits.push({ x, y, vx: (Math.random() - 0.5) * 0.08 * k, vy: -(0.01 + Math.random() * 0.05) * k, t: stage.now, c: cs[i % cs.length], life: 500 + Math.random() * 400 });
  }
  const tell = (line: string, ms = 1600) => {
    if (say.textContent !== line) say.textContent = line;
    hush = stage.now + ms;
  };
  const count = () => {
    tally.textContent = checks ? `${landed} landed · ${caught} caught` : `${landed} landed · broke ${broke}×`;
  };

  const roadY = () => rail - CH - 3;
  function step(dt: number) {
    const now = stage.now;
    slide = slide > 0.2 ? slide * Math.exp(-dt / 160) : 0;
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.c !== C.p) b.vy += 0.00011 * dt;
      if (now - b.t > b.life) bits.splice(i, 1);
    }
    if (hush && now > hush) ((hush = 0), tell(checks ? 'Each car is checked against main before it couples.' : 'No check. Whatever arrives gets coupled.', 0), (hush = 0));
    const crashed = now - crash < 2600;
    // Only one car is past the lift at a time.
    const busy = jobs.some((j) => ['down', 'road', 'gate', 'join', 'crash'].includes(j.where));
    const queue = jobs.filter((j) => j.where === 'belt').sort((a, b) => b.tries - a.tries || b.x - a.x);
    const lift = W - CW - 4;
    for (const [i, j] of jobs.entries()) {
      const e = now - j.t;
      if (j.where === 'shed') {
        home(j, i);
        if (Math.random() < dt / 260) puff(j.x + Math.random() * CW, j.y + 3, 1, [C.y, C.L]);
        if (e > j.build && queue.length < 2 && !jobs.some((o) => o !== j && o.where === 'belt' && Math.abs(o.x - j.x) < CW + 6)) {
          to(j, 'belt');
          j.fy = j.y;
        }
      } else if (j.where === 'belt') {
        j.y = Math.min(belt - CH - 1 + 3, j.y + dt * 0.05);
        const ahead = jobs.filter((o) => o !== j && o.where === 'belt' && o.x > j.x).reduce((m, o) => Math.min(m, o.x - CW - 6), lift);
        j.x = Math.min(ahead, j.x + dt * 0.055);
        if (j.x >= lift - 0.5 && !busy && !crashed) to(j, 'down');
      } else if (j.where === 'down') {
        const f = smooth(e / 480);
        j.x = lift;
        j.y = lerp(j.fy, roadY(), f);
        if (f >= 1) to(j, 'road');
      } else if (j.where === 'road') {
        const stop = checks ? gate + 9 : gate - GAP;
        j.x = Math.max(stop, j.x - dt * 0.085);
        if (j.x <= stop) {
          j.ok = j.car.left === tail();
          if (checks) {
            to(j, 'gate');
            tell('Checking it on main as it is right now…', 3000);
          } else if (j.ok) join(j);
          else wreck(j);
        }
      } else if (j.where === 'gate') {
        if (e > 900 && e - dt <= 900) {
          if (j.ok) (sound.bell(), tell('It fits. Landed.'));
          else {
            caught++;
            sound.clang();
            tell('Main moved on and this no longer fits. Back to its agent.', 2600);
            count();
          }
        }
        if (e > 1250) j.ok ? to(j, 'join') : to(j, 'back');
      } else if (j.where === 'join') {
        j.x = Math.max(gate - GAP, j.x - dt * 0.07);
        if (j.x <= gate - GAP) join(j);
      } else if (j.where === 'back') {
        const f = clamp(e / 760);
        const s = sheds[i];
        j.x = lerp(j.fx, s.x + (s.w - CW) / 2 + 5, smooth(f));
        j.y = lerp(j.fy, s.y + s.h - CH - 1, f) - Math.sin(f * Math.PI) * 26;
        if (f >= 1) {
          // Redone on the latest main.
          j.car.left = tail();
          j.tries++;
          j.build = 1300;
          shed(j);
          sound.thud(0.3);
        }
      } else if (j.where === 'crash' && e > 2500) {
        tell('Reverted. Now somebody gets to find out why.', 2200);
        puff(j.x + CW / 2, j.y + 6, 16, [C.K, C.m, C.P], 1.4);
        jobs[i] = fresh(i, 2600 + Math.random() * 1800);
        home(jobs[i], i);
      }
    }
  }
  function join(j: Job) {
    train.push(j.car);
    if (train.length > 14) train.shift();
    slide += CW + GAP;
    landed++;
    bump = stage.now;
    sound.set();
    puff(gate - GAP, rail - 8, 5, [C.p, C.L]);
    const i = jobs.indexOf(j);
    jobs[i] = fresh(i, 3200 + Math.random() * 3000);
    home(jobs[i], i);
    count();
  }
  function wreck(j: Job) {
    to(j, 'crash');
    crash = shake = stage.now;
    broke++;
    sound.crack();
    tell('It worked in its own shed. Main is broken anyway.', 2600);
    puff(j.x, rail - 8, 18, [C.X, C.y, C.K, C.m], 1.6);
    count();
  }
  flip.addEventListener('click', () => {
    checks = !checks;
    flip.setAttribute('aria-checked', String(checks));
    // Nobody's left standing at a gate that's just gone.
    for (const j of jobs) if (j.where === 'gate') to(j, 'road');
    sound.flip(checks);
    count();
    tell(checks ? 'Each car is checked against main before it couples.' : 'No check. Whatever arrives gets coupled.', 4000);
    stage.refresh();
  });

  /* ---------------------------------------------------------------- drawing */

  function hook(p: Pix, x: number, y: number, kind: number) {
    p.rect(x, y, 4, 5, C.k);
    p.rect(x, y + 1, 4, 3, HOOKS[kind]);
    if (kind === 0) p.px(x + 1, y + 2, C.p);
    else if (kind === 1) p.vline(x + 1, y + 1, 3, C.O);
    else p.hline(x, y + 2, 4, C.b);
  }
  /** A car with its left edge at x, standing on y + CH. `done` is how much of it is built. */
  function car(p: Pix, c: Car, x: number, y: number, done = 1, hurt = false) {
    x = Math.round(x);
    y = Math.round(y);
    const body = hurt ? C.X : BODY[c.by], dark = hurt ? C.r : BODY_D[c.by];
    const top = Math.round((1 - done) * 9);
    p.rect(x, y + top, CW, 10 - top, C.k);
    p.rect(x + 1, y + top + 1, CW - 2, 8 - top, body);
    if (top < 7) p.hline(x + 1, y + 8, CW - 2, dark);
    if (top === 0) {
      p.hline(x + 1, y + 1, CW - 2, C.L);
      for (let i = 4; i < CW - 4; i += 5) p.vline(x + i, y + 3, 5, dark);
    }
    for (const wx of [x + 3, x + CW - 7]) {
      p.rect(wx, y + 9, 4, 4, C.k);
      // The spoke goes round as it rolls.
      const turn = (((x >> 1) % 4) + 4) % 4;
      p.px(wx + 1 + (turn === 1 || turn === 2 ? 1 : 0), y + 10 + (turn > 1 ? 1 : 0), C.m);
    }
    if (done > 0.5) hook(p, x - 3, y + 4, c.left);
    if (done > 0.8) hook(p, x + CW - 1, y + 4, c.right);
  }

  function draw(p: Pix) {
    const now = stage.now;
    const bad = now - crash < 2500;
    const sx = now - shake < 400 && !stage.still ? (Math.floor((now - shake) / 40) % 2 ? 1 : -1) : 0;
    // Sky, sea of hills, grass.
    p.rect(0, 0, W, H, C.b);
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 79 + now * 0.004 * (1 + (i % 2))) % (W + 40)) - 20, cy = belt + 6 + ((i * 13) % 12);
      p.rect(cx, cy, 14, 3, C.p);
      p.rect(cx + 3, cy - 2, 7, 2, C.p);
    }
    for (let x = 0; x < W; x++) {
      const a = Math.round(rail - 12 - Math.sin(x / 23) * 6 - Math.sin(x / 9 + 1) * 2);
      p.vline(x, a, H - a, C.g);
      const b = Math.round(rail - 4 - Math.sin(x / 15 + 2) * 2);
      p.vline(x, b, H - b, C.G);
    }
    // The deck the sheds stand on, and the belt under it.
    p.rect(0, 6, W, belt - 4, C.W);
    for (let x = 0; x < W; x += 12) p.vline(x, 6, belt - 8, C.V);
    p.rect(0, 0, W, 6, C.k);
    p.hline(0, 4, W, C.O);
    p.rect(0, belt, W, 5, C.k);
    p.rect(0, belt + 1, W, 3, C.K);
    for (let x = -8; x < W; x += 8) p.rect(x + (Math.floor(now / 70) % 8), belt + 2, 3, 1, C.m);
    for (const [i, s] of sheds.entries()) {
      const j = jobs[i];
      const at = j?.where === 'shed';
      p.rect(s.x, s.y, s.w, s.h, C.k);
      p.rect(s.x + 1, s.y + 1, s.w - 2, s.h - 2, at ? C.q : C.o);
      for (let y = s.y + 8; y < s.y + s.h - 2; y += 5) p.hline(s.x + 1, y, s.w - 2, at ? C.o : C.O);
      p.rect(s.x + 1, s.y + 1, s.w - 2, 6, BODY_D[i]);
      text(p, 'AGENT ' + (i + 1), s.x + 3, s.y + 1, C.p, s.x + s.w - 1);
      p.hline(s.x + 1, s.y + s.h - 2, s.w - 2, C.n);
      if (!at) {
        const bob = stage.still ? 0 : Math.floor(now / 500 + i) % 2;
        p.blit(ROBOT, s.x + 3, s.y + s.h - 13 + bob);
        continue;
      }
      const done = clamp((now - j.t) / Math.max(1, j.build));
      car(p, j.car, j.x, j.y, j.tries ? 1 : done);
      const work = stage.still ? 0 : Math.floor(now / 140 + i) % 2;
      p.blit(ROBOT, s.x + 2, s.y + s.h - 13 - work);
      p.rect(s.x + 2, s.y + s.h - 2, Math.round((s.w - 4) * done), 1, C.y);
    }
    // The lift down.
    p.rect(W - CW - 7, belt + 5, 2, rail - belt - 5, C.K);
    p.rect(W - 3, belt + 5, 2, rail - belt - 5, C.K);
    // Track.
    for (let x = 0; x < W; x += 5) p.rect(x, rail + 2, 3, 2, C.n);
    p.hline(0, rail, W, C.k);
    p.hline(0, rail + 1, W, C.m);

    // The gate.
    const jg = jobs.find((j) => j.where === 'gate');
    const e = jg ? now - jg.t : 0;
    const verdict = jg && e > 900 ? (jg.ok ? 1 : -1) : 0;
    const gx = gate, gy = rail - 30;
    p.rect(gx - 1, gy, 4, 30, C.k);
    p.rect(gx, gy + 1, 2, 29, checks ? C.p : C.P);
    for (let y = gy + 3; y < rail - 2; y += 6) p.rect(gx, y, 2, 3, checks ? C.r : C.m);

    // Main's own sign.
    const name = !bad ? 'MAIN' : W < 180 ? 'BROKEN' : 'MAIN IS BROKEN', sw = name.length * 4 + 3;
    const sy = rail - (W < 180 ? 33 : 30);
    p.rect(8, sy + 8, 2, rail - sy - 6, C.n);
    p.rect(4, sy, sw + 2, 11, C.k);
    p.rect(5, sy + 1, sw, 9, bad ? (now % 500 < 280 ? C.X : C.r) : C.G);
    text(p, name, 7, sy + 3, C.p);
    // The train, hung back from the gate.
    let x = gate - GAP - CW - GAP + slide + sx;
    const y = roadY();
    const jolt = (i: number) => (stage.still ? 0 : bad ? (Math.floor(now / 70 + i) % 2 ? 1 : 0) : Math.floor(now / 260 + i * 1.7) % 4 === 0 ? -1 : 0);
    // A new car's bump runs up the train, car by car.
    const nudge = (n: number) => {
      const t = now - bump - n * 70;
      return t < 0 || t > 600 || stage.still ? 0 : Math.round(Math.sin(t / 55) * Math.exp(-t / 160) * 3);
    };
    for (let i = train.length - 1; i >= 0 && x > -CW; i--, x -= CW + GAP) {
      p.rect(Math.round(x) - GAP, y + 6, GAP + 2, 2, C.k);
      car(p, train[i], x - nudge(train.length - 1 - i), y + jolt(i), 1, bad && i === train.length - 1);
    }
    if (x > -24) p.blit(ENGINE, Math.round(x) + CW - 20, rail - 14 + jolt(9));
    if (!bad && !stage.still && x > -24 && Math.random() < 0.06) bits.push({ x: x + CW - 12, y: rail - 15, vx: 0.012, vy: -0.016, t: now, c: C.p, life: 900 });

    for (const j of jobs) {
      if (j.where === 'shed') continue;
      const tilt = j.where === 'crash' ? Math.round(spring((now - j.t) / 400) * 5) : 0;
      const jy = j.y - tilt + (j.where === 'road' && !stage.still ? -(Math.floor(now / 120) % 2) : 0);
      car(p, j.car, j.x, jy, 1, j.where === 'crash');
      if (j.where === 'gate' && e < 900) {
        // The check: a light passes over it, and the two hooks that have to meet light up.
        const bx = Math.round(j.x + ((e % 450) / 450) * CW);
        p.vline(bx, j.y - 3, CH + 2, C.L);
        p.vline(bx + 1, j.y - 3, CH + 2, C.y);
        if (Math.floor(e / 120) % 2) (p.rect(Math.round(j.x) - 4, j.y + 3, 6, 7, C.L), hook(p, Math.round(j.x) - 3, j.y + 4, j.car.left));
      }
    }
    // The gate's light and its word, over everything.
    const [word, color] = !checks ? ['NO CHECK', C.m] : verdict > 0 ? ['FITS', C.g] : verdict < 0 ? ['NO FIT', C.X] : jg ? ['CHECKING', C.y] : ['CHECK', C.W];
    const tw = word.length * 4 + 3;
    const wx = clamp(gx + 1 - (tw >> 1), 2, W - tw - 2);
    p.rect(wx - 1, gy - 9, tw + 2, 10, C.k);
    p.rect(wx, gy - 8, tw, 8, C.K);
    text(p, word, wx + 2, gy - 6, color);
    for (const b of bits) (p.px(Math.round(b.x), Math.round(b.y), b.c), p.px(Math.round(b.x) + 1, Math.round(b.y), b.c));
  }
  count();
}
