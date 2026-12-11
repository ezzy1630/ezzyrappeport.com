/**
 * Caveira's page opens on its mascot, the pixel skull its terminal app starts up with, over a fire. It's made of
 * loose pixels: it looks about, blinks, laughs, shies from a finger and scatters when it's poked. Left alone, it
 * goes off with a bang every few seconds and comes back together as each of the places Caveira runs, at work.
 */
import { sound } from '../lib/sound.ts';

/** The app's own 11 × 11 skull, and its colors. */
const SKULL = ['..#######..', '.##aaaab##.', '##aaaaabc##', '#aaaaabbcd#', '#aaaabbbcd#', '###aab##bd#', '###a#b##bd#', '#aaaabbbcd#', '##aaaab####', '.#a#a#b###.', '.########..'];
const BONE: Record<string, string> = { '#': '#2a1d16', a: '#e9e6d6', b: '#d3cfba', c: '#aca796', d: '#878377' };
const EMBER = '#ff7a3c', GREEN = '#9dbd6b', DARK = '#16100c', EDGE = '#4a372b', PANEL = '#2a1d16';
type Form = 'skull' | 'terminal' | 'desktop' | 'phone';
type Cells = Map<string, string>;
const FORMS: Record<Form, string> = {
  skull: 'Caveira is Portuguese for skull. Poke it.',
  terminal: 'In the terminal.',
  desktop: 'As an app on Mac and Windows.',
  phone: 'On iPhone.',
};
const ORDER: Form[] = ['skull', 'terminal', 'desktop', 'phone'];
const SIZE: Record<Form, readonly [number, number]> = { skull: [22, 22], terminal: [34, 22], desktop: [36, 25], phone: [15, 27] };
/** How long each stays, left alone. */
const STAY: Record<Form, number> = { skull: 6200, terminal: 5200, desktop: 5200, phone: 5000 };

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Lines that print one after another from `t0`, `rate` cells a second: how many cells of line `i` are out by now. */
const printed = (t: number, t0: number, rate: number, lens: readonly number[]) => {
  let left = Math.max(0, ((t - t0) / 1000) * rate);
  return lens.map((n) => {
    const k = Math.min(n, Math.floor(left));
    left -= n;
    return k;
  });
};

/** A picture as cells, `t` ms into it. Which cells there are never changes, only their colors. */
function shape(form: Form, t: number): Cells {
  const at: Cells = new Map();
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) at.set(i + ',' + j, c);
  };
  const line = (x: number, y: number, w: number, c: string) => rect(x, y, w, 1, c);
  const blink = t % 1000 < 560;
  const [w, h] = SIZE[form];
  const lights = (x: number, y: number) => ['#d9573f', '#f5c24c', GREEN].forEach((c, i) => rect(x + i * 2, y, 1, 1, c));
  if (form === 'skull') SKULL.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && rect(x * 2, y * 2, 2, 2, BONE[ch])));
  else if (form === 'terminal') {
    rect(0, 0, w, h, EDGE);
    rect(1, 1, w - 2, h - 2, DARK);
    rect(1, 1, w - 2, 2, PANEL);
    lights(2, 1);
    const prompt = (y: number) => (rect(3, y, 1, 1, EMBER), rect(4, y + 1, 1, 1, EMBER), rect(3, y + 2, 1, 1, EMBER));
    // It's typed, it thinks, what it found prints, and it's ready for the next thing.
    prompt(5);
    const typed = printed(t, 500, 17, [15])[0];
    line(7, 6, typed, BONE.a);
    if (t < 1700 && blink) rect(8 + typed, 5, 1, 3, BONE.a);
    if (t > 1500 && t < 2300) rect(4 + (Math.floor(t / 110) % 5) * 2, 10, 1, 1, EMBER);
    const out = printed(t, 2300, 60, [21, 26, 13]);
    line(4, 10, out[0], BONE.c);
    line(4, 12, out[1], BONE.d);
    line(4, 14, out[2], GREEN);
    if (t > 3700) (prompt(17), blink && rect(7, 17, 2, 3, BONE.a));
  } else if (form === 'desktop') {
    rect(0, 0, w, 21, EDGE);
    rect(1, 1, w - 2, 19, DARK);
    rect(1, 1, 9, 19, PANEL);
    lights(2, 2);
    const on = t < 1400 ? 1 : 0;
    [5, 4, 5, 3].forEach((n, i) => {
      if (i === on) rect(2, 5 + i * 3, 7, 3, '#3d2c22');
      line(3, 6 + i * 3, n, i === on ? BONE.a : BONE.d);
    });
    // Asked, answered.
    if (t > 500) (rect(20, 3, 13, 4, '#3d2c22'), line(22, 5, printed(t, 700, 14, [9])[0], BONE.a));
    const out = printed(t, 1900, 42, [18, 15, 20]);
    out.forEach((n, i) => line(12, 9 + i * 2, n, i === 2 ? GREEN : BONE.c));
    rect(12, 16, 21, 3, PANEL);
    rect(31, 17, 1, 1, EMBER);
    if (blink) rect(13, 17, 1, 1, BONE.a);
    rect(15, 21, 6, 2, BONE.d);
    rect(11, 23, 14, 2, BONE.c);
  } else {
    rect(1, 0, w - 2, h, EDGE);
    rect(0, 1, w, h - 2, EDGE);
    rect(1, 2, w - 2, h - 4, DARK);
    rect(6, 2, 3, 1, EDGE);
    if (t > 400) (rect(6, 5, 7, 3, '#3d2c22'), line(7, 6, printed(t, 600, 10, [5])[0], BONE.a));
    printed(t, 1500, 24, [9, 7, 8]).forEach((n, i) => line(3, 10 + i * 2, n, BONE.d));
    // It asks first; somebody says yes.
    const yes = t > 3500;
    if (t > 2600) (rect(3, 17, 9, 4, yes ? GREEN : blink ? EMBER : '#c85a28'), yes ? (rect(6, 19, 1, 1, DARK), rect(7, 20, 1, 1, DARK), rect(8, 19, 1, 1, DARK), rect(9, 18, 1, 1, DARK)) : line(5, 18, 5, DARK), yes || line(6, 19, 3, DARK));
    line(5, 24, 5, BONE.d);
  }
  return at;
}

