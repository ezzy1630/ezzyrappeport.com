/**
 * Downright's page opens on a web version of its window. It arrives on the Markdown source and swipes over to the
 * document, the way a two-finger swipe does in the app; from there it can be read, typed in, swiped, themed, and
 * edited by a pretend agent while you watch.
 */
import { sound } from '../lib/sound.ts';
import { siteTheme } from '../lib/theme.ts';
import { THEMES, type Theme } from './themes.ts';

interface Doc { name: string; text: string }
/** What the agent does to plan.md, in order: [what's there, what it becomes]. */
const EDITS: [string, string][] = [
  ['- [ ] Find the cause', '- [x] Find the cause'],
  ['*Still looking.*', 'The session cookie expires **an hour early**, so people get signed out in the middle of things.'],
  ['- [ ] Write a failing test', '- [x] Write a failing test'],
  ['- [ ] Fix it', '- [x] Fix it'],
];
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function mountDownright(root: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const win = $('[data-win]'), page = $('[data-page]'), track = $('[data-track]'), ink = $('[data-ink]'), rail = $('[data-rail]');
  const notice = $('[data-notice]'), undo = $<HTMLButtonElement>('[data-undo]'), agent = $<HTMLButtonElement>('[data-agent]');
  const picture = $<HTMLCanvasElement>('[data-picture]'), say = $('[data-say]'), count = $('[data-count]'), name = $('[data-name]');
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-tab]')];
  const modes = [...root.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  const panes = [...root.querySelectorAll<HTMLElement>('[data-pane]')];
  const swatch = $<HTMLButtonElement>('[data-swatch]');
  const hero = root.closest<HTMLElement>('[data-hero]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const docs: Doc[] = JSON.parse(root.dataset.docs!);
  const first = docs[0].text;
  let tab = 0, touched = false, run = 0;

  const { createPair } = await import('./livedown.ts');
  const pair = createPair(panes[0], panes[1], (text, byHand) => {
    docs[tab].text = text;
    tell();
    if (!byHand) return;
    touched = true;
    sound.key();
  });

  /* ------------------------------------------------------------------ theme */

  let theme: Theme = THEMES[0], picked = false;
  function wear(t: Theme) {
    theme = t;
    const vars: Record<string, string> = { bg: t.bg, surface: t.surface, text: t.text, soft: t.soft, faint: t.faint, heading: t.heading, accent: t.accent, link: t.link, line: t.rule, sel: t.selection, code: t.code, quote: t.quote, tick: t.tick, 'tick-on': t.tickOn, added: t.added };
    for (const [k, v] of Object.entries(vars)) root.style.setProperty('--' + k, v);
    win.style.colorScheme = t.dark ? 'dark' : 'light';
    docs.forEach((_, i) => mini(i));
  }
  const follow = () => picked || wear(THEMES[siteTheme()?.night ? 1 : 0]);
  swatch.addEventListener('click', () => {
    picked = touched = true;
    wear(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]);
    say.textContent = theme.name;
    sound.tick();
  });
  new MutationObserver(follow).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /** A tab's icon is its document, very small. */
  function mini(i: number) {
    const g = tabs[i].querySelector('canvas')!.getContext('2d')!;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.fillStyle = theme.dark ? theme.surface : '#fff';
    g.fillRect(0, 0, 44, 56);
    let y = 6;
    for (const line of docs[i].text.split('\n')) {
      if (y > 52) break;
      if (!line.trim()) { y += 2; continue; }
      const h = line.startsWith('# ') ? 5 : line.startsWith('## ') ? 4 : 2;
      const box = /^- \[([ x])\]/.exec(line);
      g.globalAlpha = h > 2 ? 1 : 0.55;
      g.fillStyle = h > 2 ? theme.heading : theme.soft;
      let x = 5;
      if (box || line.startsWith('- ')) {
        g.globalAlpha = 1;
        g.fillStyle = box ? theme.accent : theme.soft;
        g.fillRect(x, y - (box ? 1 : 0), box ? 4 : 2, box ? 4 : 2);
        g.globalAlpha = box?.[1] === 'x' ? 0.3 : 0.55;
        g.fillStyle = theme.soft;
        x += 6;
      }
      const w = Math.min(39 - x, line.length * (h > 2 ? 1.5 : 0.75));
      for (let n = 0, left = line.length * 0.75; n < (h > 2 || box ? 1 : 3) && left > 2 && y < 52; n++, left -= 34) {
        g.fillRect(x, y, n || h > 2 ? Math.min(34, Math.max(4, h > 2 ? w : left)) : w, h);
        y += h + 2;
      }
      y += h > 2 ? 2 : 1;
    }
    g.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ the text */

  let heads: number[] = [];
  let telling = 0;
  function tell() {
    if (telling) return;
    telling = requestAnimationFrame(() => {
      telling = 0;
      const text = docs[tab].text;
      const n = text.match(/[\p{L}\p{N}’']+/gu)?.length ?? 0;
      count.textContent = `${n} ${n === 1 ? 'word' : 'words'}`;
      mini(tab);
      heads = [...text.matchAll(/^#{1,3} /gm)].map((m) => m.index);
      while (rail.children.length > heads.length) rail.lastChild!.remove();
      while (rail.children.length < heads.length) {
        const b = document.createElement('button');
        b.type = 'button';
        b.tabIndex = -1;
        rail.append(b);
      }
      section();
    });
  }
  const at = () => (pos < 0.5 ? pair.doc : pair.src);
  /** Which section is on screen. */
  function section() {
    const v = at(), s = v.scrollDOM;
    const end = s.scrollTop + s.clientHeight >= s.scrollHeight - 2 && s.scrollTop > 0;
    let on = 0;
    heads.forEach((h, i) => { if (v.lineBlockAt(Math.min(h, v.state.doc.length)).top <= s.scrollTop + 40) on = i; });
    if (end) on = heads.length - 1;
    [...rail.children].forEach((b, i) => b.toggleAttribute('data-on', i === on));
  }
  for (const v of [pair.doc, pair.src]) v.scrollDOM.addEventListener('scroll', section, { passive: true });
  rail.addEventListener('pointermove', (e) => {
    for (const b of rail.children as unknown as Iterable<HTMLElement>) {
      const r = b.getBoundingClientRect();
      b.style.setProperty('--near', String(Math.max(0, 1 - Math.abs(e.clientY - r.top - r.height / 2) / 44)));
    }
  });
  rail.addEventListener('pointerleave', () => ([...rail.children] as HTMLElement[]).forEach((b) => b.style.removeProperty('--near')));
  rail.addEventListener('click', (e) => {
    const i = [...rail.children].indexOf((e.target as HTMLElement).closest('button')!);
    if (i < 0) return;
    touched = true;
    const v = at();
    v.scrollDOM.scrollTo({ top: i ? v.lineBlockAt(heads[i]).top + 14 : 0, behavior: still.matches ? 'auto' : 'smooth' });
    sound.tick();
  });

  function open(i: number) {
    run++;
    hush();
    tab = i;
    pair.load(docs[i].text);
    name.textContent = docs[i].name;
    tabs.forEach((t, n) => t.setAttribute('aria-pressed', String(n === i)));
    tell();
    if (!still.matches)
      for (const p of panes) p.firstElementChild!.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' });
  }
  tabs.forEach((t, i) => t.addEventListener('click', () => { touched = true; if (i !== tab) (sound.flip(true), open(i)); }));

  /* ------------------------------------------------------------------ document <-> source: a swipe with a spring in it */

  let pos = 0, goal = 0, vel = 0, held = false, raf = 0, last = 0;
  function place() {
    const p = Math.max(-0.06, Math.min(1.06, pos));
    track.style.transform = `translate3d(${-p * 50}%, 0, 0)`;
    ink.style.transform = `translateX(${p * 100}%)`;
    rail.style.opacity = String(Math.max(0, 1 - p * 3));
  }
  function step(t: number) {
    const dt = Math.min(0.032, (t - last) / 1000 || 0.016);
    last = t;
    if (!held) {
      vel += ((goal - pos) * 190 - vel * 25) * dt;
      pos += vel * dt;
    }
    const done = !held && Math.abs(goal - pos) < 0.0005 && Math.abs(vel) < 0.005;
    if (done) (pos = goal), (vel = 0);
    place();
    raf = held || !done ? requestAnimationFrame(step) : 0;
    if (done) rest();
  }
  const kick = () => raf || ((last = performance.now()), (raf = requestAnimationFrame(step)));
  function rest() {
    panes.forEach((p, i) => (p.inert = i !== goal));
    section();
  }
  function begin() {
    panes.forEach((p) => (p.inert = false));
    if (pos < 0.02 || pos > 0.98) pair.align(pos < 0.5 ? 0 : 1);
  }
  function go(n: 0 | 1, quiet = false) {
    begin();
    goal = n;
    modes.forEach((m, i) => m.setAttribute('aria-pressed', String(i === n)));
    if (!quiet) sound.tick();
    if (still.matches) ((pos = n), place(), rest());
    else kick();
  }
  const settle = () => {
    held = false;
    go(Math.abs(vel) > 0.7 ? (vel > 0 ? 1 : 0) : pos > 0.5 ? 1 : 0, true);
  };
  modes.forEach((m, i) => m.addEventListener('click', () => { touched = true; go(i as 0 | 1); }));

  // Two fingers on a trackpad.
  let wheeling = 0;
  page.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (!held) begin();
    touched = held = true;
    const d = e.deltaX / page.clientWidth;
    vel = vel * 0.6 + d * 24;
    pos = Math.max(-0.06, Math.min(1.06, pos + d));
    kick();
    clearTimeout(wheeling);
    wheeling = window.setTimeout(settle, 90);
  }, { passive: false });
  // A finger on a phone.
  let grip: { x: number; y: number; from: number; on: boolean; px: number; pt: number } | null = null;
  page.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    grip = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, from: pos, on: false, px: t.clientX, pt: e.timeStamp } : null;
  }, { passive: true });
  page.addEventListener('touchmove', (e) => {
    if (!grip) return;
    const t = e.touches[0], dx = t.clientX - grip.x, dy = t.clientY - grip.y;
    if (!grip.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return void (grip = null);
      if (Math.abs(dx) < 12) return;
      grip.on = touched = held = true;
      grip.from = pos;
      grip.x = t.clientX;
      vel = 0;
      begin();
      kick();
    }
    if (e.cancelable) e.preventDefault();
    const dt = Math.max(1, e.timeStamp - grip.pt) / 1000;
    vel = vel * 0.5 + ((grip.px - t.clientX) / page.clientWidth / dt) * 0.5;
    grip.px = t.clientX;
    grip.pt = e.timeStamp;
    pos = Math.max(-0.06, Math.min(1.06, grip.from - (t.clientX - grip.x) / page.clientWidth));
  }, { passive: false });
  for (const type of ['touchend', 'touchcancel'] as const) page.addEventListener(type, () => { if (grip?.on) settle(); grip = null; });
  page.addEventListener('pointerdown', () => (touched = true));

  /* ------------------------------------------------------------------ the agent: it writes to the file, you keep reading */

  const hush = () => (notice.removeAttribute('data-show'), notice.removeAttribute('data-busy'), (undo.hidden = true));
  async function edit() {
    if (tab !== 0) ((docs[0].text = first), open(0));
    else if (docs[0].text !== first) ((docs[0].text = first), open(0));
    if (pos > 0.5) go(0, true);
    const mine = ++run;
    const over = () => mine !== run || !root.isConnected;
    agent.disabled = true;
    undo.hidden = true;
    say.textContent = 'An agent is editing plan.md';
    notice.toggleAttribute('data-busy', true);
    notice.setAttribute('data-show', '');
    try {
      for (const [was, becomes] of EDITS) {
        await wait(still.matches ? 0 : 620);
        if (over()) return;
        const from = pair.doc.state.doc.toString().indexOf(was);
        if (from < 0) continue;
        if (was.startsWith('- [')) pair.write(from + 3, from + 4, 'x');
        else {
          // A sentence arrives a few letters at a time.
          pair.write(from, from + was.length, '');
          for (let i = 0; i < becomes.length; i += 3) {
            pair.write(from + i, from + i, becomes.slice(i, i + 3));
            if (i % 9 === 0) sound.key();
            if (!still.matches) await wait(26);
            if (over()) return;
          }
        }
        sound.set();
      }
      notice.removeAttribute('data-busy');
      say.textContent = '4 lines changed';
      undo.hidden = false;
      setTimeout(() => over() || pair.settle(), 9000);
    } finally {
      notice.removeAttribute('data-busy');
      agent.disabled = false;
    }
  }
  agent.addEventListener('click', () => { touched = true; void edit(); });
  undo.addEventListener('click', () => { docs[0].text = first; say.textContent = 'Back as it was.'; sound.flip(false); open(0); });

  /* ------------------------------------------------------------------ first sight */

  follow();
  pair.load(first);
  tell();
  // It opens on the source, and swipes over to the document once the pixels have turned into it.
  if (!still.matches) (pos = goal = 1), modes.forEach((m, i) => m.setAttribute('aria-pressed', String(i === 1)));
  place();
  rest();
  await Promise.race([document.fonts.ready, wait(800)]);
  const paint = () => void portrait(win, page, picture);
  paint();
  root.setAttribute('data-ready', '');
  root.dispatchEvent(new CustomEvent('toyready', { bubbles: true }));
  const shown = async () => {
    root.setAttribute('data-shown', '');
    if (still.matches) return;
    await wait(650);
    if (!touched) go(0, true);
    await wait(1900);
    if (!touched && tab === 0) void edit();
  };
  if (!hero || hero.hasAttribute('data-resolved')) void shown();
  else {
    root.closest('[data-real]')!.addEventListener('heroshown', () => void shown(), { once: true });
    // Going back to the desk, the pixels start from the window as it is now.
    hero.addEventListener('herounresolve', paint, true);
  }
}

