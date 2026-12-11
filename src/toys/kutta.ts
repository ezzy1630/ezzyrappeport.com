/**
 * The wind tunnel at the top of Kutta's page: a live flow simulation (flow.ts) with a car in it you can pick
 * up and move, or your own drawing instead of the car, in the blue-to-red contours real runs are read in.
 */
import { Flow, Smoke, WIND } from './flow.ts';
import { car } from './car.ts';
import { C, hexOf } from '../room/palette.ts';
import { sound, wind } from '../lib/sound.ts';

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const pack = ([r, g, b]: [number, number, number]) => (255 << 24) | (b << 16) | (g << 8) | r;
/**
 * The colors a real run's contours come in, blue (low) to red (high), in hard bands like the rest of the room.
 * Each view's scale is spelled out beside it.
 */
const JET = ['#22306e', '#2a56a8', '#3484c6', '#55b6d6', '#7fd0b2', '#9cc96b', '#cdd25a', '#f0c94d', '#ee9a3f', '#e26a3a', '#c93a34'].map((h) => pack(rgb(h)));
/** Air speed, in winds: 0 to this. Pressure coefficient: between these. */
const FAST = 1.75, CP = [-1.7, 1.3] as const;
const LEGEND = { speed: ['Speed', 'still', 'fast'], pressure: ['Pressure', 'low', 'high'] } as const;
/** A color with smoke drifting across it. */
const light = (c: number) => (255 << 24) | ((((c >> 16) & 255) * 0.5 + 126) << 16) | ((((c >> 8) & 255) * 0.5 + 126) << 8) | (((c & 255) * 0.5 + 126) | 0);
const INK = pack(rgb(hexOf(C.k))), ROAD = pack(rgb(hexOf(C.K))), LINE = pack(rgb(hexOf(C.P))), PAPER = pack(rgb(hexOf(C.p)));
const ROAD_ROWS = 4;

