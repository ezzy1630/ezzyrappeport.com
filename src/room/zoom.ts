/**
 * The zoom from the room into a project page, and back out again.
 *
 * A fixed overlay redraws the room's lit art buffer through a camera that carries the object from its
 * place in the room to the exact rect of the project page's header sprite (src/room/header.ts). The
 * rest of the room recedes into paper while the object crossfades to its standalone sprite. At the end
 * a real element holds the sprite with the header's `view-transition-name`, and navigation hands off
 * through a cross-document View Transition (or, without one, the next page fades in around the sprite).
 *
 * Coming back (bfcache restore, or a load that reveals after the room mounted), the same frames run
 * in reverse. Nothing here ever blocks navigation: every failure path still goes to the link.
 */
import { headerRect } from './header.ts';
import { hexOf } from './palette.ts';
import type { ObjectId, Rect } from './scene.ts';
import { spriteFor } from './sprites/index.ts';

export interface ZoomView {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  core: HTMLElement;
  /** The lit art buffer, art pixels. It runs past what the room canvas shows. */
  art(): HTMLCanvasElement | null;
  /** The part of the art buffer the room canvas shows: [x, y, w, h], art px. */
  visible(): readonly [number, number, number, number];
  /** CSS px per art px. */
  scale(): number;
  /** The core composition's x offset inside the art buffer, art px. */
  ox(): number;
  /** Where the header sprite's top-left sits in the room, core art coords. */
  anchor(id: ObjectId): readonly [number, number] | null;
  /** The object's tight box in the room, core art coords. */
  box(id: ObjectId): Rect | null;
  /** The object's own pixels in the current layout, as an art-buffer-sized alpha mask. */
  mask(id: ObjectId): HTMLCanvasElement;
}

const PAPER = '#F5F1EA';
const IN_MS = 540;
const OUT_MS = 560;
/** Hand-off flags shared with the project page's inline script (src/pages/work/[slug].astro). */
export const ZOOM_KEY = 'room-zoom';
export const LEFT_KEY = 'room-left';

/** cubic-bezier(x1, y1, x2, y2) as a function of t. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const bx = (t: number) => 3 * x1 * (1 - t) * (1 - t) * t + 3 * x2 * (1 - t) * t * t + t * t * t;
  const by = (t: number) => 3 * y1 * (1 - t) * (1 - t) * t + 3 * y2 * (1 - t) * t * t + t * t * t;
  const dx = (t: number) => 3 * x1 * (1 - t) * (1 - 3 * t) + 3 * x2 * t * (2 - 3 * t) + 3 * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = bx(t) - x;
      if (Math.abs(e) < 1e-5) break;
      t = Math.min(1, Math.max(0, t - e / (dx(t) || 1e-6)));
    }
    return by(t);
  };
}
/** In: a beat of weight, a decisive push, settled well before the end. */
const easeIn = bezier(0.55, 0, 0.3, 1);
/** Out: moves at once, lands softly back in the room. */
const easeOut = bezier(0.3, 0, 0.2, 1);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Shot {
  id: ObjectId;
  slug: string;
  wrap: HTMLDivElement;
  bg: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  layer: HTMLCanvasElement;
  layerCtx: CanvasRenderingContext2D;
  mix: HTMLCanvasElement;
  mixCtx: CanvasRenderingContext2D;
  sprite: HTMLCanvasElement;
  /** The sprite as a real element: what the View Transition carries to the page header. */
  held: HTMLCanvasElement;
  sw: number;
  sh: number;
  /** Rows elsewhere on the page that carried this sprite's transition name; restored afterwards. */
  unnamed: HTMLElement[];
}

