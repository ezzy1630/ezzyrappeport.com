/**
 * Pictures on a project page come up like the top of it does: in big pixels that get smaller, sweeping across,
 * the first time each scrolls into view. Only pictures still below the fold when the page opens; with scripts
 * off, reduced motion, or a page coming back from history, they're simply there.
 */
const MS = 620;
/** How much of that one block's own sharpening takes; the rest is the sweep getting to it. */
const WINDOW = 0.5;
const TIERS = [1, 2, 4];

export function developImages(imgs: Iterable<HTMLImageElement>) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const img = e.target as HTMLImageElement;
        if (!img.dataset.develop) {
          // The first report says where it was when the page opened.
          if (e.boundingClientRect.top < innerHeight) io.unobserve(img);
          else {
            img.dataset.develop = 'waiting';
            img.style.opacity = '0';
          }
        } else if (e.isIntersecting) {
          io.unobserve(img);
          void develop(img).catch(() => {}).finally(() => (img.style.opacity = ''));
        }
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.01 },
  );
  for (const img of imgs) io.observe(img);
}

async function develop(img: HTMLImageElement) {
  await Promise.race([img.decode(), new Promise((r) => setTimeout(r, 3000))]);
  const w = img.clientWidth, h = img.clientHeight, box = img.offsetParent as HTMLElement | null;
  if (!w || !h || !img.naturalWidth || !box) return;
  const size = w < 500 ? 24 : 36;
  const cols = Math.ceil(w / size), rows = Math.ceil(h / size);
  // Scaled down off the main thread: some of these are big.
  const sharp = await createImageBitmap(img, { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' });
  const make = (cw: number, ch: number) => Object.assign(document.createElement('canvas'), { width: cw, height: ch });
  const tiers = TIERS.map((n) => {
    const c = make(cols * n, rows * n), g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(sharp, 0, 0, (w / size) * n, (h / size) * n);
    return c;
  });
  const canvas = make(w, h), g = canvas.getContext('2d')!;
  canvas.className = 'developing';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `position:absolute;left:${img.offsetLeft}px;top:${img.offsetTop}px;width:${w}px;height:${h}px;pointer-events:none`;
  g.imageSmoothingEnabled = false;
  const at = Float32Array.from({ length: cols * rows }, (_, i) => (((i % cols) / cols) * 0.55 + (Math.floor(i / cols) / rows) * 0.25 + Math.random() * 0.2) * (1 - WINDOW));
  const paint = (t: number) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < at.length; i++) {
      const q = (t - at[i]) / WINDOW;
      // Not there yet, or already sharp: whatever is behind shows (the empty print, or the picture itself).
      if (q < 0 || q >= 1) continue;
      const x = i % cols, y = Math.floor(i / cols), tier = Math.min(TIERS.length - 1, Math.floor(q * TIERS.length)), n = TIERS[tier];
      g.drawImage(tiers[tier], x * n, y * n, n, n, x * size, y * size, size, size);
    }
  };
  // The picture comes through block by block, under the pixels.
  const reveal = (t: number) => {
    const m = mask.getContext('2d')!;
    const px = m.createImageData(cols, rows);
    for (let i = 0; i < at.length; i++) px.data[i * 4 + 3] = t - at[i] >= WINDOW ? 255 : 0;
    m.putImageData(px, 0, 0);
    g.globalCompositeOperation = 'destination-over';
    lg.globalCompositeOperation = 'copy';
    lg.drawImage(mask, 0, 0, cols * size, rows * size);
    lg.globalCompositeOperation = 'source-in';
    lg.drawImage(sharp, 0, 0);
    g.drawImage(layer, 0, 0);
    g.globalCompositeOperation = 'source-over';
  };
  const mask = make(cols, rows), layer = make(w, h), lg = layer.getContext('2d')!;
  lg.imageSmoothingEnabled = false;
  img.after(canvas);
  await new Promise<void>((done) => {
    let t0 = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - (t0 ||= now)) / MS);
      if (t >= 1 || !canvas.isConnected) return done();
      paint(t);
      reveal(t);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  img.style.opacity = '';
  await canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.catch(() => {});
  canvas.remove();
  sharp.close();
}