/**
 * A picture of the window, for its pixels to be made of: every box and word, drawn where the page has them.
 */
function portrait(win: HTMLElement, page: HTMLElement, canvas: HTMLCanvasElement) {
  const W = win.getBoundingClientRect(), P = page.getBoundingClientRect();
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W.width * dpr);
  canvas.height = Math.round(W.height * dpr);
  const g = canvas.getContext('2d')!;
  g.scale(dpr, dpr);
  g.translate(-W.left, -W.top);
  g.textBaseline = 'alphabetic';
  const draw = (root: HTMLElement) => {
    for (const el of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
      if (el.closest('.rail')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      if (el instanceof HTMLCanvasElement) {
        g.drawImage(el, r.left, r.top, r.width, r.height);
        continue;
      }
      const s = getComputedStyle(el);
      const path = () => (g.beginPath(), g.roundRect(r.left, r.top, r.width, r.height, Math.min(r.height / 2, parseFloat(s.borderRadius) || 0)));
      if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') (path(), (g.fillStyle = s.backgroundColor), g.fill());
      if (el.matches('.dr-task')) (path(), (g.strokeStyle = s.color), (g.globalAlpha = 0.6), (g.lineWidth = 1.5), g.stroke(), (g.globalAlpha = 1));
      g.fillStyle = s.color;
      g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      for (const n of el.childNodes) {
        if (n.nodeType !== 3) continue;
        for (const m of n.nodeValue!.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(n, m.index);
          range.setEnd(n, m.index + m[0].length);
          const b = range.getBoundingClientRect();
          if (!b.width) continue;
          const f = g.measureText('x');
          const up = f.fontBoundingBoxAscent, down = f.fontBoundingBoxDescent;
          g.fillText(m[0], b.left, b.top + (b.height - up - down) / 2 + up);
        }
      }
    }
  };
  for (const el of win.children as unknown as Iterable<HTMLElement>) if (!el.contains(page)) draw(el);
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = getComputedStyle(win).backgroundColor;
  g.fillRect(W.left, W.top, W.width, W.height);
  g.globalCompositeOperation = 'source-over';
  draw(win.querySelector<HTMLElement>('.tabs')!);
  g.save();
  g.beginPath();
  g.rect(P.left, P.top, P.width, P.height);
  g.clip();
  draw(page);
  g.restore();
}
