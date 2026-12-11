/**
 * The room in the browser: canvas renderer, the menu behavior, the desk-over-time scrubber,
 * the live window, and the paper tags' spring physics. No dependencies.
 *
 * Rendering: drawScene() writes palette indices into an art-resolution buffer, the light mask picks
 * a palette per pixel, and the frame is blitted to the visible canvas at an integer device scale with
 * smoothing off. Opening a project zooms from the object into its page: see zoom.ts.
 */
import { Pix } from './gfx.ts';
import { glowStrength, LEVELS, LIGHT, palette32, SCREEN_TINT, type Glow, type Phase } from './palette.ts';
import { drawScene, lampLit, lampOn, lightMask, screenRect, CHEER_MS, GULL_MS, HOP_MS, LAYOUTS, type Layout, type ObjectId, type Rect, type SceneState } from './scene.ts';
import { pacificToday, PHASE_SUN, phaseOf, sunPosition, weatherFromCode, type Sun, type Weather } from './sky.ts';
import type { LiveData, PublicCommit, RoomProject } from './contract.ts';
import { commitAge, liveCommits } from '../lib/commits.ts';
import { DEFAULT_LOOK, LOOKS, type Look } from './sprites/ezzy-heads.ts';
import { COLORS, DEFAULT_COLOR, DEFAULT_OUTFIT, OUTFITS, type ColorName, type OutfitName } from './sprites/ezzy.ts';
import { spriteAnchor } from './sprites/index.ts';
import { createZoom, LEFT_KEY } from './zoom.ts';
import { HANGING, notePixels } from './board.ts';
import { fetchActivity, tagText, type Activity } from './presence.ts';
import { SECTION, Tunnel } from './tunnel.ts';
import { sound } from '../lib/sound.ts';
import { siteTheme } from '../lib/theme.ts';

export interface RoomConfig {
  projects: RoomProject[];
  live: LiveData;
  location: { lat: number; lon: number; timeZone: string };
  /** Honor ?t=21:00, ?w=fog, ?now=push|busy|doze, ?ezzy=a|b|c|d, ?outfit=hoodie|polo and ?color=forest|cobalt|cream overrides (dev and the room lab only). */
  overrides: boolean;
}

interface TagState {
  el: HTMLElement;
  rest: number;
  a: number;
  v: number;
}

const DAY = 86400000;

const pickLook = (v: string | null): Look => (v && v in LOOKS ? (v as Look) : DEFAULT_LOOK);
const pickOutfit = (v: string | null): OutfitName => (v && v in OUTFITS ? (v as OutfitName) : DEFAULT_OUTFIT);
const pickColor = (v: string | null): ColorName => (v && v in COLORS ? (v as ColorName) : DEFAULT_COLOR);
const now = () => performance.now();