function spriteCanvas(id: ObjectId) {
  const s = spriteFor(id)!;
  const c = document.createElement('canvas');
  c.width = s.w;
  c.height = s.h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(s.w, s.h);
  for (let i = 0; i < s.d.length; i++) {
    const v = s.d[i];
    if (!v) continue;
    const hex = hexOf(v);
    img.data[i * 4] = parseInt(hex.slice(1, 3), 16);
    img.data[i * 4 + 1] = parseInt(hex.slice(3, 5), 16);
    img.data[i * 4 + 2] = parseInt(hex.slice(5, 7), 16);
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function createZoom(v: ZoomView) {
  let shot: Shot | null = null;
  let raf = 0;
  let safety = 0;
  let busy = false;

  const vtName = (slug: string) => `sprite-${slug}`;

  function build(id: ObjectId, slug: string): Shot {
    const wrap = document.createElement('div');
    wrap.className = 'room-zoom';
    wrap.setAttribute('aria-hidden', 'true');
    const bg = document.createElement('canvas');
    const sprite = spriteCanvas(id);
    const held = spriteCanvas(id);
    held.className = 'room-zoom-held';
    wrap.append(bg, held);
    document.body.append(wrap);
    const layer = document.createElement('canvas');
    const mix = document.createElement('canvas');
    const shot: Shot = {
      id, slug, wrap, bg, ctx: bg.getContext('2d')!, layer, layerCtx: layer.getContext('2d')!,
      mix, mixCtx: mix.getContext('2d')!,
      sprite, held, sw: sprite.width, sh: sprite.height, unnamed: [],
    };
    // A page can name only one element per transition name: lend this sprite's name to the overlay.
    document.querySelectorAll<HTMLElement>('[data-astro-transition-scope]').forEach((el) => {
      if (getComputedStyle(el).viewTransitionName === vtName(slug)) {
        el.style.viewTransitionName = 'none';
        shot.unnamed.push(el);
      }
    });
    return shot;
  }

  /** Camera for progress p: object goes from its place in the room (0) to the page header (1). */
  function camera(s: Shot, p: number) {
    const cr = v.canvas.getBoundingClientRect();
    const k0 = v.scale();
    const ox = v.ox();
    const [vx, vy] = v.visible();
    // Art (0, 0) on screen at rest.
    const o = { x: cr.left - vx * k0, y: cr.top - vy * k0 };
    const [ax, ay] = v.anchor(s.id)!;
    const A = [ax + ox, ay] as const;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const R = headerRect(document.documentElement.clientWidth, rem, s.sw, s.sh);
    const k1 = R.s;
    const c0x = o.x + (A[0] + s.sw / 2) * k0, c0y = o.y + (A[1] + s.sh / 2) * k0;
    const c1x = R.x + (s.sw * k1) / 2, c1y = R.y + (s.sh * k1) / 2;
    const k = k0 * Math.pow(k1 / k0, p);
    const cx = c0x + (c1x - c0x) * p, cy = c0y + (c1y - c0y) * p;
    return { k, k0, R, tx: cx - (A[0] + s.sw / 2) * k, ty: cy - (A[1] + s.sh / 2) * k, A, o, ox, cx, cy };
  }

  /**
   * One frame. `p` is the camera (0 in the room, 1 at the page header); `q` is the fade clock, linear
   * in time, so the room recedes at an even pace however the camera is eased.
   */
  function draw(s: Shot, p: number, q = p) {
    const art = v.art();
    if (!art) return;
    const cam = camera(s, p);
    const vw = s.wrap.clientWidth, vh = s.wrap.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (s.bg.width !== Math.round(vw * dpr) || s.bg.height !== Math.round(vh * dpr)) {
      s.bg.width = Math.round(vw * dpr);
      s.bg.height = Math.round(vh * dpr);
    }
    for (const c of [s.layer, s.mix])
      if (c.width !== art.width || c.height !== art.height) {
        c.width = art.width;
        c.height = art.height;
      }
    const g = s.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, s.bg.width, s.bg.height);
    // The page under the room fades out first, so the room is all there is.
    const cover = smooth(0, 0.45, q);
    if (cover > 0) {
      g.globalAlpha = cover;
      g.fillStyle = PAPER;
      g.fillRect(0, 0, s.bg.width, s.bg.height);
    }
    const x = cam.tx * dpr, y = cam.ty * dpr, w = art.width * cam.k * dpr, h = art.height * cam.k * dpr;
    // The room past the canvas's edges comes in as the camera pushes; at rest only the canvas shows.
    const grow = smooth(0, 0.3, q);
    if (grow > 0) {
      g.globalAlpha = grow;
      g.drawImage(art, x, y, w, h);
    }
    g.globalAlpha = 1;
    const [vx, vy, vw0, vh0] = v.visible();
    g.drawImage(art, vx, vy, vw0, vh0, x + vx * cam.k * dpr, y + vy * cam.k * dpr, vw0 * cam.k * dpr, vh0 * cam.k * dpr);
    // The room recedes into paper, the edges first.
    const dim = smooth(0.05, 0.8, q);
    if (dim > 0) {
      const r0 = Math.max(s.sw, s.sh) * cam.k * 0.6 * dpr;
      const r1 = r0 + Math.hypot(vw, vh) * 0.6 * dpr;
      const grad = g.createRadialGradient(cam.cx * dpr, cam.cy * dpr, r0, cam.cx * dpr, cam.cy * dpr, r1);
      grad.addColorStop(0, `rgba(245,241,234,${(dim * dim).toFixed(3)})`);
      grad.addColorStop(1, `rgba(245,241,234,${Math.min(1, dim * 1.7).toFixed(3)})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, s.bg.width, s.bg.height);
    }
    // The object itself never dims: its own lit pixels ride on top, and turn into the page's sprite
    // (day colors, the header's exact pixels). One premultiplied crossfade in art space, so pixels the
    // two share never thin out, and any that differ (Dish Watch's tucked camera) simply dissolve.
    const become = smooth(0.3, 0.7, q);
    const l = s.layerCtx, m = s.mixCtx;
    m.globalCompositeOperation = 'copy';
    if (become < 1) {
      l.globalCompositeOperation = 'copy';
      l.drawImage(art, 0, 0);
      l.globalCompositeOperation = 'destination-in';
      l.drawImage(v.mask(s.id), 0, 0);
      m.globalAlpha = 1 - become;
      m.drawImage(s.layer, 0, 0);
      m.globalCompositeOperation = 'lighter';
    } else m.clearRect(0, 0, s.mix.width, s.mix.height);
    if (become > 0) {
      m.globalAlpha = become;
      m.drawImage(s.sprite, cam.A[0], cam.A[1]);
    }
    m.globalAlpha = 1;
    m.globalCompositeOperation = 'source-over';
    g.drawImage(s.mix, x, y, w, h);
    g.globalAlpha = 1;
    // Tags and focus rings live in the DOM over the room: carry them with the camera and fade them.
    const f = cam.k / cam.k0;
    const ctx0 = cam.o.x + cam.ox * cam.k0, cty0 = cam.o.y;
    v.core.style.transformOrigin = '0 0';
    v.core.style.transform = `translate(${cam.tx + cam.ox * cam.k - ctx0}px, ${cam.ty - cty0}px) scale(${f})`;
    v.core.style.opacity = String(1 - smooth(0, 0.3, q));
    // The held sprite element shows only at rest, exactly where the page header will be.
    const at = p >= 1;
    s.held.style.left = cam.R.x + 'px';
    s.held.style.top = cam.R.y + 'px';
    s.held.style.width = cam.R.w + 'px';
    s.held.style.height = cam.R.h + 'px';
    s.held.style.visibility = at ? 'visible' : 'hidden';
    s.held.style.viewTransitionName = at ? vtName(s.slug) : 'none';
  }

  function run(s: Shot, dir: 1 | -1, ms: number, done: () => void, at?: [number, () => void]) {
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      if (at && t >= at[0]) {
        const f = at[1];
        at = undefined;
        f();
      }
      try {
        if (dir > 0) draw(s, easeIn(t), t);
        else draw(s, 1 - easeOut(t), 1 - t);
      } catch (e) {
        console.error('[room] zoom', e);
        return done();
      }
      if (t < 1) raf = requestAnimationFrame(step);
      else done();
    };
    raf = requestAnimationFrame(step);
  }

  function teardown() {
    cancelAnimationFrame(raf);
    clearTimeout(safety);
    if (shot) {
      shot.unnamed.forEach((el) => (el.style.viewTransitionName = ''));
      shot.wrap.remove();
      shot = null;
    }
    v.core.style.transform = '';
    v.core.style.transformOrigin = '';
    v.core.style.opacity = '';
    v.root.removeAttribute('data-zooming');
    busy = false;
  }

  /** Zoom into `id` and go to `href`. Throws only before anything is on screen. */
  function into(id: ObjectId, slug: string, href: string) {
    if (busy) return;
    if (!v.art() || !v.anchor(id) || !spriteFor(id)) return void location.assign(href);
    teardown();
    busy = true;
    const s = (shot = build(id, slug));
    v.root.setAttribute('data-zooming', '');
    draw(s, 0);
    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      try {
        sessionStorage.setItem(ZOOM_KEY, JSON.stringify({ slug, t: Date.now() }));
      } catch {}
      // The old page is captured for the transition at pageswap: make sure that's the landed frame.
      addEventListener('pageswap', () => shot === s && (cancelAnimationFrame(raf), draw(s, 1)), { once: true });
      location.assign(href);
      // If the page is somehow still here a while later (navigation refused, a download), let go.
      safety = window.setTimeout(() => {
        if (document.visibilityState === 'visible' && shot === s) out(s, null);
      }, 4000);
    };
    // Leave during the last, nearly still stretch of the zoom; pageswap snaps it to the landed frame.
    // A prerendered page (Chrome) swaps in at once, so that's late; elsewhere the fetch takes a moment.
    const lead = !('onpageswap' in window) ? undefined : HTMLScriptElement.supports?.('speculationrules') ? 0.88 : 0.74;
    run(s, 1, IN_MS, () => (draw(s, 1), go()), lead ? [lead, go] : undefined);
  }

  /** Run the zoom backwards from the page header into the room. */
  function out(s: Shot, vt: ViewTransition | null) {
    busy = true;
    v.root.setAttribute('data-zooming', '');
    draw(s, 1);
    const go = () => {
      document.documentElement.classList.remove('vt-zoom');
      run(s, -1, OUT_MS, teardown);
    };
    if (vt) {
      document.documentElement.classList.add('vt-zoom');
      vt.finished.then(go, go);
    } else go();
  }

  /** Is most of this object on screen right now? */
  function onScreen(id: ObjectId) {
    const b = v.box(id);
    if (!b) return false;
    const cr = v.canvas.getBoundingClientRect();
    const k = v.scale();
    const cy = cr.top - v.visible()[1] * k + (b[1] + b[3] / 2) * k;
    return cy > 0 && cy < innerHeight;
  }
  function rowOnScreen(slug: string) {
    for (const el of document.querySelectorAll<HTMLElement>('[data-astro-transition-scope]')) {
      if (el.closest('.room-zoom')) continue;
      if (getComputedStyle(el).viewTransitionName !== vtName(slug)) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) return true;
    }
    return false;
  }

  /**
   * The page was just revealed (bfcache restore or a fresh load) coming back from /work/<slug>/.
   * Must run synchronously inside `pagereveal`, before the transition captures this page.
   */
  function back(id: ObjectId | null, slug: string, vt: ViewTransition | null, still: boolean) {
    clearTimeout(safety);
    const had = shot && shot.slug === slug;
    if (!id || still || !v.art() || !v.anchor(id)) return teardown();
    if (!had) {
      teardown();
      // Not our zoom (the visitor came by the work list, say): only zoom out if the room is where
      // they're looking and the list's own transition isn't the better match.
      if (!onScreen(id) || rowOnScreen(slug)) return;
      shot = build(id, slug);
    }
    out(shot!, vt);
  }

  return { into, back, teardown, get busy() { return busy; } };
}
