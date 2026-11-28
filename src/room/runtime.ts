/**
 * The room in the browser: canvas renderer, the menu behavior, the desk-over-time scrubber,
 * the live window, and the paper tags' spring physics. No dependencies.
 *
 * Rendering: drawScene() writes palette indices into an art-resolution buffer, the light mask picks
 * a palette per pixel, and the frame is blitted to the visible canvas at an integer device scale with
 * smoothing off. Opening a project zooms from the object into its page: see zoom.ts.
 */
import { Pix } from './gfx.ts';
import { palette32, type Phase } from './palette.ts';
import { drawScene, lightMask, staticState, GULL_MS, LAYOUTS, type Layout, type ObjectId, type SceneState } from './scene.ts';
import { pacificToday, phaseAt, weatherFromCode, type Weather } from './sky.ts';
import type { LiveData, RoomProject } from './contract.ts';
import { DEFAULT_LOOK, LOOKS, type Look } from './sprites/ezzy-heads.ts';
import { COLORS, DEFAULT_COLOR, DEFAULT_OUTFIT, OUTFITS, type ColorName, type OutfitName } from './sprites/ezzy.ts';
import { spriteAnchor } from './sprites/index.ts';
import { createZoom, LEFT_KEY } from './zoom.ts';

export interface RoomConfig {
  projects: RoomProject[];
  live: LiveData;
  location: { lat: number; lon: number; timeZone: string };
  /** Honor ?t=21:00, ?w=fog, ?ezzy=a|b|c, ?outfit=hoodie|polo and ?color=forest|cobalt|cream overrides (dev and the room lab only). */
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
  const ezzyHit = root.querySelector<HTMLElement>('[data-ezzy]')!;
  const timeline = root.querySelector<HTMLElement>('[data-timeline]');
  const range = timeline?.querySelector<HTMLInputElement>('input[type=range]') ?? null;
  const when = timeline?.querySelector<HTMLElement>('[data-when]') ?? null;
  const todayBtn = timeline?.querySelector<HTMLButtonElement>('[data-today]') ?? null;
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

  const st: SceneState = {
    t: 0,
    phase: 'day',
    weather: null,
    objects: new Map(),
    active: null,
    activeT0: 0,
    ezzy: 'type',
    look: pickLook(cfg.overrides ? qs.get('ezzy') : null),
    outfit: pickOutfit(cfg.overrides ? qs.get('outfit') : null),
    color: pickColor(cfg.overrides ? qs.get('color') : null),
    typing: false,
    commit: cfg.live.latestCommit ? { repo: cfg.live.latestCommit.repo.split('/').pop() ?? '', message: cfg.live.latestCommit.message.split('\n')[0] } : null,
    typed: 0,
    stars: typeof cfg.live.downrightStars === 'number',
    still: reduce.matches,
  };

  /* ---------------------------------------------------------------- time of day and weather */

