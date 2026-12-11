/**
 * Pictures open in place: the print lifts off the page to fill the screen, and goes back where it was. A tap
 * on it (or Escape, or anywhere) puts it back; where it's still bigger than the screen, a tap looks closer
 * first. Without this the same links just open the full-size file.
 */
const MS = 380;
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

export function lightbox(links: NodeListOf<HTMLAnchorElement>) {
  if (!links.length || !('showModal' in HTMLDialogElement.prototype)) return;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = document.createElement('dialog');
  box.className = 'lightbox';
  box.innerHTML = '<div class="lightbox-scroll"><img alt="" draggable="false"></div><p class="lightbox-cap"></p><button type="button" class="lightbox-x" aria-label="Close"><svg viewBox="0 0 9 9" width="18" height="18" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 0h2v1h1v1h1v1h1V2h1V1h1V0h2v2H8v1H7v1H6v1h1v1h1v1h1v2H7V8H6V7H5V6H4v1H3v1H2v1H0V7h1V6h1V5h1V4H2V3H1V2H0z"/></svg></button>';
  document.body.append(box);
  const pane = box.querySelector<HTMLElement>('.lightbox-scroll')!, big = box.querySelector('img')!, cap = box.querySelector('p')!;
  let from: HTMLImageElement | null = null, closing = false, moved = false;

  /** The print's place on the page, as a transform of the open one. */
  const home = () => {
    const a = from!.getBoundingClientRect(), b = big.getBoundingClientRect();
    return `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
  };
  const fit = () => {
    const w = Number(big.getAttribute('width')) || big.naturalWidth, h = Number(big.getAttribute('height')) || big.naturalHeight;
    const phone = innerWidth < 640;
    const svg = /\.svg/.test(big.src);
    const s = Math.min((innerWidth - (phone ? 0 : 64)) / w, (innerHeight - (phone ? 150 : 110)) / h, svg ? 9 : phone ? 9 : 1);
    Object.assign(big.style, { width: Math.round(w * s) + 'px', height: Math.round(h * s) + 'px' });
    // Is there more to see up close?
    const zoomable = svg || w > w * s * 1.25;
    box.toggleAttribute('data-zoomable', zoomable);
  };
  const unzoom = () => (box.removeAttribute('data-close-up'), fit());

  async function open(a: HTMLAnchorElement) {
    const img = a.querySelector('img');
    if (!img || box.open) return;
    from = img;
    closing = false;
    big.alt = img.alt;
    for (const k of ['width', 'height'] as const) big.setAttribute(k, img.getAttribute(k) ?? '');
    big.src = img.currentSrc || img.src;
    cap.textContent = a.closest('figure')?.querySelector('figcaption')?.textContent ?? '';
    await big.decode().catch(() => {});
    box.showModal();
    unzoom();
    box.setAttribute('data-up', '');
    img.style.visibility = 'hidden';
    if (!still()) await big.animate([{ transform: home() }, { transform: 'none' }], { duration: MS, easing: EASE }).finished.catch(() => {});
    // The sharp one, once it's here.
    const full = new Image();
    full.src = a.href;
    await full.decode().catch(() => {});
    if (from === img && !closing && full.naturalWidth) big.src = full.src;
  }
  async function close() {
    if (!box.open || closing || !from) return;
    closing = true;
    const img = from;
    const was = box.hasAttribute('data-close-up') ? big.getBoundingClientRect() : null;
    if (was) {
      unzoom();
      const b = big.getBoundingClientRect();
      if (!still()) big.animate([{ transform: `translate(${was.left - b.left}px, ${was.top - b.top}px) scale(${was.width / b.width})` }, { transform: home() }], { duration: MS * 0.8, easing: EASE, fill: 'forwards' });
    } else if (!still()) big.animate([{ transform: 'none' }, { transform: home() }], { duration: MS * 0.8, easing: EASE, fill: 'forwards' });
    box.removeAttribute('data-up');
    if (!still()) await new Promise((r) => setTimeout(r, MS * 0.8));
    img.style.visibility = '';
    box.close();
    big.getAnimations().forEach((x) => x.cancel());
    from = null;
    img.closest('a')?.focus({ preventScroll: true });
  }
  /** Closer, around where it was tapped; or back out. */
  function look(x: number, y: number) {
    const a = big.getBoundingClientRect();
    const fx = (x - a.left) / a.width, fy = (y - a.top) / a.height;
    if (box.hasAttribute('data-close-up')) unzoom();
    else {
      const svg = /\.svg/.test(big.src), w = Math.min(a.width * 2.6, svg ? Infinity : Math.max(Number(big.getAttribute('width')), a.width * 1.6));
      box.setAttribute('data-close-up', '');
      Object.assign(big.style, { width: w + 'px', height: w * (a.height / a.width) + 'px' });
      pane.scrollTo(big.offsetLeft + w * fx - innerWidth / 2, big.offsetTop + w * (a.height / a.width) * fy - innerHeight / 2);
    }
    const b = big.getBoundingClientRect();
    if (!still()) big.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 300, easing: EASE });
  }

  links.forEach((a) =>
    a.addEventListener('click', (e) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      void open(a);
    }),
  );
  // With a mouse, dragging a close-up moves it; a click that was really a drag isn't a click.
  pane.addEventListener('pointerdown', (e) => {
    moved = false;
    if (e.pointerType !== 'mouse' || e.button || !box.hasAttribute('data-close-up')) return;
    const x = e.clientX + pane.scrollLeft, y = e.clientY + pane.scrollTop;
    const move = (m: PointerEvent) => {
      if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > 5) moved = true;
      pane.scrollTo(x - m.clientX, y - m.clientY);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', () => removeEventListener('pointermove', move), { once: true });
  });
  box.addEventListener('click', (e) => {
    if (moved) return void (moved = false);
    if (e.target === big && box.hasAttribute('data-zoomable')) look(e.clientX, e.clientY);
    else void close();
  });
  box.addEventListener('cancel', (e) => (e.preventDefault(), void close()));
  addEventListener('resize', () => box.open && !closing && unzoom());
}
