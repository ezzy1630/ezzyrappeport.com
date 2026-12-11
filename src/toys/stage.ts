/**
 * What the pixel toys on the project pages share: a canvas of big pixels in the room's palette that fills its
 * box, a clock that only runs while it's on screen (and not at all under reduced motion), and pointer
 * positions in art pixels.
 */
import { Pix } from '../room/gfx.ts';
import { KEYS, hexOf } from '../room/palette.ts';

const pack = (hex: string) => (255 << 24) | (parseInt(hex.slice(5, 7), 16) << 16) | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16);
const PALETTE = Uint32Array.from(KEYS, (_, i) => pack(hexOf(i)));

interface Options {
  /** CSS px per art pixel, on phones and on anything wider. */
  cell?: readonly [number, number];
  /** Colors past the room's palette; the first is index `EXTRA`. */
  colors?: readonly string[];
  /** Pixels left undrawn are see-through. */
  clear?: boolean;
  /** The canvas has this many art pixels now. Runs before the first frame and whenever the box changes. */
  layout(w: number, h: number): void;
  /** Moves things along by `dt` ms. */
  step(dt: number): void;
  draw(p: Pix): void;
  /** Something was pressed, at this art pixel. */
  press?(x: number, y: number): void;
  /** Whether this art pixel does something when pressed (the cursor says so). */
  hot?(x: number, y: number): boolean;
}

/** The palette index of a toy's first extra color. */
export const EXTRA = KEYS.length;

export class Stage {
  p = new Pix(1, 1);
  /** ms of play so far. */
  now = 0;
  cell = 4;
  readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private img = new ImageData(1, 1);
  private out = new Uint32Array(1);
  private raf = 0;
  private last = 0;
  private seen = false;
  readonly canvas: HTMLCanvasElement;
  private pal: Uint32Array;
  readonly root: HTMLElement;
  private view: HTMLElement;
  private o: Options;

  constructor(root: HTMLElement, o: Options) {
    this.root = root;
    this.o = o;
    this.view = root.querySelector<HTMLElement>('[data-view]')!;
    this.canvas = this.view.querySelector<HTMLCanvasElement>('[data-picture]')!;
    this.pal = Uint32Array.from([...PALETTE, ...(o.colors ?? []).map(pack)]);
    if (o.clear) this.pal[0] = 0;
    const at = (e: PointerEvent | MouseEvent) => {
      const r = this.canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / this.cell, (e.clientY - r.top) / this.cell] as const;
    };
    if (o.press)
      this.canvas.addEventListener('click', (e) => {
        o.press!(...at(e));
        this.refresh();
      });
    if (o.hot) this.canvas.addEventListener('pointermove', (e) => (this.canvas.style.cursor = o.hot!(...at(e)) ? 'pointer' : ''));
    new ResizeObserver(() => this.measure()).observe(this.view);
    new IntersectionObserver((es) => {
      this.seen = es[es.length - 1].isIntersecting;
      this.wake();
    }).observe(this.view);
    document.addEventListener('visibilitychange', () => this.wake());
  }

  private measure() {
    const W = this.view.clientWidth, H = this.view.clientHeight;
    if (!W || !H) return;
    const [small, big] = this.o.cell ?? [3, 4];
    this.cell = W < 560 ? small : big;
    const w = Math.ceil(W / this.cell), h = Math.ceil(H / this.cell);
    if (w === this.p.w && h === this.p.h) return;
    this.p = new Pix(w, h);
    this.img = new ImageData(w, h);
    this.out = new Uint32Array(this.img.data.buffer);
    Object.assign(this.canvas, { width: w, height: h });
    Object.assign(this.canvas.style, { width: w * this.cell + 'px', height: h * this.cell + 'px' });
    this.o.layout(w, h);
    this.paint();
  }

  private paint() {
    const { p, out, pal } = this;
    p.d.fill(0);
    this.o.draw(p);
    for (let i = 0; i < out.length; i++) out[i] = pal[p.d[i]];
    this.canvas.getContext('2d')!.putImageData(this.img, 0, 0);
    if (!this.root.hasAttribute('data-ready')) {
      this.root.setAttribute('data-ready', '');
      this.root.dispatchEvent(new CustomEvent('toyready', { bubbles: true }));
    }
  }

  /** Something changed from outside the clock. Under reduced motion, what was asked for is played to its end at once. */
  refresh(ms = 4000) {
    if (!this.still) return this.wake();
    for (let t = 0; t < ms; t += 50) this.tick(50);
    this.paint();
  }
  private tick(dt: number) {
    this.now += dt;
    this.o.step(dt);
  }
  private wake() {
    if (this.raf || !this.seen || document.hidden || this.still) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }
  private frame = (ts: number) => {
    this.raf = 0;
    if (!this.seen || document.hidden) return;
    this.tick(Math.min(50, ts - (this.last || ts)));
    this.last = ts;
    this.paint();
    this.raf = requestAnimationFrame(this.frame);
  };
}

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smooth = (t: number) => ((t = clamp(t)), t * t * (3 - 2 * t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Overshoots a little and settles. */
export const spring = (t: number) => ((t = clamp(t)), 1 - Math.exp(-6 * t) * Math.cos(9 * t) * (1 - t));
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
