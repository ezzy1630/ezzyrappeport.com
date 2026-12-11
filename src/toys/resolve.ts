/**
 * The top of a project page: the room's pixels turn into the real thing. The page opens on the same slice of
 * room the zoom landed on (the band). From the object outwards a wave crosses it: each art pixel pops over to
 * the color the real picture has there, then splits into smaller and smaller ones behind the wave, until what
 * is left is the picture itself. Leaving for the room, the same wave runs backwards, quickly.
 *
 * Needs `.hero[data-hero]` holding the band and `[data-real]`, with `[data-picture]` (an image or a canvas)
 * in it. Nothing here is required for the page to work: without it the real thing is simply shown.
 */
import { sound } from '../lib/sound.ts';

const IN_MS = 1050;
const OUT_MS = 260;
/** How much of the whole run one pixel's own change takes; the rest is the wave getting to it. */
const WINDOW = 0.46;

type Picture = HTMLImageElement | HTMLCanvasElement;
const sizeOf = (p: Picture) => (p instanceof HTMLImageElement ? [p.naturalWidth, p.naturalHeight] : [p.width, p.height]);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const frame = () => new Promise<number>((r) => requestAnimationFrame(r));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function mountHero(hero: HTMLElement) {
  const band = hero.querySelector<HTMLElement>('.band')!;
  const real = hero.querySelector<HTMLElement>('[data-real]')!;
  const picture = real.querySelector<Picture>('[data-picture]') ?? real.querySelector<Picture>('img');
  const sprite = band.querySelector<HTMLElement>('.sprite')!;
  const show = () => {
    hero.setAttribute('data-resolved', '');
    real.dispatchEvent(new CustomEvent('heroshown'));
  };
  const hide = () => hero.removeAttribute('data-resolved');

  // Leaving, the page goes back to the pixel band first, so the zoom back into the room has it to start from.
  addEventListener('pageswap', hide);
  addEventListener('pageshow', (e) => e.persisted && show());
  // With a moment to spare on the way back to the desk, it goes back the way it came (the page asks for this).
  hero.addEventListener('herounresolve', (e) => {
    if (!picture || still() || scrollY > 80 || !hero.hasAttribute('data-resolved')) return;
    (e as CustomEvent<{ done?: Promise<void> }>).detail.done = play(OUT_MS, true).catch(() => {});
  });

  if (!picture || still()) return show();
  if ((document as Document & { prerendering?: boolean }).prerendering)
    await new Promise((r) => document.addEventListener('prerenderingchange', r, { once: true }));
  // The zoom's hand-off finishes first; then a beat on the pixels, so they register as the object.
  await frame();
  await frame();
  const vt = (window as unknown as { heroArrival?: Promise<unknown> }).heroArrival;
  await Promise.race([vt ?? Promise.resolve(), wait(1200)]).catch(() => {});
  await Promise.race([picture instanceof HTMLImageElement ? picture.decode().catch(() => {}) : toyReady(real), wait(2500)]);
  await wait(80);
  if (hero.hasAttribute('data-resolved') || scrollY > innerHeight * 0.5) return show();
  try {
    sound.resolve();
    await play(IN_MS, false);
  } catch (e) {
    console.error('[hero]', e);
  }
  show();

  async function play(ms: number, back: boolean) {
    const H = hero.getBoundingClientRect(), P = picture!.getBoundingClientRect(), S = sprite.getBoundingClientRect();
    const [pw, ph] = sizeOf(picture!);
    if (!pw || !P.width) return;
    const style = getComputedStyle(band);
    const k = Number(style.getPropertyValue('--k')) || 8;
    const cx0 = Number(style.getPropertyValue('--cx')) || 0;
    // The cells sit on the band's own art pixels, so each one changes in place.
    const bandLeft = H.left + H.width / 2 - cx0 * k;
    const x0 = Math.floor((P.left - bandLeft) / k), y0 = Math.floor((P.top - H.top) / k);
    const cols = Math.ceil((P.right - bandLeft) / k) - x0, rows = Math.ceil((P.bottom - H.top) / k) - y0;
    const left = bandLeft + x0 * k - P.left, top = H.top + y0 * k - P.top;

    const make = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    const canvas = make(P.width * dpr, P.height * dpr);
    canvas.className = 'hero-pixels';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `left:${P.left - H.left}px;top:${P.top - H.top}px;width:${P.width}px;height:${P.height}px`;
    const g = canvas.getContext('2d')!;
    g.scale(dpr, dpr);

    // The picture in blocks of k, k/2, k/4, and itself, cropped as it is on the page (object-fit: cover, from the top).
    const fit = Math.max(P.width / pw, P.height / ph);
    const sizes = [k, k / 2, k / 4, 0];
    const tiers = sizes.map((size) => {
      const c = size ? make((cols * k) / size, (rows * k) / size) : make(cols * k * dpr, rows * k * dpr);
      const b = c.getContext('2d', { willReadFrequently: size === k })!;
      b.scale(c.width / (cols * k), c.height / (rows * k));
      b.imageSmoothingQuality = 'high';
      b.imageSmoothingEnabled = !(picture instanceof HTMLCanvasElement && !size);
      b.drawImage(picture!, (P.width - pw * fit) / 2 - left, -top, pw * fit, ph * fit);
      return c;
    });
    const src = tiers[0].getContext('2d')!.getImageData(0, 0, cols, rows).data;
    // Where each tier shows, one pixel per cell.
    const masks = tiers.slice(1).map(() => make(cols, rows));
    const layer = make(canvas.width, canvas.height);
    const lg = layer.getContext('2d')!;
    const imgs = masks.map((m) => m.getContext('2d')!.createImageData(cols, rows));

    // When each cell starts: nearest the object first, with some scatter so the front is ragged.
    const ocx = (S.left + S.width / 2 - P.left - left) / k, ocy = (S.top + S.height / 2 - P.top - top) / k;
    const far = Math.max(...[[0, 0], [cols, 0], [0, rows], [cols, rows]].map(([x, y]) => Math.hypot(x - ocx, y - ocy)));
    const at = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) at[y * cols + x] = ((Math.hypot(x + 0.5 - ocx, y + 0.5 - ocy) / far) * 0.82 + Math.random() * 0.18) * (1 - WINDOW);

    const paint = (t: number) => {
      g.clearRect(0, 0, P.width, P.height);
      const popping: number[] = [];
      for (let i = 0; i < at.length; i++) {
        const q = (t - at[i]) / WINDOW;
        // Whole pixels first, popping in; then halves, quarters, the real thing.
        const tier = q >= 0.86 ? 2 : q >= 0.7 ? 1 : q >= 0.52 ? 0 : -1;
        for (let n = 0; n < imgs.length; n++) imgs[n].data[i * 4 + 3] = n === tier ? 255 : 0;
        if (tier < 0 && q > 0) popping.push(i, q);
      }
      for (let n = 0; n < imgs.length; n++) {
        masks[n].getContext('2d')!.putImageData(imgs[n], 0, 0);
        lg.globalCompositeOperation = 'copy';
        lg.imageSmoothingEnabled = false;
        lg.drawImage(masks[n], left * dpr, top * dpr, cols * k * dpr, rows * k * dpr);
        lg.globalCompositeOperation = 'source-in';
        lg.drawImage(tiers[n + 1], left * dpr, top * dpr, cols * k * dpr, rows * k * dpr);
        g.drawImage(layer, 0, 0, P.width, P.height);
      }
      for (let n = 0; n < popping.length; n += 2) {
        const i = popping[n], q = Math.min(1, popping[n + 1] / 0.4);
        // Grows from its middle, a little past full, and settles; freshly turned ones catch the light.
        const s = q < 0.7 ? (q / 0.7) * 1.18 : 1.18 - ((q - 0.7) / 0.3) * 0.18;
        const lift = (1 - q) * 0.45;
        const c = (o: number) => Math.round(src[i * 4 + o] + (255 - src[i * 4 + o]) * lift);
        const w = k * s, x = left + (i % cols) * k + (k - w) / 2, y = top + Math.floor(i / cols) * k + (k - w) / 2;
        g.fillStyle = `rgb(${c(0)},${c(1)},${c(2)})`;
        g.fillRect(x, y, w + 0.5, w + 0.5);
      }
    };

    paint(back ? 1 : 0);
    hero.append(canvas);
    if (back) hide();
    const t0 = await frame();
    for (let t = 0; t < 1; ) {
      t = Math.min(1, ((await frame()) - t0) / ms);
      const e = back ? 1 - t : t * 0.5 + (0.5 - Math.cos(t * Math.PI) / 2) * 0.5;
      paint(Math.max(0, Math.min(1, e)));
    }
    if (!back) {
      show();
      await canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {});
    }
    canvas.remove();
  }
}

/** A playable hero says when its first picture is drawn. */
function toyReady(real: HTMLElement): Promise<void> {
  return new Promise((r) => {
    if (real.querySelector('[data-ready]')) return r();
    real.addEventListener('toyready', () => r(), { once: true });
  });
}