export function mountKutta(root: HTMLElement) {
  const view = root.querySelector<HTMLElement>('[data-view]')!;
  const canvas = view.querySelector<HTMLCanvasElement>('[data-picture]')!;
  const grab = view.querySelector<HTMLElement>('[data-grab]')!;
  const hint = view.querySelector<HTMLElement>('[data-hint]')!;
  const drag = root.querySelector<HTMLElement>('[data-drag]')!;
  const bar = root.querySelector<HTMLElement>('[data-bar]')!;
  const pencil = root.querySelector<HTMLButtonElement>('[data-draw]')!;
  const clear = root.querySelector<HTMLButtonElement>('[data-clear]')!;
  const ctx = canvas.getContext('2d')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  let cell = 5, w = 0, h = 0;
  let flow!: Flow, smoke!: Smoke;
  let img!: ImageData, px!: Uint32Array, mask!: Uint8Array, ink!: Uint8Array;
  let shape = car(60);
  let mode: 'car' | 'draw' = 'car';
  let field: 'speed' | 'pressure' = 'speed';
  let cp = new Float32Array(0);
  // The car's top-left corner, in cells. It falls back onto the road when let go.
  let x = 0, y = 0, vy = 0;
  let held: { dx: number; dy: number } | null = null;
  let steps = 6, road = 0, base = 0, mean = 0, rested = 0, warm = 0, energy = 0, readAt = 0;

  const floor = () => h - ROAD_ROWS + 1 - shape.h;

  function measure() {
    const W = view.clientWidth, H = view.clientHeight;
    if (!W || !H) return;
    const next = W < 560 ? 3 : W > 1200 ? 5 : 4;
    const nw = Math.ceil(W / next), nh = Math.ceil(H / next);
    if (nw === w && nh === h) return;
    const was = w ? x / w : -1;
    cell = next;
    w = nw;
    h = nh;
    flow = new Flow(w, h);
    smoke = new Smoke(flow, Array.from({ length: Math.floor((h - ROAD_ROWS - 4) / 7) }, (_, i) => 4 + i * 7), Math.round(w * 0.7));
    shape = car(Math.round(Math.min(w * 0.42, 92)));
    mask = new Uint8Array(w * h);
    ink = new Uint8Array(w * h);
    cp = new Float32Array(w * h);
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = w * cell + 'px';
    canvas.style.height = h * cell + 'px';
    img = ctx.createImageData(w, h);
    px = new Uint32Array(img.data.buffer);
    x = Math.round(was >= 0 ? was * w : w * 0.3);
    y = floor();
    base = mean = rested = warm = 0;
    solid();
    place();
    ahead = 360;
    clearTimeout(soon);
    headStart();
  }

  /** A head start, so the first picture already has air moving round the car: a little at a time, so nothing else stutters. */
  let ahead = 0, soon = 0;
  function headStart() {
    for (const t = performance.now(); ahead > 0 && performance.now() - t < 9; ahead--) {
      flow.step();
      if (ahead === 200) smoke.fill(WIND * steps * 3);
      else if (ahead < 200 && ahead % steps === 0) smoke.move(steps, 3);
    }
    if (ahead > 0) return void (soon = window.setTimeout(headStart, 4));
    draw();
    wake();
  }

  function solid(mx = 0, my = 0) {
    mask.fill(0);
    if (mode === 'draw') mask.set(ink);
    else
      for (let j = 0; j < shape.h; j++)
        for (let i = 0; i < shape.w; i++) {
          const X = Math.round(x) + i, Y = Math.round(y) + j;
          if (shape.d[j * shape.w + i] && X > 0 && Y > 0 && X < w - 1 && Y < h - 1) mask[Y * w + X] = 1;
        }
    flow.setSolid(mask, mx, my);
  }

  function place() {
    grab.hidden = mode !== 'car';
    grab.style.transform = `translate(${Math.round(x) * cell}px, ${Math.round(y) * cell}px)`;
    grab.style.width = shape.w * cell + 'px';
    grab.style.height = shape.h * cell + 'px';
    hint.style.transform = `translate(${(Math.round(x) + shape.w / 2) * cell}px, ${Math.round(y) * cell}px)`;
  }

  function draw() {
    const { ux, uy, rho, solid: s } = flow;
    const TOP = JET.length - 1;
    // Pressure ripples as sound does; eased over a few frames, what's left is the part that pushes.
    const Q = 1 / 3 / (0.5 * WIND * WIND);
    const ref = rho[6 * w + 3];
    for (let i = 0; i < cp.length; i++) cp[i] = s[i] ? 0 : cp[i] + ((rho[i] - ref) * Q - cp[i]) * 0.09;
    for (let i = 0; i < px.length; i++) {
      if (s[i]) {
        px[i] = PAPER;
        continue;
      }
      const f = field === 'speed' ? Math.sqrt(ux[i] * ux[i] + uy[i] * uy[i]) / WIND / FAST : (cp[i] - CP[0]) / (CP[1] - CP[0]);
      px[i] = JET[f <= 0 ? 0 : f >= 1 ? TOP : (f * JET.length) | 0];
    }
    for (let i = 0; i < smoke.x.length; i++) {
      if (smoke.x[i] < 0) continue;
      const X = smoke.x[i] | 0, Y = smoke.y[i] | 0, at = Y * w + X;
      if (Y > 0 && Y < h && !s[at]) {
        px[at] = light(px[at]);
        if (X > 0) px[at - 1] = light(px[at - 1]);
      }
    }
    if (mode === 'draw') {
      for (let Y = 1; Y < h - 1; Y++)
        for (let X = 1; X < w - 1; X++) {
          const i = Y * w + X;
          if (ink[i] && (!ink[i - 1] || !ink[i + 1] || !ink[i - w] || !ink[i + w])) px[i] = INK;
        }
    } else {
      for (let j = 0; j < shape.h; j++)
        for (let i = 0; i < shape.w; i++) {
          const c = shape.d[j * shape.w + i];
          const X = Math.round(x) + i, Y = Math.round(y) + j;
          if (c && X >= 0 && Y >= 0 && X < w && Y < h) px[Y * w + X] = inkOf(c);
        }
    }
    // The road runs back under the car at the wind's speed.
    for (let Y = h - ROAD_ROWS; Y < h; Y++)
      for (let X = 0; X < w; X++) {
        const i = Y * w + X;
        if (Y === h - ROAD_ROWS) px[i] = INK;
        else px[i] = Y === h - ROAD_ROWS + 2 && (((X - road) % 18) + 18) % 18 < 8 ? LINE : ROAD;
      }
    // Put the wheels back over the road's edge.
    if (mode === 'car')
      for (let i = 0; i < shape.w; i++) {
        const j = h - ROAD_ROWS - Math.round(y);
        const c = j >= 0 && j < shape.h ? shape.d[j * shape.w + i] : 0;
        if (c) px[(h - ROAD_ROWS) * w + Math.round(x) + i] = inkOf(c);
      }
    ctx.putImageData(img, 0, 0);
    if (!root.hasAttribute('data-ready')) {
      root.setAttribute('data-ready', '');
      root.dispatchEvent(new CustomEvent('toyready', { bubbles: true }));
    }
  }
  const inks = new Map<number, number>();
  function inkOf(c: number) {
    let v = inks.get(c);
    if (v === undefined) inks.set(c, (v = pack(rgb(hexOf(c)))));
    return v;
  }

  /* ---------------------------------------------------------------- the loop */

  let raf = 0, seen = false, lastX = 0, lastY = 0, slow = 0;
  const running = () => !ahead && seen && !document.hidden && (!still.matches || held !== null || energy > 0);
  function tick() {
    raf = 0;
    if (!running()) return void wind(0);
    const t0 = performance.now();
    if (mode === 'car' && !held) {
      const rest = floor();
      if (y < rest || vy) {
        vy += 0.16;
        y += vy;
        if (y >= rest) {
          y = rest;
          if (vy > 0.9) sound.thud(Math.min(1, vy / 4));
          vy = vy > 1.3 ? -vy * 0.32 : 0;
        }
        place();
      }
    }
    if (mode === 'car') {
      const mx = x - lastX, my = y - lastY;
      solid(mx / steps, my / steps);
      energy = Math.max(energy * 0.94, Math.min(1, Math.hypot(mx, my) / 3));
      if (energy < 0.02) energy = 0;
      lastX = x;
      lastY = y;
    }
    for (let i = 0; i < steps; i++) flow.step();
    smoke.move(steps, 3);
    road += WIND * steps;
    readout();
    draw();
    wind(held || drawing ? 0.25 + energy * 0.75 : 0);
    // Too slow for this phone? Take fewer steps a frame.
    slow = slow * 0.95 + (performance.now() - t0) * 0.05;
    if (slow > 12 && steps > 2) (steps--, (slow = 6));
    raf = requestAnimationFrame(tick);
  }
  const wake = () => {
    if (!raf && running()) raf = requestAnimationFrame(tick);
  };

  function readout() {
    // The wake shakes the car about, so what's shown is the push over the last second or so. Sitting on the road,
    // once the air has settled, is 1.0×.
    mean += (flow.drag - mean) * 0.025;
    const resting = mode === 'car' && !held && y >= floor() && !energy;
    rested = resting ? rested + 1 : 0;
    if (resting && rested > 150) base = base ? base + (mean - base) * 0.015 : Math.max(0.02, mean);
    if (!base || ++warm % 8) return;
    const f = Math.max(0, mean / base);
    bar.style.setProperty('--f', String(Math.min(1, f / 8)));
    if (performance.now() - readAt > 220) {
      readAt = performance.now();
      drag.textContent = f.toFixed(1) + '×';
    }
  }

  /* ---------------------------------------------------------------- hands */

  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / cell, (e.clientY - r.top) / cell] as const;
  };
  const keep = () => {
    x = Math.max(4, Math.min(w - shape.w - 6, x));
    y = Math.max(3, Math.min(floor(), y));
  };
  grab.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const [X, Y] = point(e);
    held = { dx: X - x, dy: Y - y };
    vy = 0;
    grab.setPointerCapture(e.pointerId);
    grab.setAttribute('data-held', '');
    hint.hidden = true;
    sound.tick();
    wake();
  });
  grab.addEventListener('pointermove', (e) => {
    if (!held) return;
    const [X, Y] = point(e);
    x = X - held.dx;
    y = Y - held.dy;
    keep();
    place();
    wake();
  });
  const drop = () => {
    if (!held) return;
    held = null;
    energy = Math.max(energy, 0.3);
    grab.removeAttribute('data-held');
    wake();
  };
  grab.addEventListener('pointerup', drop);
  grab.addEventListener('pointercancel', drop);
  let lift = 0;
  grab.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key];
    if (!d) return;
    e.preventDefault();
    hint.hidden = true;
    // Lifted with the keys, it stays up for a moment before it drops.
    held = { dx: 0, dy: 0 };
    x += d[0];
    y += d[1];
    keep();
    place();
    wake();
    clearTimeout(lift);
    lift = window.setTimeout(drop, 1600);
  });

  let drawing: readonly [number, number] | null = null;
  function dab(X: number, Y: number) {
    const R = cell === 3 ? 2.6 : 2.2;
    for (let j = -3; j <= 3; j++)
      for (let i = -3; i <= 3; i++) {
        const cx = Math.round(X + i), cy = Math.round(Y + j);
        if (Math.hypot(i, j) <= R && cx > 3 && cy > 1 && cx < w - 3 && cy < h - ROAD_ROWS) ink[cy * w + cx] = 1;
      }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'draw' || e.button) return;
    drawing = point(e);
    canvas.setPointerCapture(e.pointerId);
    dab(...drawing);
    solid();
    hint.hidden = true;
    clear.hidden = false;
    energy = 1;
    sound.tick();
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const to = point(e);
    const n = Math.max(1, Math.ceil(Math.hypot(to[0] - drawing[0], to[1] - drawing[1])));
    for (let i = 1; i <= n; i++) dab(drawing[0] + ((to[0] - drawing[0]) * i) / n, drawing[1] + ((to[1] - drawing[1]) * i) / n);
    drawing = to;
    solid();
    energy = 1;
  });
  for (const t of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(t, () => (drawing = null));

  const legend = root.querySelector<HTMLElement>('[data-legend]')!;
  const words = ['field', 'low', 'high'].map((k) => legend.querySelector<HTMLElement>(`[data-${k}]`)!);
  legend.addEventListener('click', () => {
    field = field === 'speed' ? 'pressure' : 'speed';
    words.forEach((e, i) => (e.textContent = LEGEND[field][i]));
    legend.setAttribute('aria-label', field === 'speed' ? 'Show pressure' : 'Show speed');
    sound.tick();
    draw();
    wake();
  });
  pencil.addEventListener('click', () => {
    mode = mode === 'car' ? 'draw' : 'car';
    pencil.setAttribute('aria-pressed', String(mode === 'draw'));
    view.dataset.drawing = String(mode === 'draw');
    hint.hidden = mode === 'car';
    hint.querySelector('span')!.textContent = 'Draw something here';
    hint.style.transform = `translate(${w * cell * 0.5}px, ${h * cell * 0.5}px)`;
    clear.hidden = mode === 'car' || !ink.some(Boolean);
    grab.hidden = mode !== 'car';
    solid();
    if (mode === 'car') place();
    energy = 1;
    sound.tick();
    wake();
  });
  clear.addEventListener('click', () => {
    ink.fill(0);
    solid();
    clear.hidden = true;
    sound.tick();
    energy = 1;
    wake();
  });

  new IntersectionObserver((es) => {
    seen = es.some((e) => e.isIntersecting);
    seen ? wake() : wind(0);
  }).observe(view);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(() => {
    measure();
    lastX = x;
    lastY = y;
    wake();
  }).observe(view);
}