interface Bit {
  x: number; y: number; vx: number; vy: number;
  /** Where it belongs (cells from the middle), which cell of the picture that is, its color now and to be, and its size. */
  hx: number; hy: number; key: string; c: [number, number, number]; to: [number, number, number]; s: number; on: boolean;
  k: number;
}
type RGB = [number, number, number];
const rgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/* The fire: each cell is as hot as the one below it was, less a little; hot enough is bone white, then ember, then dark. */
const HOT = 36;
const FIRE = (() => {
  const stops: [number, RGB][] = [[0, [13, 9, 6]], [5, [32, 15, 9]], [12, [86, 30, 14]], [20, [176, 66, 26]], [27, [255, 122, 60]], [32, [255, 190, 110]], [36, [255, 240, 208]]];
  return Uint32Array.from({ length: HOT + 1 }, (_, i) => {
    const n = stops.findIndex(([at]) => at >= i), [b, B] = stops[n], [a, A] = stops[Math.max(0, n - 1)];
    const f = b === a ? 0 : (i - a) / (b - a);
    const [r, g, u] = A.map((v, j) => Math.round(v + (B[j] - v) * f));
    return (255 << 24) | (u << 16) | (g << 8) | r;
  });
})();

export function mountCaveira(root: HTMLElement) {
  const view = root.querySelector<HTMLElement>('[data-view]')!;
  const canvas = view.querySelector<HTMLCanvasElement>('[data-picture]')!;
  const say = root.querySelector<HTMLElement>('[data-say]')!;
  const modes = [...root.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  const g = canvas.getContext('2d')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const count = Math.max(...ORDER.map((f) => shape(f, 0).size));
  const bits: Bit[] = Array.from({ length: count }, () => ({ x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0, key: '', c: [0, 0, 0], to: [0, 0, 0], s: 0, on: false, k: 0.75 + Math.random() * 0.6 }));
  const embers = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), v: 0.4 + Math.random(), w: Math.random() * 6, s: 1 + Math.floor(Math.random() * 3) }));

  let W = 0, H = 0, dpr = 1, unit = 12, now = 0, since = 0, next = STAY.skull, touched = -1e9;
  /** When the jaw last dropped, and the next laugh. */
  let snap = -9999, laugh = 2600;
  let form: Form = 'skull';
  let mouse: { x: number; y: number } | null = null;
  const look = { x: 0, y: 0 };
  let shock: { x: number; y: number; f: number } | null = null;

  /* ---------------------------------------------------------------- the fire */

  let FC = 6, fw = 1, fh = 1, heat = new Uint8Array(1), fimg = new ImageData(1, 1), fpx = new Uint32Array(1), fed = 0, roar = 0;
  const fire = document.createElement('canvas');
  function burn() {
    // The bed breathes; a poke makes it roar; it burns hotter under the skull, and under a finger.
    const bed = 0.86 + Math.sin(now / 1700) * 0.07 + roar * 0.4;
    const mx = mouse ? (mouse.x + W / 2) / FC : -99;
    for (let x = 0; x < fw; x++) {
      const mid = 1 - Math.min(1, Math.abs(x - fw / 2) / Math.max(40, fw * 0.5));
      const near = Math.max(0, 1 - Math.abs(x - mx) / 9) * 0.3;
      // Slow swells along it are what make tongues instead of a wall.
      const lick = 0.8 + 0.12 * Math.sin(x / 6.5 + now / 700) + 0.1 * Math.sin(x / 3.1 - now / 430);
      heat[(fh - 1) * fw + x] = Math.round(HOT * Math.min(1, bed * lick * (0.62 + mid * 0.46) + near));
    }
    for (let y = 0; y < fh - 1; y++)
      for (let x = 0; x < fw; x++) {
        const r = Math.floor(Math.random() * 3);
        const from = heat[(y + 1) * fw + Math.max(0, Math.min(fw - 1, x + r - 1))];
        heat[y * fw + x] = Math.max(0, from - (Math.random() < 0.8 ? 1 : 0) - (r === 0 ? 1 : 0));
      }
  }

  function paintFire() {
    for (let i = 0; i < heat.length; i++) fpx[i] = heat[i] ? FIRE[heat[i]] : 0;
    fire.getContext('2d')!.putImageData(fimg, 0, 0);
  }

  /* ---------------------------------------------------------------- the pixels */

  const home = (key: string): [number, number] => {
    const [x, y] = key.split(',').map(Number), [w, h] = SIZE[form];
    return [x - w / 2 + 0.5, y - h / 2 + 0.5];
  };
  function become(f: Form, first = false) {
    form = f;
    since = now;
    next = now + STAY[f];
    laugh = now + 2400;
    const cells = [...shape(f, still ? 1e5 : 0)];
    // Each pixel goes to a place near its own side of the picture, so it flows across instead of crossing itself.
    const along = ([x, y]: readonly [number, number]) => x + y * 0.35 + (Math.random() - 0.5) * 5;
    const ranked = cells.map(([key, c]) => ({ key, c, h: home(key) })).map((o) => [o, along(o.h)] as const).sort((a, b) => a[1] - b[1]).map(([o]) => o);
    const order = bits.map((b) => [b, first ? Math.random() : along([b.x / unit, b.y / unit])] as const).sort((a, b) => a[1] - b[1]).map(([b]) => b);
    // Spread the pixels left over evenly among the rest, hidden behind them.
    order.forEach((b, i) => {
      const n = Math.min(ranked.length - 1, Math.floor((i * ranked.length) / count));
      const own = i === 0 || n !== Math.floor(((i - 1) * ranked.length) / count);
      const { key, c, h: [hx, hy] } = ranked[n];
      Object.assign(b, { hx, hy, key, to: rgb(c), on: own });
      if (first) Object.assign(b, { x: hx * unit, y: hy * unit, c: rgb(c), s: own ? 1 : 0 });
    });
    if (!first) sound.tick();
    modes.forEach((m) => {
      m.setAttribute('aria-pressed', String(m.dataset.mode === f));
      m.style.setProperty('--p', m.dataset.mode === f && still ? '1' : '0');
    });
    say.textContent = FORMS[f];
  }
  /** It goes off, and comes back together as something else. */
  function change(f: Form) {
    if (f === form) return;
    become(f, still);
    if (!still) ((shock = { x: 0, y: unit * 3, f: 0.75 }), (roar = Math.max(roar, 0.8)));
  }

  function measure() {
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    const d = Math.min(2, devicePixelRatio || 1);
    if (w === W && h === H && d === dpr) return;
    [W, H, dpr] = [w, h, d];
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    unit = Math.max(6, Math.floor(Math.min(W / 40, H / 31)));
    FC = W < 640 ? 5 : 7;
    fw = Math.ceil(W / FC);
    fh = Math.min(HOT + 8, Math.ceil(H / FC));
    heat = new Uint8Array(fw * fh);
    fimg = new ImageData(fw, fh);
    fpx = new Uint32Array(fimg.data.buffer);
    Object.assign(fire, { width: fw, height: fh });
    for (let i = 0; i < 60; i++) burn();
    paintFire();
    become(form, true);
    draw();
    if (!root.hasAttribute('data-ready')) {
      root.setAttribute('data-ready', '');
      root.dispatchEvent(new CustomEvent('toyready', { bubbles: true }));
    }
  }

  /** The middle of the skull sits a little above the middle of the box, clear of the flames. */
  const lift = () => -H * 0.035;
  let sway = 0, frame = -1;
  function step(dt: number) {
    now += dt;
    const s = Math.min(dt, 34) / 1000;
    roar *= Math.exp(-s * 2.2);
    if ((fed += dt) > 38) {
      fed = fed > 120 ? 0 : fed - 38;
      burn();
      paintFire();
    }
    const until = Math.max(next, touched + 9000);
    modes[ORDER.indexOf(form)].style.setProperty('--p', clamp((now - since) / (until - since)).toFixed(3));
    if (now > until) change(ORDER[(ORDER.indexOf(form) + 1) % ORDER.length]);
    // What's on the screens moves along.
    if (form !== 'skull' && Math.floor(now / 60) !== frame) {
      frame = Math.floor(now / 60);
      const cells = shape(form, now - since);
      for (const b of bits) b.to = rgb(cells.get(b.key) ?? DARK);
    }
    const talking = form === 'skull';
    if (talking && now > laugh) {
      laugh = now + 4200 + Math.random() * 2600;
      snap = now;
    }
    // Three quick ones, each smaller: that's a laugh.
    const l = now - snap, ha = l >= 0 && l < 780 ? Math.abs(Math.sin((l / 260) * Math.PI)) * (1 - l / 1100) : 0;
    const bob = Math.sin(now / 900) * unit * 0.34 - ha * unit * 0.5;
    sway = Math.sin(now / 1350) * (talking ? 0.085 : 0.028) + ha * 0.05;
    // A wave runs up it now and then, as if the heat had.
    const wave = H * 0.5 - ((now % 4600) / 1500) * H;
    const reach = unit * 5.5;
    for (const b of bits) {
      const jaw = talking && b.hy > 6.5 ? ha * unit * 1.9 : 0;
      const rise = Math.abs(b.hy * unit - wave) < unit * 2.2 ? (1 - Math.abs(b.hy * unit - wave) / (unit * 2.2)) * unit * 0.55 : 0;
      const gx = b.hx * unit, gy = b.hy * unit + bob + jaw - rise;
      const k = 85 * b.k;
      let ax = (gx - b.x) * k - b.vx * 13, ay = (gy - b.y) * k - b.vy * 13;
      if (mouse) {
        const dx = b.x - mouse.x, dy = b.y - mouse.y + lift(), d = Math.hypot(dx, dy);
        if (d < reach && d > 0.01) {
          const f = (1 - d / reach) ** 2 * 26000 * (unit / 12);
          ax += (dx / d) * f;
          ay += (dy / d) * f;
        }
      }
      if (shock) {
        const dx = b.x - shock.x, dy = b.y - shock.y, d = Math.hypot(dx, dy) || 1;
        const f = ((1200 * unit) / (d + unit * 4)) * shock.f;
        b.vx += (dx / d) * f * (0.5 + Math.random());
        b.vy += (dy / d) * f * (0.5 + Math.random()) - unit * 8;
      }
      b.vx += ax * s;
      b.vy += ay * s;
      b.x += b.vx * s;
      b.y += b.vy * s;
      b.s += ((b.on ? 1 : 0) - b.s) * (1 - Math.exp(-s * 7));
      const ease = 1 - Math.exp(-s * (now - since < 900 ? 6 : 18));
      for (let i = 0; i < 3; i++) b.c[i] += (b.to[i] - b.c[i]) * ease;
    }
    shock = null;
    // It looks at whoever's there; alone, it picks somewhere to look, and then somewhere else.
    const spot = Math.floor(now / 1500);
    const tx = mouse ? Math.max(-1, Math.min(1, mouse.x / (unit * 12))) : [0.9, -0.9, 0, 0.8, -0.5][spot % 5];
    const ty = mouse ? Math.max(-1, Math.min(1, mouse.y / (unit * 10))) : [0, 0.4, 0.8, -0.5, 0][(spot * 2) % 5];
    look.x += (tx - look.x) * (1 - Math.exp(-s * 8));
    look.y += (ty - look.y) * (1 - Math.exp(-s * 8));
    for (const e of embers) {
      e.y -= e.v * s * (0.09 + roar * 0.3);
      if (e.y < -0.05) Object.assign(e, { y: 1.05, x: Math.random() });
    }
  }

  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0d0906';
    g.fillRect(0, 0, W, H);
    const glow = (x: number, y: number, r: number, c: string) => {
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, c);
      f.addColorStop(1, 'rgb(0 0 0 / 0)');
      g.fillStyle = f;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const flick = 0.5 + Math.sin(now / 1300) * 0.08 + Math.sin(now / 90) * 0.03 + roar * 0.3;
    glow(W / 2, H * 1.05, Math.max(W * 0.55, H * 1.1), `rgb(150 56 20 / ${flick})`);
    g.imageSmoothingEnabled = false;
    g.drawImage(fire, 0, H - fh * FC, fw * FC, fh * FC);
    for (const e of embers) {
      const x = e.x * W + Math.sin(now / 1400 + e.w) * 14;
      const a = clamp(e.y * 1.3) * (0.45 + Math.sin(now / 260 + e.w * 9) * 0.3);
      g.fillStyle = `rgb(255 ${110 + e.s * 22} 60 / ${a})`;
      g.fillRect(Math.round(x), Math.round(e.y * H), e.s + 1, e.s + 1);
    }
    g.translate(W / 2, H / 2 + lift());
    // A shadow's worth of dark behind it, so it stands clear of the flames.
    glow(0, 0, unit * 19, 'rgb(13 9 6 / 0.8)');
    g.rotate(sway);
    for (const b of bits) {
      if (b.s < 0.03) continue;
      const w = unit * b.s;
      // Lit from under by the fire, and white-hot while it's flying.
      const v = Math.min(60, Math.hypot(b.vx, b.vy) / 14) + Math.max(0, b.y / (unit * 12)) * flick * 46;
      g.fillStyle = `rgb(${(b.c[0] + v) | 0},${(b.c[1] + v * 0.45) | 0},${(b.c[2] + v * 0.1) | 0})`;
      // Half a pixel over, so neighbors at rest leave no seams.
      g.fillRect(b.x - w / 2 - 0.35, b.y - w / 2 - 0.35, w + 0.7, w + 0.7);
    }
    if (form === 'skull') {
      // Two embers for eyes, down in the sockets. They follow you, and blink.
      const apart = bits.reduce((n, b) => n + Math.min(1, Math.hypot(b.x - b.hx * unit, b.y - b.hy * unit) / (unit * 4)), 0) / bits.length;
      const open = now % 3700 < 130 || (now % 3700 > 260 && now % 3700 < 370) ? 0.15 : 1;
      const a = Math.max(0, 1 - Math.max(0, apart - 0.2) * 2.4);
      const bob = Math.sin(now / 900) * unit * 0.34;
      for (const [ex, ey] of [[-8.2, 1], [3, 1]]) {
        const px = ex + look.x * 0.9, py = ey + look.y * 0.8;
        const x = px * unit, y = py * unit + bob;
        g.globalAlpha = a;
        glow(x, y, unit * (3.2 + flick), `rgb(255 110 50 / ${0.65 * open})`);
        const h = unit * 1.4 * open;
        g.fillStyle = EMBER;
        g.fillRect(x - unit * 0.7, y - h / 2, unit * 1.4, h);
        g.fillStyle = '#ffd9a8';
        g.fillRect(x - unit * 0.3, y - h * 0.22, unit * 0.7, h * 0.5);
      }
      g.globalAlpha = 1;
    }
  }

  const point = (e: PointerEvent | MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left - W / 2, y: e.clientY - r.top - H / 2 };
  };
  view.addEventListener('pointermove', (e) => (mouse = point(e)));
  for (const t of ['pointerleave', 'pointerup', 'pointercancel'] as const) view.addEventListener(t, (e) => (t === 'pointerleave' || e.pointerType !== 'mouse') && (mouse = null));
  canvas.addEventListener('click', (e) => {
    const p = point(e);
    shock = { x: p.x, y: p.y - lift(), f: 1 };
    roar = 1;
    snap = now + 260;
    touched = now;
    sound.crack();
    if (still) change(ORDER[(ORDER.indexOf(form) + 1) % ORDER.length]), draw();
  });
  for (const m of modes)
    m.addEventListener('click', () => {
      touched = now;
      change(m.dataset.mode as Form);
      if (still) draw();
    });

  let raf = 0, last = 0, seen = false;
  const loop = (ts: number) => {
    raf = 0;
    if (!seen || document.hidden) return;
    step(Math.min(50, ts - (last || ts)));
    last = ts;
    draw();
    raf = requestAnimationFrame(loop);
  };
  const wake = () => {
    if (raf || !seen || document.hidden || still) return;
    last = 0;
    raf = requestAnimationFrame(loop);
  };
  new IntersectionObserver((es) => {
    seen = es[es.length - 1].isIntersecting;
    wake();
  }).observe(view);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(measure).observe(view);
}
