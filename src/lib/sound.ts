/**
 * The site's sounds, all made here with Web Audio (no files): tags, the light switch, keys, things landing
 * on the desk, the wind tunnel. On by default and quiet; the speaker button turns them off and is remembered.
 * Browsers only allow sound after a tap, click or key press, so a visitor who just looks hears nothing.
 */
const KEY = 'sound';
const LEVEL = 0.5;

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let noise: AudioBuffer | null = null;
let on = true;
try {
  on = localStorage.getItem(KEY) !== 'off';
} catch {}

export const soundOn = () => on;

export function setSound(next: boolean) {
  on = next;
  try {
    next ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'off');
  } catch {}
  if (out && ctx) out.gain.setTargetAtTime(on ? LEVEL : 0, ctx.currentTime, 0.02);
  if (on) wake();
  document.dispatchEvent(new CustomEvent('sitesound'));
}

/** Starts the audio engine. Only works (and only runs) inside a visitor's own tap, click or key press. */
function wake() {
  if (!on) return;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      // On iPhone: play along with whatever is already playing, and obey the silent switch.
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      ctx = new AC();
    } catch {
      return;
    }
    out = ctx.createGain();
    out.gain.value = LEVEL;
    out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
}
if (typeof window !== 'undefined') {
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, wake, { capture: true, passive: true });
  // No sound from a tab nobody is looking at.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (on) void ctx.resume();
  });
}

const ready = () => (on && ctx && out && ctx.state === 'running' ? { ctx, out } : null);

interface Hiss {
  at?: number;
  ms: number;
  gain: number;
  freq: number;
  q?: number;
  type?: BiquadFilterType;
  /** Where the filter slides to by the end. */
  to?: number;
}
/** A burst of filtered noise: paper, clicks, wind. */
function hiss({ at = 0, ms, gain, freq, q = 0.8, type = 'bandpass', to }: Hiss) {
  const a = ready();
  if (!a || !noise) return;
  const t = a.ctx.currentTime + at / 1000, end = t + ms / 1000;
  const src = a.ctx.createBufferSource();
  src.buffer = noise;
  const f = a.ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, end);
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.012, ms / 4000));
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  src.connect(f).connect(g).connect(a.out);
  src.start(t, Math.random() * 0.8);
  src.stop(end + 0.02);
}

/** A short pitched blip. */
function tone(freq: number, ms: number, gain: number, { at = 0, to, type = 'sine' as OscillatorType }: { at?: number; to?: number; type?: OscillatorType } = {}) {
  const a = ready();
  if (!a) return;
  const t = a.ctx.currentTime + at / 1000, end = t + ms / 1000;
  const o = a.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, end);
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  o.connect(g).connect(a.out);
  o.start(t);
  o.stop(end + 0.02);
}

const vary = (n: number, by = 0.12) => n * (1 - by + Math.random() * by * 2);
let lastTag = 0;

export const sound = {
  /** A paper tag swings. */
  tag() {
    const n = performance.now();
    if (n - lastTag < 90) return;
    lastTag = n;
    hiss({ ms: 70, gain: 0.05, freq: vary(3400), q: 0.7 });
  },
  /** The wall switch. */
  flip(up: boolean) {
    hiss({ ms: 22, gain: 0.3, freq: 2600, q: 2 });
    tone(up ? 240 : 180, 45, 0.12, { to: up ? 170 : 120, type: 'square' });
  },
  /** One key on a keyboard. */
  key() {
    hiss({ ms: 24, gain: 0.11, freq: vary(2300, 0.2), q: 1.6 });
    tone(vary(190), 26, 0.05, { to: 120 });
  },
  /** Something lands on the desk. `weight` 0 to 1. */
  thud(weight = 0.5) {
    tone(vary(190 - weight * 90), 110, 0.2 + weight * 0.12, { to: 55 });
    hiss({ ms: 40, gain: 0.07, freq: 900, type: 'lowpass' });
  },
  /** A pushpin into cork. */
  pin() {
    tone(320, 60, 0.18, { to: 110 });
    hiss({ ms: 45, gain: 0.12, freq: 1400, q: 1.2 });
  },
  /** The camera pushes in (or back out). */
  zoom(back = false) {
    hiss({ ms: 480, gain: 0.07, freq: back ? 1300 : 320, to: back ? 320 : 1300, q: 0.9 });
  },
  /** Pixels turning into the real thing. */
  resolve() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 110, 0.035, { at: i * 105, type: 'triangle' }));
    hiss({ ms: 420, gain: 0.03, freq: 2400, to: 6000, q: 0.5 });
  },
  /** A hit that gets through. */
  crack() {
    hiss({ ms: 140, gain: 0.28, freq: 1500, to: 300, q: 0.6 });
    tone(130, 130, 0.22, { to: 45, type: 'triangle' });
  },
  /** A hit that bounces off. */
  clang() {
    tone(1180, 160, 0.06, { type: 'square', to: 1100 });
    hiss({ ms: 40, gain: 0.12, freq: 4200, q: 3 });
  },
  /** A brick set in place. */
  set() {
    tone(260, 60, 0.16, { to: 150 });
    hiss({ ms: 30, gain: 0.1, freq: 1100 });
  },
  /** A small bell. */
  bell() {
    tone(1568, 520, 0.07);
    tone(2349, 380, 0.04);
    tone(3136, 240, 0.02);
  },
  cheer() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 150, 0.06, { at: i * 85, type: 'triangle' }));
  },
  gull() {
    for (const at of [0, 260, 470]) tone(vary(1500, 0.05), 190, 0.035, { at, to: 900, type: 'triangle' });
  },
  /** A soft tick: picking a color, stepping the timeline. */
  tick() {
    hiss({ ms: 18, gain: 0.1, freq: vary(3000, 0.08), q: 2.2 });
  },
};

/** The wind tunnel's fan: a low rush that follows `level` (0 to 1). Call it every frame while it runs. */
let fan: { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
export function wind(level: number) {
  const a = ready();
  if (!a || !noise) return;
  if (level <= 0.001) {
    if (fan) {
      const f = fan;
      fan = null;
      f.gain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.12);
      f.src.stop(a.ctx.currentTime + 0.8);
    }
    return;
  }
  if (!fan) {
    const src = a.ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = a.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300;
    const gain = a.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(a.out);
    src.start();
    fan = { src, gain, filter };
  }
  fan.gain.gain.setTargetAtTime(0.02 + level * 0.07, a.ctx.currentTime, 0.1);
  fan.filter.frequency.setTargetAtTime(260 + level * 900, a.ctx.currentTime, 0.1);
}