  function clockDate(): Date {
    const t = cfg.overrides ? qs.get('t') : null;
    return (t && pacificToday(t, cfg.location.timeZone)) || new Date();
  }
  function updatePhase() {
    const forced = cfg.overrides ? qs.get('t') : null;
    const named = forced && ['morning', 'day', 'dusk', 'night'].includes(forced) ? (forced as Phase) : null;
    const phase = named ?? phaseAt(clockDate(), cfg.location.lat, cfg.location.lon, cfg.location.timeZone);
    if (phase !== st.phase) {
      st.phase = phase;
      root.dataset.phase = phase;
      rebuild();
    }
  }
  const fogNote = root.querySelector<HTMLElement>('[data-fog]');
  function setWeather(w: Weather) {
    st.weather = w;
    if (fogNote) fogNote.hidden = w !== 'fog';
  }
  async function loadWeather() {
    const forced = cfg.overrides ? qs.get('w') : null;
    if (forced && ['clear', 'cloudy', 'fog', 'rain'].includes(forced)) return void setWeather(forced as Weather);
    const key = 'room-weather';
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (cached && Date.now() - cached.at < 20 * 60000) return void setWeather(weatherFromCode(cached.code));
    } catch {}
    try {
      const { lat, lon, timeZone } = cfg.location;
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weather_code,temperature_2m,is_day&timezone=${encodeURIComponent(timeZone)}`,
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
      dirty = true;
      if (st.still) frame();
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
    // Phones: enough columns to cover the stage (a sliver over the edge is clipped), never a gap.
    const nextW = name === 'tall' ? Math.max(nextL.w, Math.ceil(sw / s)) : nextL.w;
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
    pals = [0, 1, 2, 3, 4].map((lv) => palette32(st.phase, lv));
    dirty = true;
  }

  function frame() {
    if (!img || !img32 || !offCtx || !off) return;
    drawScene(pix, L, st);
    const d = pix.d;
    for (let i = 0; i < d.length; i++) img32[i] = pals[mask[i]][d[i]];
    offCtx.putImageData(img, 0, 0);
    ctx!.imageSmoothingEnabled = false;
    const k = canvas.width / W;
    ctx!.clearRect(0, 0, canvas.width, canvas.height);
    ctx!.drawImage(off, MX, 0, W, L.h, 0, 0, W * k, L.h * k);
    dirty = false;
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
        if (!want && (st.active === id || selected === id)) deselect();
        if (want && animate) kick(id, 1);
      }
    }
    if (range && when) {
      const atToday = ms >= todayMs - DAY / 2;
      const label = atToday ? 'Today' : new Date(ms).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      when.textContent = label;
      range.setAttribute('aria-valuetext', `${atToday ? 'Today' : new Date(ms).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}: ${count} ${count === 1 ? 'project' : 'projects'} on the desk`);
      root.toggleAttribute('data-past', !atToday);
    }
    dirty = true;
    if (st.still) frame();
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
  }

  /* ---------------------------------------------------------------- selection and the card */

  let selected: ObjectId | null = null;
  let hovered: ObjectId | null = null;
  let focused: ObjectId | null = null;
  let lastPointer = 'mouse';

  function setActive() {
    const next = selected ?? hovered ?? focused;
    if (next !== st.active) {
      st.active = next;
      st.activeT0 = st.t;
      links.forEach((a, id) => a.toggleAttribute('data-on', id === next));
      if (next === 'etch' || st.phase !== 'day') rebuild();
      showCard(next);
      dirty = true;
      if (st.still) frame();
    }
    // A tap focuses the link before it selects it, so the card can already be up for this object:
    // pin it now either way, or its Open button can't be tapped.
    card.toggleAttribute('data-pinned', selected !== null && selected === st.active);
  }

  function showCard(id: ObjectId | null) {
    if (!id) {
      card.hidden = true;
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
    card.hidden = false;
    card.toggleAttribute('data-pinned', selected === id);
    // Place it: phones dock it on the floor (CSS); desktop hangs it under the object.
    const coreLeft = core.offsetLeft;
    const sw = stage.clientWidth;
    if (L.name === 'tall') {
      card.style.left = '';
      card.style.top = '';
    } else {
      const cw = card.offsetWidth || 340;
      const cx = coreLeft + (spot.box[0] + spot.box[2] / 2) * scale;
      card.style.left = Math.max(8, Math.min(sw - cw - 8, cx - cw / 2)) + 'px';
      card.style.top = L.cardY * scale + 'px';
    }
  }

  function select(id: ObjectId) {
    selected = id;
    root.setAttribute('data-touched', '');
    prefetch(id);
    kick(id, 1);
    setActive();
  }
  function deselect() {
    selected = null;
    setActive();
  }

  /* ---------------------------------------------------------------- opening a project: the zoom */

  const zoom = createZoom({
    root,
    canvas,
    core,
    art: () => off,
    visible: () => [MX, 0, W, L.h] as const,
    scale: () => scale,
    ox: () => Math.floor((AW - L.w) / 2),
    anchor: (id) => {
      const spot = L.spots[id];
      return spot ? spriteAnchor(id, spot) : null;
    },
    box: (id) => L.spots[id]?.box ?? null,
    mask: objectMask,
  });

  /** The object's own pixels in the current layout (it alone, minus the empty room), as an alpha mask. */
  const masks = new Map<string, HTMLCanvasElement>();
  function objectMask(id: ObjectId): HTMLCanvasElement {
    const key = `${L.name}:${AW}:${id}`;
    const hit = masks.get(key);
    if (hit) return hit;
    const bare: Layout = { ...L, furniture: () => {} };
    const a = new Pix(AW, AH), b = new Pix(AW, AH);
    drawScene(a, bare, staticState('day', [id]));
    drawScene(b, bare, staticState('day', []));
    const c = document.createElement('canvas');
    c.width = AW;
    c.height = AH;
    const g = c.getContext('2d')!;
    const im = g.createImageData(AW, AH);
    for (let i = 0; i < a.d.length; i++) if (a.d[i] !== b.d[i]) im.data[i * 4 + 3] = 255;
    g.putImageData(im, 0, 0);
    masks.set(key, c);
    return c;
  }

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
    measure();
    frame();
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
      if (hovered === id) hovered = null;
      setActive();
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
    if (t.closest('a[data-id]') || t.closest('[data-card]') || t.closest('[data-ezzy]')) return;
    if (selected) deselect();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (selected || focused)) {
      selected = null;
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
    const order = [...links.entries()]
      .filter(([id, a]) => !a.hasAttribute('data-gone') && L.spots[id])
      .sort(([a], [b]) => {
        const A = L.spots[a]!.box, B = L.spots[b]!.box;
        const ay = Math.floor((A[1] + A[3]) / 24), by = Math.floor((B[1] + B[3]) / 24);
        return ay - by || A[0] - B[0];
      })
      .map(([, a]) => a);
    const i = order.indexOf(cur);
    order[(i + dir + order.length) % order.length]?.focus();
  });

  /* ---------------------------------------------------------------- Ezzy */

  let ezzyUntil = 0;
  let nextGlance = 9000 + Math.random() * 5000;
  let nextBurst = 0;
  let typedAcc = 0;
  let holdUntil = 0;
  function wave(ms = 1800) {
    st.ezzy = 'wave';
    ezzyUntil = st.t + ms;
    dirty = true;
    if (st.still) frame();
  }
  ezzyHit.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') (wave(), wake());
  });
  ezzyHit.addEventListener('click', () => (wave(), wake()));

  // The hidden one: click or tap the window glass and a gull crosses it. No tag, no focus, no hint.
  root.querySelector<HTMLElement>('[data-window]')?.addEventListener('click', () => {
    if (st.still || (st.gull !== undefined && st.t - st.gull < GULL_MS)) return;
    st.gull = st.t;
    wake();
  });

  function behave(dt: number) {
    if (st.ezzy !== 'type' && st.t > ezzyUntil) {
      st.ezzy = 'type';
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
      nextBurst = st.t + (st.typing ? 1600 + Math.random() * 2600 : 500 + Math.random() * 1500);
    }
    if (st.typing && st.ezzy === 'type' && st.t > holdUntil) {
      typedAcc += dt;
      if (typedAcc > 110) {
        typedAcc = 0;
        st.typed++;
        const total = st.commit ? st.commit.message.length + 8 : 60;
        if (st.commit && st.typed > total) {
          holdUntil = st.t + 5000;
          st.typed = 0;
        }
        if (!st.commit && st.typed > 600) st.typed = 0;
      }
    }
  }

  /* ---------------------------------------------------------------- tag springs */

  function kick(id: ObjectId, dir: number) {
    const tag = tags.get(id);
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
  let visible = true;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let phaseTimer = 0;

  function tick(ts: number) {
    raf = 0;
    const dt = Math.min(ts - (last || ts), 100);
    last = ts;
    st.t += dt;
    behave(dt);
    if (springing) springs(dt);
    // Pixel animation runs at a low, steady rate; faster while something is popping or reacting.
    const busy =
      st.active !== null ||
      (st.gull !== undefined && st.t - st.gull < GULL_MS) ||
      [...st.objects.values()].some((o) => st.t - o.t0 < 900);
    acc += dt;
    if (acc >= (busy ? 33 : 83) || dirty) {
      acc = 0;
      frame();
    }
    if (visible && !document.hidden && !st.still) raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (st.still) return void frame();
    if (!raf && visible && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  }

  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) wake();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) (updatePhase(), wake());
  });
  reduce.addEventListener('change', () => {
    st.still = reduce.matches;
    root.toggleAttribute('data-still', st.still);
    dirty = true;
    wake();
    frame();
  });
  new ResizeObserver(() => {
    measure();
    frame();
    if (st.active) showCard(st.active);
  }).observe(stage);

  phaseTimer = window.setInterval(updatePhase, 60000);
  void phaseTimer;

  // Start: everything on the desk as of today, at the real time of day.
  root.toggleAttribute('data-still', st.still);
  updatePhase();
  measure();
  applyDate(todayMs, false);
  root.setAttribute('data-live', '');
  frame();
  wake();
  void loadWeather().then(() => {
    dirty = true;
    if (st.still) frame();
  });
  // A small hello once the room is on screen.
  if (!st.still) setTimeout(() => visible && !st.active && wave(1600), 900);
}