export function mountRoom(root: HTMLElement, cfg: RoomConfig) {
  const stage = root.querySelector<HTMLElement>('[data-stage]')!;
  const core = root.querySelector<HTMLElement>('[data-core]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-canvas]')!;
  const card = root.querySelector<HTMLElement>('[data-card]')!;
  const cardName = card.querySelector<HTMLElement>('[data-card-name]')!;
  const cardLine = card.querySelector<HTMLElement>('[data-card-line]')!;
  const cardMeta = card.querySelector<HTMLElement>('[data-card-meta]')!;
  const cardOpen = card.querySelector<HTMLAnchorElement>('[data-card-open]')!;
  const cardAbout = card.querySelector<HTMLAnchorElement>('[data-card-about]');
  const ezzyHit = root.querySelector<HTMLElement>('[data-ezzy]')!;
  const timeline = root.querySelector<HTMLElement>('[data-timeline]');
  const range = timeline?.querySelector<HTMLInputElement>('input[type=range]') ?? null;
  const when = timeline?.querySelector<HTMLElement>('[data-when]') ?? null;
  const todayBtn = timeline?.querySelector<HTMLButtonElement>('[data-today]') ?? null;
  const pill = timeline?.querySelector<HTMLElement>('[data-pill]') ?? null;
  // The wall switch, and the pendant lamp over the desk (wide room only), both flip night mode.
  const switchBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-switch]')];
  const imacHit = root.querySelector<HTMLElement>('[data-imac]');
  const ezzyTag = ezzyHit.querySelector<HTMLElement>('[data-ezzy-tag]');
  const boardBtn = root.querySelector<HTMLButtonElement>('[data-board]');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const links = new Map<ObjectId, HTMLAnchorElement>();
  root.querySelectorAll<HTMLAnchorElement>('a[data-id]').forEach((a) => links.set(a.dataset.id as ObjectId, a));
  const projects = new Map<ObjectId, RoomProject>(cfg.projects.map((p) => [p.sprite as ObjectId, p]));
  const tags = new Map<ObjectId, TagState>();
  links.forEach((a, id) => {
    const el = a.querySelector<HTMLElement>('[data-tag]');
    if (el) {
      const rest = Number(el.dataset.rest ?? 0);
      tags.set(id, { el, rest, a: rest, v: 0 });
    }
  });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const qs = new URLSearchParams(location.search);

  // The list can refresh while the Mac is showing one of its old entries.
  let commits = cfg.live.recentCommits?.length ? cfg.live.recentCommits : cfg.live.latestCommit ? [cfg.live.latestCommit] : [];
  let shownCommit: PublicCommit | undefined = commits[0];
  const st: SceneState = {
    t: 0,
    phase: 'day',
    sun: PHASE_SUN.day,
    weather: null,
    objects: new Map(),
    active: null,
    activeT0: 0,
    ezzy: 'type',
    look: pickLook(cfg.overrides ? qs.get('ezzy') : null),
    outfit: pickOutfit(cfg.overrides ? qs.get('outfit') : null),
    color: pickColor(cfg.overrides ? qs.get('color') : null),
    typing: false,
    commit: shownCommit ? screenCommit(shownCommit, true) : null,
    typed: 0,
    stars: typeof cfg.live.downrightStars === 'number',
    still: reduce.matches,
  };

  function screenCommit(c: PublicCommit, latest: boolean): NonNullable<SceneState['commit']> {
    const age = commitAge(c.date, cfg.location.timeZone);
    return { repo: c.repo.split('/').pop() ?? '', message: c.message.split('\n')[0], latest, age: age.text, fresh: age.fresh };
  }
  let commitShown = false;
  let boostUntil = 0;

  /* ---------------------------------------------------------------- time of day and weather */

  function clockDate(): Date {
    const t = cfg.overrides ? qs.get('t') : null;
    return (t && pacificToday(t, cfg.location.timeZone)) || new Date();
  }
  function updatePhase() {
    const forced = cfg.overrides ? qs.get('t') : null;
    const named = forced && ['morning', 'day', 'dusk', 'night'].includes(forced) ? (forced as Phase) : null;
    const realSun = named ? PHASE_SUN[named] : sunPosition(clockDate(), cfg.location.lat, cfg.location.lon);
    const real = phaseOf(realSun);
    // The page follows the room's sky, unless the visitor has flipped the switch: then the room follows them.
    // A ?t= override (dev, the room lab) is a pretend sky: it mustn't touch the visitor's real theme.
    const theme = siteTheme();
    if (!forced) theme?.sync(real === 'night');
    const phase: Phase = theme?.forced?.mode ?? real;
    // A flipped switch shows its own sky: a stand-in noon or midnight when it disagrees with the real one.
    const sun: Sun = phase === real ? realSun : PHASE_SUN[phase];
    for (const b of switchBtns) b.setAttribute('aria-pressed', String(phase === 'night'));
    root.toggleAttribute('data-dark', lampLit(phase, sun));
    const moved = Math.abs(sun.el - st.sun.el) > 0.05 || Math.abs(sun.az - st.sun.az) > 0.05;
    if (phase !== st.phase || moved) {
      st.phase = phase;
      st.sun = sun;
      root.dataset.phase = phase;
      rebuild();
      paintStill();
    }
  }

  // The light switch: the whole site goes over to the night desk, or back to day paper.
  // Switched on, the lamp catches with a flicker: out, on, out, then on for good.
  let flickers: number[] = [];
  function flicker() {
    flickers.forEach(clearTimeout);
    flickers = [];
    if (st.still || !lampLit(st.phase, st.sun)) return;
    const set = (off: boolean) => {
      st.lampOff = off;
      rebuild();
      frame();
    };
    set(true);
    const steps: [number, boolean][] = [[70, false], [120, true], [210, false], [250, true], [330, false]];
    for (const [ms, off] of steps) flickers.push(window.setTimeout(() => set(off), ms));
  }
  const flipLight = (e: MouseEvent) => {
    const night = st.phase !== 'night';
    sound.flip(night);
    const flip = () => {
      siteTheme()?.set(night);
      updatePhase();
      if (night) flicker();
      if (!st.still) frame();
    };
    if (st.still || !document.startViewTransition) flip();
    else {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      spread(document.startViewTransition(flip), r.left + r.width / 2, r.top + r.height / 2);
    }
    wake();
  };
  /** The new light reaches the rest of the page from the switch outwards, in big pixels. */
  function spread(vt: ViewTransition, x: number, y: number) {
    const html = document.documentElement;
    html.classList.add('vt-light');
    vt.finished.finally(() => html.classList.remove('vt-light'));
    vt.ready.then(() => {
      const w = innerWidth, h = innerHeight, far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
      const cell = Math.max(14, Math.round(far / 46)), steps = Math.ceil(far / cell) + 1;
      const ring = (r: number) => {
        // A circle drawn on a grid: the right half's corners going down, then the left half's coming back up.
        const half: [number, number][] = [];
        for (let j = -r; j < r; j++) {
          const n = Math.round(Math.sqrt(Math.max(0, r * r - (j + 0.5) ** 2)));
          half.push([n, j], [n, j + 1]);
        }
        const pts = [...half, ...half.reverse().map(([n, j]) => [-n, j])];
        return `polygon(${pts.map(([a, b]) => `${x + a * cell}px ${y + b * cell}px`).join(',')})`;
      };
      const frames = Array.from({ length: steps }, (_, i) => ({ clipPath: ring(i + 1), easing: 'steps(1, jump-end)' }));
      html.animate(frames, { duration: 620, easing: 'cubic-bezier(0.45, 0.05, 0.55, 0.95)', pseudoElement: '::view-transition-new(root)' });
    }, () => {});
  }
  for (const b of switchBtns) b.addEventListener('click', flipLight);
  const fogNote = root.querySelector<HTMLElement>('[data-fog]');
  const windowNote = root.querySelector<HTMLElement>('[data-window-note]');
  let noteTimer = 0;
  function setWeather(w: Weather) {
    if (w === st.weather) return;
    // The room first paints as plain time of day; live weather arrives later and cross-fades in: a frozen
    // copy of the old frame sits over the canvas and fades away while the new sky draws underneath.
    const fade = onScreen() && !st.still && img !== null && root.hasAttribute('data-live') && !root.hasAttribute('data-zooming') && !zoom.busy;
    let veil: HTMLCanvasElement | null = null;
    if (fade) {
      veil = document.createElement('canvas');
      veil.className = canvas.className;
      veil.setAttribute('aria-hidden', 'true');
      veil.width = canvas.width;
      veil.height = canvas.height;
      veil.style.cssText = canvas.style.cssText + ';pointer-events:none';
      veil.getContext('2d')?.drawImage(canvas, 0, 0);
      canvas.after(veil);
    }
    st.weather = w;
    if (fogNote) fogNote.hidden = w !== 'fog' || noteTimer !== 0;
    // The sunbeam only shows on a clear day, so the light has to be worked out again.
    rebuild();
    if (onScreen() && !st.still) frame();
    else paintStill();
    if (veil) {
      const v = veil;
      v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-in-out' }).finished.then(
        () => v.remove(),
        () => v.remove(),
      );
    }
  }
  async function loadWeather() {
    const forced = cfg.overrides ? qs.get('w') : null;
    if (forced && ['clear', 'cloudy', 'fog', 'rain'].includes(forced)) return void setWeather(forced as Weather);
    const key = 'room-weather';
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (cached && Date.now() - cached.at < 20 * 60000 && typeof cached.code === 'number') return void setWeather(weatherFromCode(cached.code));
    } catch {}
    try {
      const { lat, lon, timeZone } = cfg.location;
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code&timezone=${encodeURIComponent(timeZone)}`,
        { signal: ctl.signal },
      );
      clearTimeout(timer);
      if (!r.ok) return;
      const j = await r.json();
      const code = j?.current?.weather_code;
      if (typeof code !== 'number') return;
      setWeather(weatherFromCode(code));
      try {
        sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), code }));
      } catch {}
    } catch {
      // No weather: the window shows plain time of day.
    }
  }

  /* ---------------------------------------------------------------- layout and canvas */

  let L: Layout = LAYOUTS.wide;
  let scale = 4;
  let W = L.w;
  /**
   * The art buffer runs past the visible canvas (MX columns each side, MY rows below) so the zoom's
   * camera can push in without ever finding the edge of the room. Only the middle is blitted. The wide
   * room travels further sideways (an object at its edge lands left of center), so it gets more.
   */
  let MX = 128;
  const MY = 96;
  let AW = W + MX * 2;
  let AH = L.h + MY;
  let pix = new Pix(AW, AH);
  let mask: Uint8Array = new Uint8Array(0);
  let pals: Uint32Array[] = [];
  let off: HTMLCanvasElement | null = null;
  let offCtx: CanvasRenderingContext2D | null = null;
  let img: ImageData | null = null;
  let img32: Uint32Array | null = null;
  let dpr = 1;

  function measure() {
    const cs = getComputedStyle(root);
    const s = parseInt(cs.getPropertyValue('--s')) || 3;
    const name = cs.getPropertyValue('--layout').trim() === 'tall' ? 'tall' : 'wide';
    const nextL = LAYOUTS[name];
    const sw = stage.clientWidth;
    // Enough columns to cover the stage, edge to edge (a sliver over the edge is clipped).
    const nextW = Math.max(nextL.w, Math.ceil(sw / s));
    const nextDpr = Math.max(1, Math.round(s * (window.devicePixelRatio || 1))) / s;
    if (nextL === L && s === scale && nextW === W && nextDpr === dpr && img) return;
    L = nextL;
    scale = s;
    W = nextW;
    dpr = nextDpr;
    MX = name === 'wide' ? 128 : 48;
    AW = W + MX * 2;
    AH = L.h + MY;
    pix = new Pix(AW, AH);
    off = document.createElement('canvas');
    off.width = AW;
    off.height = AH;
    offCtx = off.getContext('2d');
    img = offCtx!.createImageData(AW, AH);
    img32 = new Uint32Array(img.data.buffer);
    const k = Math.round(s * dpr);
    canvas.width = W * k;
    canvas.height = L.h * k;
    canvas.style.width = W * s + 'px';
    canvas.style.height = L.h * s + 'px';
    const left = Math.floor((sw - W * s) / 2);
    canvas.style.left = left + 'px';
    const ox = Math.floor((W - L.w) / 2);
    core.style.left = left + ox * s + 'px';
    core.style.marginLeft = '0';
    rebuild();
  }

  function rebuild() {
    mask = lightMask(L, AW, st.phase, st, AH);
    pals = Array.from({ length: LEVELS }, (_, lv) => palette32(st.phase, lv, st.sun, glowNow()));
    dirty = true;
  }

  /*
   * The screen's light, live: while a project's picture is up, its color follows the picture (the average of
   * its colorful pixels, eased so it drifts rather than jumps), and each keystroke gives it a small pulse.
   * Only the two glow palettes change, so it costs nothing like a new light mask.
   */
  const tint: [number, number, number] = [...SCREEN_TINT];
  let pulse = 0;
  let lastTyped = 0;
  let glowKey = '';
  function glowNow(): Glow {
    return { tint: [tint[0], tint[1], tint[2]], strength: glowStrength(st.sun, st.phase), boost: pulse * 0.14 };
  }
  function screenColor(): [number, number, number] | null {
    const [x0, y0, w, h] = screenRect(L);
    const ox = Math.floor((AW - L.w) / 2);
    const lit = pals[LIGHT.screen];
    if (!lit) return null;
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = y0; y < y0 + h; y++)
      for (let x = x0 + ox; x < x0 + ox + w; x++) {
        const v = pix.d[y * AW + x];
        if (v <= 1) continue;
        // Weighted by how colorful each pixel is, so a red box counts for more than the grey round it.
        const c = lit[v];
        const R = c & 255, G = (c >> 8) & 255, B = (c >> 16) & 255;
        const w = Math.max(R, G, B) - Math.min(R, G, B) + 8;
        r += R * w;
        g += G * w;
        b += B * w;
        n += w;
      }
    if (n < 200) return null;
    const top = Math.max(r, g, b) / n || 1;
    return [(r / n / top) * 255, (g / n / top) * 255, (b / n / top) * 255];
  }
  function liveGlow(dt: number) {
    if (!lampOn(st)) return;
    // Code and commits glow the screen's own cyan; a project's picture on the screen pulls the light toward
    // its color (Dish Watch's red box, MonkeyClaw's gold, Etch's green).
    const seen = st.active ? screenColor() : null;
    const want = seen ? seen.map((v, i) => SCREEN_TINT[i] * 0.5 + v * 0.5) : [...SCREEN_TINT];
    const k = Math.min(1, dt / 400);
    for (let i = 0; i < 3; i++) tint[i] += (want[i] - tint[i]) * k;
    if (st.typed !== lastTyped) {
      if (st.typed > lastTyped) pulse = 1;
      lastTyped = st.typed;
    }
    pulse = Math.max(0, pulse - dt / 160);
    const g = glowNow();
    const key = `${g.tint.map((v) => Math.round(v / 4)).join()}:${g.strength.toFixed(2)}:${g.boost.toFixed(2)}`;
    if (key === glowKey) return;
    glowKey = key;
    pals[LIGHT.glow] = palette32(st.phase, LIGHT.glow, st.sun, g);
    pals[LIGHT.glowHi] = palette32(st.phase, LIGHT.glowHi, st.sun, g);
    dirty = true;
  }

  function frame(all = zoom.busy) {
    if (!img || !img32 || !offCtx || !off) return;
    drawScene(pix, L, st);
    const d = pix.d;
    // Only the part the canvas shows gets its colors, unless the zoom's camera is looking past its edges.
    const [x0, w, h] = all ? [0, AW, AH] : [MX, W, L.h];
    for (let y = 0; y < h; y++)
      for (let i = y * AW + x0, end = i + w; i < end; i++) img32[i] = pals[mask[i]][d[i]];
    offCtx.putImageData(img, 0, 0, x0, 0, w, h);
    ctx!.imageSmoothingEnabled = false;
    const k = canvas.width / W;
    ctx!.clearRect(0, 0, canvas.width, canvas.height);
    ctx!.drawImage(off, MX, 0, W, L.h, 0, 0, W * k, L.h * k);
    dirty = false;
  }
  function paintStill() {
    if (dirty && st.still && onScreen()) frame();
  }

  /* ---------------------------------------------------------------- objects over time */

  const sinceOf = (p: RoomProject) => new Date(p.since + 'T12:00:00').getTime();
  const firstSince = Math.min(...cfg.projects.map(sinceOf));
  const start = new Date(new Date(firstSince).getFullYear(), new Date(firstSince).getMonth(), 1).getTime();
  const todayMs = Date.now();
  const span = Math.max(1, Math.round((todayMs - start) / DAY));
  let dateMs = todayMs;

  function applyDate(ms: number, animate: boolean) {
    dateMs = ms;
    let count = 0;
    for (const [id, p] of projects) {
      const want = sinceOf(p) <= ms;
      const cur = st.objects.get(id);
      if (want) count++;
      if (!cur || cur.in !== want) {
        if (!cur && !want) continue;
        st.objects.set(id, { in: want, t0: animate && !st.still ? st.t : -1e9 });
        const a = links.get(id);
        if (a) {
          a.toggleAttribute('data-gone', !want);
          a.tabIndex = want ? 0 : -1;
          a.setAttribute('aria-hidden', want ? 'false' : 'true');
        }
        if (want && animate) {
          kick(id, 1);
          setTimeout(() => sound.thud(0.2 + Math.random() * 0.5), 240);
        }
      }
    }
    if (range && when) {
      const atToday = ms >= todayMs - DAY / 2;
      const label = atToday ? 'Today' : new Date(ms).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      when.textContent = label;
      if (pill) {
        pill.textContent = label;
        pill.style.setProperty('--f', String((ms - start) / (todayMs - start)));
      }
      range.setAttribute('aria-valuetext', `${atToday ? 'Today' : new Date(ms).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}: ${count} ${count === 1 ? 'project' : 'projects'} on the desk`);
      root.toggleAttribute('data-past', !atToday);
    }
    // After dark what's on the desk shapes the light (halos, shadows), so it's worked out again.
    if (lampOn(st)) rebuild();
    dirty = true;
    if (!onDesk(selected)) selected = null;
    setActive();
  }

  if (range) {
    range.min = '0';
    range.max = String(span);
    range.value = String(span);
    range.addEventListener('input', () => {
      applyDate(Math.min(todayMs, start + Number(range.value) * DAY), true);
      wake();
    });
    timeline!.querySelectorAll<HTMLElement>('[data-tick]').forEach((tick) => {
      const p = projects.get(tick.dataset.tick as ObjectId);
      if (p) tick.style.left = `${((sinceOf(p) - start) / (todayMs - start)) * 100}%`;
    });
    const startLabel = timeline!.querySelector<HTMLElement>('[data-start]');
    if (startLabel) startLabel.textContent = new Date(start).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    todayBtn?.addEventListener('click', () => {
      range.value = String(span);
      applyDate(todayMs, true);
      wake();
    });

    // Jump to a milestone: the day a project arrived on the desk (or today).
    const goTo = (ms: number) => {
      const at = Math.min(todayMs, ms);
      range.value = String(Math.min(span, Math.ceil((at - start) / DAY)));
      applyDate(at, true);
      wake();
    };
    const milestones = [...new Set([...projects.values()].map(sinceOf))].sort((a, b) => a - b);
    // ‹ › on phones: the previous or next arrival, so nobody has to land a thumb on a 6px diamond.
    timeline!.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) =>
      b.addEventListener('click', () => {
        const dir = Number(b.dataset.step);
        const next = dir > 0 ? (milestones.find((m) => m > dateMs + DAY / 2) ?? todayMs) : ([...milestones].reverse().find((m) => m < dateMs - DAY / 2) ?? start);
        goTo(next);
      }),
    );
    // A tap (not a drag) within 22px of a diamond lands on it: each diamond is a 44px target.
    const ticks = [...timeline!.querySelectorAll<HTMLElement>('[data-tick]')];
    let down: { x: number; t: number } | null = null;
    range.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, t: performance.now() };
      root.setAttribute('data-scrub', '');
    });
    // On the window: a drag that ends off the slider must still put the pill away.
    const up = (e: PointerEvent) => {
      const d = down;
      if (!d) return;
      down = null;
      root.removeAttribute('data-scrub');
      if (Math.abs(e.clientX - d.x) > 6 || performance.now() - d.t > 500) return;
      let best: { ms: number; dist: number } | null = null;
      for (const tick of ticks) {
        const p = projects.get(tick.dataset.tick as ObjectId);
        if (!p) continue;
        const r = tick.getBoundingClientRect();
        const dist = Math.abs(r.left + r.width / 2 - e.clientX);
        if (dist <= 22 && (!best || dist < best.dist)) best = { ms: sinceOf(p), dist };
      }
      if (best) goTo(best.ms);
    };
    addEventListener('pointerup', up);
    range.addEventListener('pointercancel', () => ((down = null), root.removeAttribute('data-scrub')));
  }

  /* ---------------------------------------------------------------- the first visit: the desk fills up */

  // Once a session, the room opens empty but for Ezzy and the desk, close up (on a desktop), and everything
  // he's made lands on it in the order he made it, the date ticking by. Then the camera eases back and the
  // page is there. Anything the visitor does ends it at once. The inline script in Room.astro decides whether
  // it plays (before first paint) and drops it by itself if this never runs.
  let intro = root.hasAttribute('data-intro') && !reduce.matches;
  const introDate = root.querySelector<HTMLElement>('[data-intro-date]');
  let introTimers: number[] = [];
  function playIntro() {
    links.forEach((a) => a.setAttribute('data-gone', ''));
    const at = (ms: number, fn: () => void) => introTimers.push(window.setTimeout(fn, ms));
    const days = [...new Set([...projects.values()].map(sinceOf))].sort((a, b) => a - b);
    const label = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    if (introDate) introDate.textContent = label(start);
    const from = 420, gap = 1500 / days.length;
    days.forEach((d, i) =>
      at(from + i * gap, () => {
        applyDate(d, true);
        if (introDate) introDate.textContent = label(d);
        wake();
      }),
    );
    at(from + days.length * gap + 60, () => {
      applyDate(todayMs, true);
      if (introDate) introDate.textContent = 'Today';
    });
    at(from + days.length * gap + 620, () => endIntro(false));
    for (const type of INTRO_ENDS) addEventListener(type, skipIntro, { passive: true });
  }
  const INTRO_ENDS = ['pointerdown', 'keydown', 'wheel', 'touchmove', 'scroll'] as const;
  function skipIntro() {
    endIntro(true);
  }
  function endIntro(now: boolean) {
    if (!intro) return;
    intro = false;
    introTimers.forEach(clearTimeout);
    for (const type of INTRO_ENDS) removeEventListener(type, skipIntro);
    applyDate(todayMs, !now);
    root.setAttribute('data-settling', '');
    window.setTimeout(() => {
      root.removeAttribute('data-intro');
      root.removeAttribute('data-settling');
      syncDemo();
      if (!st.still && onScreen() && !st.active) wave(1600);
    }, now ? 320 : 680);
    if (now) root.setAttribute('data-hurry', '');
  }

  /* ---------------------------------------------------------------- selection and the card */

  let selected: ObjectId | null = null;
  let hovered: ObjectId | null = null;
  let focused: ObjectId | null = null;
  let cardProject: ObjectId | null = null;
  let lastPointer = 'mouse';

  function onDesk(id: ObjectId | null): id is ObjectId {
    return id !== null && st.objects.get(id)?.in === true;
  }
  function setActive() {
    const user = ([selected, hovered, focused].find(onDesk) ?? null) as ObjectId | null;
    const next = user ?? (onDesk(demo) ? demo : null);
    const changed = next !== st.active;
    if (changed) {
      if (next === 'monkeyclaw' && user) setTimeout(() => sound.thud(0.2), 240);
      st.active = next;
      st.activeT0 = st.t;
      links.forEach((a, id) => a.toggleAttribute('data-on', id === next));
      if (next === 'etch' || st.phase !== 'day') rebuild();
      dirty = true;
    }
    if (changed || user !== cardProject) {
      commitShown = false;
      cardProject = user;
      // The phone preview (below) lights objects up without opening their card.
      showCard(user);
    }
    // A tap focuses the link before it selects it, so the card can already be up for this object:
    // pin it now either way, or its Open button can't be tapped.
    card.toggleAttribute('data-pinned', commitShown || (selected !== null && selected === st.active));
    paintStill();
  }

  function showCard(id: ObjectId | null) {
    const from = card.hidden ? null : card.offsetLeft;
    if (!id) {
      card.hidden = true;
      clearCommitCard();
      return;
    }
    const p = projects.get(id);
    const spot = L.spots[id];
    if (!p || !spot) return void (card.hidden = true);
    cardName.textContent = p.name;
    cardLine.textContent = p.oneLiner;
    const stars = id === 'downright' && typeof cfg.live.downrightStars === 'number' ? cfg.live.downrightStars : null;
    cardMeta.textContent = stars !== null ? `★ ${stars.toLocaleString('en-US')} on GitHub` : '';
    cardMeta.hidden = stars === null;
    cardOpen.href = p.href;
    cardOpen.textContent = p.tier === 'also' ? 'See it' : 'Open';
    card.removeAttribute('data-commit');
    clearCommitCard();
    card.hidden = false;
    placeCard(spot.box);
    // Already up for another object: it slides over to this one, and only its words change.
    if (from === null || st.still) return;
    const ease = { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
    const dx = from - card.offsetLeft;
    if (dx) card.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], ease);
    for (const el of [cardName, cardLine, cardMeta]) el.animate([{ opacity: 0 }, { opacity: 1 }], { ...ease, duration: 220 });
  }
  function placeCard([x, , width]: Rect) {
    // Place it: phones dock it on the floor (CSS); desktop hangs it under the object.
    if (L.name === 'tall') {
      card.style.left = '';
      card.style.top = '';
    } else {
      const cw = card.offsetWidth || 340;
      const cx = core.offsetLeft + (x + width / 2) * scale;
      card.style.left = Math.max(8, Math.min(stage.clientWidth - cw - 8, cx - cw / 2)) + 'px';
      card.style.top = L.cardY * scale + 'px';
    }
  }

  function select(id: ObjectId) {
    selected = id;
    root.setAttribute('data-touched', '');
    prefetch(id);
    kick(id, 1);
    // A tap lifts the object a few pixels on a small spring: the room noticed.
    st.hop = { id, t0: st.t };
    setActive();
  }
  function deselect() {
    selected = null;
    setActive();
  }

  /* ---------------------------------------------------------------- phones: show what a tap does */

  // No hover on a phone, so until the first touch the room demonstrates it: every 2.5 seconds the next
  // object lights up for a moment (its tag, its glow, its picture on the Mac, Ezzy looking over), with no
  // card. It pauses offscreen, never runs with reduced motion, and stops for good at the first touch.
  const coarse = matchMedia('(hover: none)');
  let demo: ObjectId | null = null;
  let demoIdx = 0;
  let demoTimer = 0;
  let demoDone = false;
  try {
    demoDone = sessionStorage.getItem('room-demo-done') === '1';
  } catch {}
  const canDemo = () => !intro && onScreen() && !demoDone && !st.still && coarse.matches;
  function pauseDemo() {
    clearTimeout(demoTimer);
    demoTimer = 0;
    if (demo) ((demo = null), setActive());
  }
  function syncDemo() {
    if (!canDemo()) pauseDemo();
    else if (!demoTimer) demoTimer = window.setTimeout(demoStep, 2600);
  }
  function readingOrder(): ObjectId[] {
    return [...links.keys()]
      .filter((id) => onDesk(id) && L.spots[id])
      .sort((a, b) => {
        const A = L.spots[a]!.box, B = L.spots[b]!.box;
        const ay = Math.floor((A[1] + A[3]) / 24), by = Math.floor((B[1] + B[3]) / 24);
        return ay - by || A[0] - B[0];
      });
  }
  function demoStep() {
    demoTimer = 0;
    if (!canDemo()) return pauseDemo();
    const idle = !selected && !commitShown && !zoom.busy;
    if (demo || !idle) {
      if (demo) ((demo = null), setActive());
      demoTimer = window.setTimeout(demoStep, 1000);
      return;
    }
    // Only the tagged projects (Also made objects keep their tags hidden), starting with Dish Watch.
    const order = readingOrder().filter((id) => projects.get(id)?.tier !== 'also');
    if (!order.length) return;
    if (demoIdx === 0 && order.includes('dishwatch')) demoIdx = order.indexOf('dishwatch');
    demo = order[demoIdx++ % order.length];
    kick(demo, 1);
    setActive();
    wake();
    demoTimer = window.setTimeout(demoStep, 1500);
  }
  function stopDemo() {
    if (demoDone) return;
    demoDone = true;
    pauseDemo();
    try {
      sessionStorage.setItem('room-demo-done', '1');
    } catch {}
  }
  // Any touch in the room (or on the slider) counts: capture runs first, so a tap on a lit object selects it cleanly.
  root.addEventListener('pointerdown', (e) => e.pointerType !== 'mouse' && stopDemo(), { capture: true });
  coarse.addEventListener('change', syncDemo);

  /* ---------------------------------------------------------------- opening a project: the zoom */

  const zoom = createZoom({
    root,
    canvas,
    core,
    art: () => off,
    visible: () => [MX, 0, W, L.h] as const,
    scale: () => scale,
    phase: () => (st.phase === 'night' ? 'night' : 'day'),
    ox: () => Math.floor((AW - L.w) / 2),
    anchor: (id) => {
      const spot = L.spots[id];
      return spot ? spriteAnchor(id, spot) : null;
    },
    box: (id) => L.spots[id]?.box ?? null,
  });

  const warmed = new Set<string>();
  function prefetch(id: ObjectId) {
    const p = projects.get(id);
    if (!p || p.tier === 'also' || warmed.has(p.href)) return;
    warmed.add(p.href);
    // Prerendered, the page is ready the moment the zoom lands (Chrome); elsewhere, at least fetched.
    if (HTMLScriptElement.supports?.('speculationrules')) {
      const rule = document.createElement('script');
      rule.type = 'speculationrules';
      rule.textContent = JSON.stringify({ prerender: [{ source: 'list', urls: [p.href], eagerness: 'immediate' }] });
      document.head.append(rule);
    } else {
      const l = document.createElement('link');
      l.rel = 'prefetch';
      l.href = p.href;
      document.head.append(l);
    }
  }

  /** A click that opens a project: zoom into it, then go. Anything unusual is left to the browser. */
  function open(e: MouseEvent, id: ObjectId) {
    const p = projects.get(id);
    if (!p || p.tier === 'also' || st.still || e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (zoom.busy) return;
    // A mouse or a tap shouldn't leave focus behind (it would hold the card open on the way back).
    if (e.detail > 0) (document.activeElement as HTMLElement | null)?.blur?.();
    sound.zoom();
    frame(true);
    try {
      zoom.into(id, p.slug, p.href);
    } catch (err) {
      console.error('[room] zoom', err);
      zoom.teardown();
      location.assign(p.href);
    }
  }

  /** Back from a project page: zoom out of it into the room, if it's here and on screen. */
  function revealed(vt: ViewTransition | null) {
    let slug: string | null = null;
    try {
      const left = JSON.parse(sessionStorage.getItem(LEFT_KEY) ?? 'null');
      sessionStorage.removeItem(LEFT_KEY);
      if (left && typeof left.slug === 'string' && Date.now() - left.t < 8000) slug = left.slug;
    } catch {}
    if (!slug) return zoom.teardown();
    selected = hovered = null;
    setActive();
    endIntro(true);
    sound.zoom(true);
    measure();
    frame(true);
    const p = [...projects.values()].find((q) => q.slug === slug && q.tier !== 'also');
    try {
      zoom.back(p ? (p.sprite as ObjectId) : null, slug, vt, st.still);
    } catch (err) {
      console.error('[room] zoom', err);
      zoom.teardown();
    }
  }
  addEventListener('pagereveal', (e) => revealed((e as Event & { viewTransition?: ViewTransition | null }).viewTransition ?? null));
  addEventListener('pageshow', (e) => {
    if (e.persisted && !('onpagereveal' in window)) revealed(null);
  });
  // This load was already revealed before the room mounted: too late to zoom out, so drop the note.
  if (root.hasAttribute('data-revealed')) {
    try {
      sessionStorage.removeItem(LEFT_KEY);
    } catch {}
  }

  cardOpen.addEventListener('click', (e) => {
    if (selected) open(e, selected);
  });

  links.forEach((a, id) => {
    a.addEventListener('pointerdown', (e) => {
      lastPointer = e.pointerType;
      if (e.pointerType === 'mouse') prefetch(id);
    });
    a.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      prefetch(id);
      hovered = id;
      kick(id, e.movementX < 0 ? -1 : 1);
      setActive();
      wake();
    });
    a.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      // A beat before letting go, so crossing the gap to the next object doesn't blink the card.
      setTimeout(() => {
        if (hovered !== id || a.matches(':hover')) return;
        hovered = null;
        setActive();
      }, 110);
    });
    a.addEventListener('focus', () => {
      prefetch(id);
      focused = id;
      setActive();
      wake();
    });
    a.addEventListener('blur', () => {
      if (focused === id) focused = null;
      setActive();
    });
    a.addEventListener('click', (e) => {
      // Touch: the first tap selects, the second opens. (Enter from a keyboard, detail 0, always opens.)
      if (e.detail > 0 && (lastPointer === 'touch' || lastPointer === 'pen') && selected !== id) {
        e.preventDefault();
        select(id);
        wake();
        return;
      }
      open(e, id);
    });
  });

  // Tapping the room anywhere else lets go of the selection.
  stage.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('a[data-id]') || t.closest('[data-card]') || t.closest('[data-ezzy]') || t.closest('[data-imac]') || t.closest('[data-switch]') || t.closest('[data-board]')) return;
    if (selected) deselect();
    else if (commitShown) hideCommit();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && commitShown) hideCommit();
    if (e.key === 'Escape' && (selected || focused)) {
      selected = hovered = null;
      (document.activeElement as HTMLElement | null)?.blur?.();
      setActive();
    }
  });

  // Arrow keys walk the objects in reading order for the current layout.
  root.addEventListener('keydown', (e) => {
    const cur = (document.activeElement as HTMLElement | null)?.closest?.('a[data-id]') as HTMLAnchorElement | null;
    if (!cur) return;
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    const order = readingOrder().map((id) => links.get(id));
    const i = order.indexOf(cur);
    order[(i + dir + order.length) % order.length]?.focus();
  });

  /* ---------------------------------------------------------------- Kutta: the car in the tunnel */

  /** Where the pointer is in the tunnel's test section, art px, while it has the car. */
  let pinch: [number, number] | null = null;
  // Pressing on the tunnel and dragging moves the car, and that drag isn't a click. (A finger has to have tapped
  // the tunnel first; until then a drag there scrolls the page.)
  let dragFrom: readonly [number, number] | null = null;
  let dragged = false;
  const tunnelLink = links.get('kutta');
  tunnelLink?.addEventListener('pointerdown', (e) => {
    dragged = false;
    dragFrom = st.active === 'kutta' && !e.button ? [e.clientX, e.clientY] : null;
    if (dragFrom) tunnelLink.setPointerCapture(e.pointerId);
  });
  tunnelLink?.addEventListener('pointermove', (e) => {
    const at = L.spots.kutta?.at;
    if (!at) return;
    if (!dragFrom) return;
    dragged ||= Math.hypot(e.clientX - dragFrom[0], e.clientY - dragFrom[1]) > 6;
    if (!dragged) return;
    const r = core.getBoundingClientRect();
    const x = (e.clientX - r.left) / scale - at[0] - SECTION[0], y = (e.clientY - r.top) / scale - at[1] - SECTION[1];
    pinch = [x, y];
  });
  for (const type of ['pointerleave', 'pointercancel', 'pointerup'] as const) tunnelLink?.addEventListener(type, () => (pinch = dragFrom = null));
  tunnelLink?.addEventListener('dragstart', (e) => e.preventDefault());
  tunnelLink?.addEventListener('click', (e) => {
    if (dragged) (e.preventDefault(), e.stopImmediatePropagation());
    dragged = false;
  }, true);
  function runTunnel(dt: number) {
    if (!st.tunnel) return;
    const on = st.active === 'kutta';
    // Left alone, the car lifts off the road by itself now and then, so the air (and the drag) has something to say.
    const self: [number, number] | null = on && !dragFrom && (st.t - st.activeT0) % 5200 > 3400 ? [17, 4] : null;
    const hit = (st.tunnel as Tunnel).step(dt, on, pinch ?? self);
    if (hit > 0.3) sound.thud(hit * 0.6);
  }

  /* ---------------------------------------------------------------- the corkboard: the guestbook */

  type Note = { px: string; name?: string };
  let hung: Note[] = [];
  let mine: Note | null = null;
  function hang() {
    st.notes = [...(mine ? [mine] : []), ...hung.filter((n) => n.px !== mine?.px)].slice(0, HANGING).map((n) => notePixels(n.px));
    boardBtn?.toggleAttribute('data-open', true);
    dirty = true;
    paintStill();
    wake();
  }
  async function loadNotes() {
    try {
      const r = await fetch('/guestbook/notes.json', { signal: AbortSignal.timeout(6000) });
      const j = r.ok ? await r.json() : null;
      if (!j?.open) return;
      hung = j.notes;
      const own = JSON.parse(localStorage.getItem('guestbook-mine') ?? 'null');
      // My own, until it's approved (then it's in the list) or a week has gone by.
      if (own && Date.now() - own.at < 7 * DAY) mine = own;
      hang();
    } catch {
      // No guestbook right now: the board just keeps its index cards.
    }
  }
  boardBtn?.addEventListener('pointerenter', () => ((st.boardOn = true), (dirty = true), wake(), sound.tag()));
  boardBtn?.addEventListener('pointerleave', () => ((st.boardOn = false), (dirty = true), wake()));
  boardBtn?.addEventListener('click', async () => {
    sound.tick();
    const { openGuestbook } = await import('./guestbook.ts');
    openGuestbook({
      notes: hung,
      mine,
      pinned(n) {
        mine = n;
        hang();
        sound.pin();
      },
    });
  });

  /* ---------------------------------------------------------------- Ezzy */

  // What he's up to, from his public GitHub activity (presence.ts). At it now: he leans in and hardly stops
  // typing. Something lands while you watch: he cheers. The small hours with nothing going on: he nods off,
  // but never at first sight, and he wakes up the moment anyone does anything. He's always at the desk.
  let activity: Activity | null = null;
  let touched = 0;
  const pretend = cfg.overrides ? qs.get('now') : null;
  const busyNow = () => pretend === 'busy' || (activity !== null && Date.now() - activity.at < 15 * 60000);
  const sleepy = () => {
    if (pretend === 'doze') return true;
    const h = Number(clockDate().toLocaleString('en-US', { timeZone: cfg.location.timeZone, hour: 'numeric', hourCycle: 'h23' }));
    return h >= 1 && h < 6 && !(activity && Date.now() - activity.at < 60 * 60000);
  };
  const nameOf = (repo: string) => {
    for (const p of projects.values()) if (p.repo?.toLowerCase() === repo.toLowerCase()) return p.name;
    return repo.split('/').pop() ?? repo;
  };
  let ezzyTagTimer = 0;
  function showEzzyTag(ms = 0) {
    if (!ezzyTag) return;
    ezzyTag.querySelector('.room-tag-label')!.textContent = tagText(activity, cfg.location.timeZone, clockDate());
    ezzyTag.hidden = false;
    clearTimeout(ezzyTagTimer);
    if (ms) ezzyTagTimer = window.setTimeout(() => (ezzyTag.hidden = true), ms);
  }
  function landed(a: Activity) {
    if (st.still || !a.cheer) return;
    st.cheer = { t0: st.t, word: a.cheer };
    showEzzyTag(6000);
    sound.cheer();
    wake();
  }
  async function checkActivity() {
    if (document.hidden || !visible) return;
    const a = await fetchActivity(nameOf);
    if (!a) return;
    const fresh = activity !== null && a.id !== activity.id && a.at > activity.at;
    activity = a;
    if (fresh) landed(a);
  }
  function watchActivity() {
    void checkActivity();
    window.setInterval(() => void checkActivity(), 180000);
    if (pretend === 'push')
      window.setTimeout(() => landed((activity = { id: 'pretend', at: Date.now(), what: 'Pushed to Downright', cheer: 'PUSHED!' })), 3500);
  }
  const stir = () => {
    touched = st.t;
    if (!st.doze) return;
    st.doze = false;
    wave(900);
    wake();
  };
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const) addEventListener(type, stir, { passive: true });

  let ezzyUntil = 0;
  let nextGlance = 9000 + Math.random() * 5000;
  /** Sunset gazes out the window and late-night yawns: when the next may come, and when the current one ends. */
  let nextGaze = 15000 + Math.random() * 10000;
  let gazeUntil = 0;
  let nextYawn = 20000 + Math.random() * 20000;
  let yawnUntil = 0;
  let nextSip = 30000 + Math.random() * 20000;
  let nextBurst = 0;
  let typedAcc = 0;
  let holdUntil = 0;
  function wave(ms = 1800) {
    st.ezzy = 'wave';
    ezzyUntil = st.t + ms;
    dirty = true;
    paintStill();
  }
  ezzyHit.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') (wave(), showEzzyTag(), wake());
  });
  ezzyHit.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && ezzyTag) ezzyTag.hidden = true;
  });
  ezzyHit.addEventListener('click', () => (wave(), showEzzyTag(lastPointer === 'mouse' ? 0 : 4000), sound.tag(), wake()));
  ezzyHit.addEventListener('pointerdown', (e) => (lastPointer = e.pointerType));

  // The Mac: tap the screen and it blinks over to the next of the last few public commits, typing it
  // out quickly, with the commit itself on the card (where it can be read and opened).
  function showCommit(c: PublicCommit) {
    shownCommit = c;
    st.typed = 0;
    holdUntil = 0;
    st.screenBlink = st.t;
    boostUntil = st.t + 6000;
    cardLine.textContent = c.message;
    cardMeta.hidden = false;
    card.setAttribute('data-commit', '');
    cardOpen.href = c.url;
    cardOpen.textContent = 'On GitHub';
    // When it's one of the projects in the room, link to its page and nudge the object on the shelf.
    const id = projectOfRepo(c.repo);
    const p = id ? projects.get(id) : undefined;
    if (cardAbout) {
      cardAbout.hidden = !p;
      if (p) (cardAbout.href = p.href, (cardAbout.textContent = p.tier === 'also' ? `${p.name} in Also made` : `About ${p.name}`));
    }
    markCommitOf(id);
    if (id) kick(id, 1);
    imacHit?.setAttribute('data-on', '');
    card.hidden = false;
    card.setAttribute('data-pinned', '');
    commitShown = true;
    refreshCommitDisplay(true);
    placeCard(screenRect(L));
  }
  function shownCommitIndex() {
    return commits.findIndex((c) => c.sha === shownCommit?.sha);
  }
  function refreshCommitDisplay(force = false) {
    if (!shownCommit) return;
    const i = shownCommitIndex();
    const next = screenCommit(shownCommit, i === 0);
    if (!force && next.age === st.commit?.age && next.fresh === st.commit?.fresh) return;
    st.commit = next;
    if (commitShown) showCommitMeta(shownCommit, i, next.age);
    dirty = true;
    paintStill();
  }
  function showCommitMeta(c: PublicCommit, i: number, age: string) {
    cardName.textContent = i === 0 ? 'Latest public commit' : 'Earlier public commit';
    const bits: (string | Node)[] = [c.repo.split('/').pop() ?? c.repo, age, c.sha.slice(0, 7)];
    if (c.additions !== undefined && c.deletions !== undefined && c.additions + c.deletions > 0) {
      const diff = document.createElement('span');
      const add = Object.assign(document.createElement('span'), { className: 'room-diff-add', textContent: `+${c.additions.toLocaleString('en-US')}` });
      const del = Object.assign(document.createElement('span'), { className: 'room-diff-del', textContent: `−${c.deletions.toLocaleString('en-US')}` });
      diff.append(add, ' ', del);
      bits.push(diff);
    }
    if (i >= 0 && commits.length > 1) bits.push(`${i + 1} of ${commits.length}`);
    cardMeta.replaceChildren(...bits.flatMap((b, k) => (k ? [' · ', b] : [b])));
  }
  function projectOfRepo(repo: string): ObjectId | null {
    const r = repo.toLowerCase();
    for (const [id, p] of projects) if (p.repo?.toLowerCase() === r && !links.get(id)?.hasAttribute('data-gone')) return id;
    return null;
  }
  function markCommitOf(id: ObjectId | null) {
    links.forEach((a, k) => a.toggleAttribute('data-commit-of', k === id));
  }
  function hideCommit() {
    commitShown = false;
    card.hidden = true;
    card.removeAttribute('data-commit');
    clearCommitCard();
  }
  function clearCommitCard() {
    if (cardAbout) cardAbout.hidden = true;
    markCommitOf(null);
    imacHit?.removeAttribute('data-on');
  }

  // Follow the new head if the Mac was showing the old head with its card closed. Otherwise keep
  // the shown SHA, even if it fell out of the list. The next tap can start at the new head then.
  liveCommits(commits).then((list) => {
    if (!list?.length) return;
    const followHead = !shownCommit || (!commitShown && shownCommitIndex() === 0);
    commits = list;
    if (followHead) {
      if (shownCommit?.sha !== list[0].sha) {
        st.typed = 0;
        holdUntil = 0;
      }
      shownCommit = list[0];
    } else {
      const i = shownCommitIndex();
      if (i >= 0) shownCommit = list[i];
    }
    refreshCommitDisplay(true);
  });
  imacHit?.addEventListener('click', () => {
    if (!commits.length) return;
    const again = commitShown;
    selected = hovered = null;
    setActive();
    const i = shownCommitIndex();
    showCommit(commits[i < 0 ? 0 : (i + Number(again)) % commits.length]);
    wake();
  });

  // Click or tap the window glass: a gull crosses it, and a note on the glass says the view is live.
  root.querySelector<HTMLElement>('[data-window]')?.addEventListener('click', () => {
    if (windowNote) {
      windowNote.querySelector('[data-window-note-text]')!.textContent = st.weather
        ? 'Santa Cruz · live weather'
        : siteTheme()?.forced
          ? 'Santa Cruz coast'
          : 'Santa Cruz · the real sun';
      windowNote.hidden = false;
      if (fogNote) fogNote.hidden = true;
      clearTimeout(noteTimer);
      noteTimer = window.setTimeout(() => {
        noteTimer = 0;
        windowNote.hidden = true;
        if (fogNote) fogNote.hidden = st.weather !== 'fog';
      }, 3200);
    }
    if (st.still || (st.gull !== undefined && st.t - st.gull < GULL_MS)) return;
    st.gull = st.t;
    sound.gull();
    wake();
  });

  function behave(dt: number) {
    const doze = st.t - touched > 20000 && !st.active && !commitShown && st.ezzy === 'type' && sleepy();
    if (doze !== !!st.doze) {
      st.doze = doze;
      dirty = true;
    }
    if (doze) {
      st.typing = false;
      st.lean = false;
      st.gaze = undefined;
      nextBurst = st.t + 800;
      nextGlance = Math.max(nextGlance, st.t + 6000);
      return;
    }
    if (st.ezzy !== 'type' && st.t > ezzyUntil) {
      st.ezzy = 'type';
      dirty = true;
    }
    // He looks at whatever is hovered or picked: he turns round for things behind him, and for things
    // ahead he stops typing and looks up from the keys.
    let gaze: SceneState['gaze'];
    if (st.active) {
      const spot = L.spots[st.active];
      const behind = spot ? spot.box[0] + spot.box[2] / 2 < L.ezzy[0] + 4 : false;
      if (st.ezzy !== 'wave') {
        st.ezzy = behind ? 'glance' : 'type';
        ezzyUntil = st.t + 400;
      }
      gaze = behind ? 'left' : 'right';
      st.typing = false;
      nextBurst = st.t + 600;
    } else if (st.ezzy === 'type') {
      // Around sunset he sometimes stops and looks past the screen, out the window.
      const sunset = st.sun.az > 180 && st.sun.el > -2 && st.sun.el < 6 && (!st.weather || st.weather === 'clear' || st.weather === 'cloudy');
      if (sunset && st.t > nextGaze) {
        gazeUntil = st.t + 4000;
        nextGaze = st.t + 25000 + Math.random() * 15000;
      }
      // Late at night, the odd yawn.
      if (st.phase === 'night' && st.t > nextYawn) {
        yawnUntil = st.t + 1300;
        nextYawn = st.t + 45000 + Math.random() * 40000;
      }
      // Now and then, a sip from his mug.
      if (st.t > nextSip && st.t > gazeUntil && st.t > yawnUntil) {
        st.ezzy = 'sip';
        ezzyUntil = st.t + 1600;
        nextSip = st.t + 35000 + Math.random() * 25000;
        dirty = true;
      }
      if (st.t < gazeUntil) gaze = 'right';
      if (st.t < gazeUntil || st.t < yawnUntil) {
        st.typing = false;
        nextBurst = Math.max(gazeUntil, yawnUntil);
      }
    }
    const yawn = !st.active && st.ezzy === 'type' && st.t < yawnUntil;
    // He leans in while a new commit types out on the Mac.
    const lean = st.t < boostUntil || (busyNow() && st.typing && !st.active);
    if (gaze !== st.gaze || yawn !== !!st.yawn || lean !== !!st.lean) {
      st.gaze = gaze;
      st.yawn = yawn;
      st.lean = lean;
      dirty = true;
    }
    if (st.ezzy === 'type' && st.t > nextGlance && !st.active) {
      st.ezzy = 'glance';
      ezzyUntil = st.t + 1500;
      nextGlance = st.t + 11000 + Math.random() * 7000;
      dirty = true;
    }
    if (st.t > nextBurst) {
      st.typing = !st.typing;
      nextBurst = st.t + (st.typing ? (busyNow() ? 4000 : 1600) + Math.random() * 2600 : (busyNow() ? 250 : 500) + Math.random() * (busyNow() ? 600 : 1500));
    }
    const boosting = st.t < boostUntil;
    if ((st.typing && st.ezzy === 'type' && st.t > holdUntil) || boosting) {
      typedAcc += dt;
      if (typedAcc > (boosting ? 40 : 110)) {
        typedAcc = 0;
        dirty = true;
        if (boosting && st.typed % 2 === 0) sound.key();
        const total = st.commit ? 'EARLIER COMMIT '.length + Math.min(7, st.commit.repo.length) + 8 : 60;
        // Typed out, the commit stays on screen for a long beat, then he types it again.
        if (st.commit && st.typed >= total) st.typed = 0;
        else if (++st.typed >= total && st.commit) {
          holdUntil = st.t + 12000;
          boostUntil = 0;
        }
        if (!st.commit && st.typed > 600) st.typed = 0;
      }
    }
  }

  /* ---------------------------------------------------------------- tag springs */

  function kick(id: ObjectId, dir: number) {
    const tag = tags.get(id);
    sound.tag();
    if (!tag || st.still) return;
    tag.v += dir * 160;
    springing = true;
  }
  let springing = false;
  function springs(dt: number) {
    let moving = false;
    const s = Math.min(dt, 1000 / 30) / 1000;
    tags.forEach((g) => {
      const acc = -70 * (g.a - g.rest) - 5 * g.v;
      g.v += acc * s;
      g.a += g.v * s;
      if (Math.abs(g.v) > 0.05 || Math.abs(g.a - g.rest) > 0.05) moving = true;
      else (g.a = g.rest), (g.v = 0);
      g.el.style.setProperty('--swing', g.a.toFixed(2) + 'deg');
    });
    springing = moving;
  }

  /* ---------------------------------------------------------------- loop and lifecycle */

  let dirty = true;
  let visible = false;
  const onScreen = () => visible && !document.hidden;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let ageTimer = 0;

  function tick(ts: number) {
    raf = 0;
    const dt = Math.min(ts - (last || ts), 100);
    last = ts;
    st.t += dt;
    behave(dt);
    if (springing) springs(dt);
    liveGlow(dt);
    // Pixel animation runs at a low, steady rate; faster while something is popping or reacting.
    const busy =
      st.active !== null ||
      (st.gull !== undefined && st.t - st.gull < GULL_MS) ||
      (st.hop !== undefined && st.t - st.hop.t0 < HOP_MS) ||
      st.t < boostUntil ||
      (st.cheer !== undefined && st.t - st.cheer.t0 < CHEER_MS) ||
      [...st.objects.values()].some((o) => st.t - o.t0 < 900);
    acc += dt;
    if (acc >= (busy ? 15 : 83) || dirty) {
      runTunnel(acc);
      acc = 0;
      frame();
    }
    if (onScreen() && !st.still) raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (!onScreen()) return;
    if (st.still) return paintStill();
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  }
  function syncActivity() {
    if (!onScreen() || st.still) {
      cancelAnimationFrame(raf);
      raf = 0;
      flickers.forEach(clearTimeout);
      flickers = [];
      if (st.lampOff) {
        st.lampOff = false;
        rebuild();
      }
    }
    if (!onScreen()) {
      clearInterval(ageTimer);
      ageTimer = 0;
    } else if (!ageTimer) {
      refreshCommitDisplay();
      ageTimer = window.setInterval(() => refreshCommitDisplay(), 60000);
    }
    syncDemo();
    wake();
  }

  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    syncActivity();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updatePhase();
    syncActivity();
  });
  reduce.addEventListener('change', () => {
    st.still = reduce.matches;
    root.toggleAttribute('data-still', st.still);
    dirty = true;
    syncActivity();
  });
  // Its first report (after the browser's own first layout) does the first measure too, so starting the
  // room never forces a layout of its own.
  new ResizeObserver(() => {
    measure();
    root.setAttribute('data-live', '');
    frame();
    if (commitShown) placeCard(screenRect(L));
    else {
      const spot = cardProject ? L.spots[cardProject] : undefined;
      if (spot) placeCard(spot.box);
    }
  }).observe(stage);

  // The sky also sets the theme of the rest of the page, even when the room is out of view.
  window.setInterval(() => {
    if (!document.hidden) updatePhase();
  }, 60000);

  // Start: everything on the desk as of today, at the real time of day.
  root.toggleAttribute('data-still', st.still);
  updatePhase();
  applyDate(intro ? start - 1 : todayMs, false);
  if (intro) playIntro();
  wake();
  // Weather stays off the load path: nothing is fetched until the page has loaded and gone idle.
  const later = (fn: () => void) =>
    'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600);
  const afterLoad = () =>
    later(() => {
      void loadWeather();
      void loadNotes();
      watchActivity();
      if (!st.still) later(() => (st.tunnel = new Tunnel()));
    });
  if (document.readyState === 'complete') afterLoad();
  else addEventListener('load', afterLoad, { once: true });
  // A small hello once the room is on screen.
  if (!st.still && !intro) setTimeout(() => onScreen() && !st.still && !st.active && wave(1600), 900);
}
