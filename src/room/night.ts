/**
 * The 404's room: the same scene at night with Ezzy gone home and the lamp left on. It's a picture,
 * not the menu: no tags, no hover. The canvas draws at 1:1 and CSS scales it by whole pixels, so it
 * lines up exactly with the build-time poster underneath it. Stars twinkle and the lighthouse turns,
 * at a few frames a second; with reduced motion it stays the poster.
 */
import { Pix } from './gfx.ts';
import { LEVELS, palette32 } from './palette.ts';
import { drawScene, lightMask, LAYOUTS, staticState, type ObjectId } from './scene.ts';

/** Same breakpoint as the 404's CSS, where the picture switches to the tall layout. */
const TALL = '(max-width: 599px)';
const STEP_MS = 150;
/** Columns of room past each side, so it runs off both edges of the screen. */
export const MARGIN = { wide: 256, tall: 96 };

export function mountNight(root: HTMLElement, ids: ObjectId[]) {
  const canvas = root.querySelector<HTMLCanvasElement>('canvas')!;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const st = staticState('night', ids);
  st.away = true;
  st.still = false;
  const tall = matchMedia(TALL);
  let L: typeof LAYOUTS.wide | undefined;
  let pix = new Pix(1, 1), img = ctx.createImageData(1, 1);
  let mask: Uint8Array = new Uint8Array(1);
  const pals = Array.from({ length: LEVELS }, (_, lv) => palette32('night', lv));

  function layout() {
    const next = tall.matches ? LAYOUTS.tall : LAYOUTS.wide;
    if (next === L) return next;
    L = next;
    const w = L.w + MARGIN[L === LAYOUTS.tall ? 'tall' : 'wide'] * 2;
    canvas.width = w;
    canvas.height = L.h;
    pix = new Pix(w, L.h);
    img = ctx!.createImageData(w, L.h);
    mask = lightMask(L, w, 'night', st);
    return L;
  }
  function frame() {
    const L = layout();
    st.t = performance.now();
    drawScene(pix, L, st);
    const out = new Uint32Array(img.data.buffer);
    for (let i = 0; i < out.length; i++) out[i] = pals[mask[i]][pix.d[i]];
    ctx!.putImageData(img, 0, 0);
    root.setAttribute('data-live', '');
  }
  let visible = false;
  let timer = 0;
  function loop() {
    clearTimeout(timer);
    if (reduce.matches) {
      root.removeAttribute('data-live');
      return;
    }
    if (!visible || document.hidden) return;
    frame();
    timer = window.setTimeout(loop, STEP_MS);
  }
  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    loop();
  }).observe(root);
  reduce.addEventListener('change', loop);
  tall.addEventListener('change', loop);
  document.addEventListener('visibilitychange', loop);
}
