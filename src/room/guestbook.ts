/** The guestbook dialog: draw a 12×12 note for the corkboard, and see the ones that are up. */
import { C, hexOf } from './palette.ts';
import { INKS, NOTE, NOTE_RE } from './board.ts';
import { sound } from '../lib/sound.ts';

interface Note {
  px: string;
  name?: string;
  at?: number;
}
interface Opts {
  notes: Note[];
  mine: Note | null;
  /** A note was just sent. */
  pinned(n: Note): void;
}

const NAMES: Record<string, string> = { k: 'ink', m: 'grey', c: 'purple', r: 'red', o: 'orange', y: 'yellow', n: 'brown', g: 'light green', G: 'green', b: 'light blue', B: 'blue', D: 'navy', z: 'pink', '.': 'paper' };
const colorOf = (key: string) => hexOf(C[key === '.' ? 'p' : key]);

/** A note as a picture, `k` CSS px per pixel. */
export function noteImage(px: string, k: number): HTMLImageElement {
  const c = document.createElement('canvas');
  c.width = c.height = NOTE;
  const g = c.getContext('2d')!;
  for (let i = 0; i < NOTE * NOTE; i++) {
    g.fillStyle = colorOf(NOTE_RE.test(px) ? px[i] : '.');
    g.fillRect(i % NOTE, Math.floor(i / NOTE), 1, 1);
  }
  const img = new Image(NOTE * k, NOTE * k);
  img.src = c.toDataURL();
  return img;
}

let opts: Opts;
let ready = false;

export function openGuestbook(o: Opts) {
  opts = o;
  const dialog = document.querySelector<HTMLDialogElement>('[data-guestbook]');
  if (!dialog) return;
  if (!ready) ((ready = true), mount(dialog));
  dialog.dispatchEvent(new Event('fill'));
  dialog.showModal();
}

function mount(dialog: HTMLDialogElement) {
  const q = <T extends Element>(s: string) => dialog.querySelector<T>(s)!;
  const canvas = q<HTMLCanvasElement>('[data-draw]');
  const inks = q<HTMLElement>('[data-inks]');
  const name = q<HTMLInputElement>('[data-name]');
  const send = q<HTMLButtonElement>('[data-send]');
  const undo = q<HTMLButtonElement>('[data-undo]');
  const clear = q<HTMLButtonElement>('[data-clear]');
  const msg = q<HTMLElement>('[data-msg]');
  const wall = q<HTMLElement>('[data-wall]');
  const none = q<HTMLElement>('[data-none]');
  const g = canvas.getContext('2d')!;
  const CELL = 24;
  canvas.width = canvas.height = NOTE * CELL;

  let px: string[] = Array(NOTE * NOTE).fill('.');
  let past: string[] = [];
  let ink = 'k';
  /** Where the keyboard is, while the canvas has focus. */
  let at = -1;

  function draw() {
    for (let i = 0; i < px.length; i++) {
      const x = (i % NOTE) * CELL, y = Math.floor(i / NOTE) * CELL;
      g.fillStyle = colorOf(px[i]);
      g.fillRect(x, y, CELL, CELL);
      if (px[i] === '.') {
        g.fillStyle = 'rgb(36 33 43 / 0.09)';
        g.fillRect(x + CELL - 1, y, 1, CELL);
        g.fillRect(x, y + CELL - 1, CELL, 1);
      }
    }
    if (at >= 0) {
      g.strokeStyle = '#24212b';
      g.lineWidth = 2;
      g.strokeRect((at % NOTE) * CELL + 2, Math.floor(at / NOTE) * CELL + 2, CELL - 4, CELL - 4);
    }
    const blank = px.every((p) => p === '.');
    undo.disabled = !past.length;
    clear.disabled = blank;
    send.disabled = px.filter((p) => p !== '.').length < 4;
  }
  function dab(i: number) {
    if (px[i] === ink) return;
    px[i] = ink;
    sound.tick();
    draw();
  }
  const keep = () => {
    past.push(px.join(''));
    if (past.length > 60) past.shift();
  };

  for (const key of [...INKS, '.']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ink';
    b.style.setProperty('--ink-color', colorOf(key));
    b.setAttribute('aria-label', key === '.' ? 'Eraser' : NAMES[key]);
    b.setAttribute('aria-pressed', String(key === ink));
    if (key === '.') b.dataset.eraser = '';
    b.addEventListener('click', () => {
      ink = key;
      inks.querySelectorAll('.ink').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      sound.tick();
    });
    inks.append(b);
  }

  // Drawing: dab, or drag a line.
  let from: [number, number] | null = null;
  const cellAt = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [Math.floor(((e.clientX - r.left) / r.width) * NOTE), Math.floor(((e.clientY - r.top) / r.height) * NOTE)];
  };
  const inside = ([x, y]: [number, number]) => x >= 0 && y >= 0 && x < NOTE && y < NOTE;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId);
    at = -1;
    keep();
    from = cellAt(e);
    if (inside(from)) dab(from[1] * NOTE + from[0]);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!from) return;
    for (const ev of e.getCoalescedEvents?.() ?? [e]) {
      const to = cellAt(ev);
      const n = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
      for (let k = 1; k <= n; k++) {
        const c: [number, number] = [Math.round(from[0] + ((to[0] - from[0]) * k) / n), Math.round(from[1] + ((to[1] - from[1]) * k) / n)];
        if (inside(c)) dab(c[1] * NOTE + c[0]);
      }
      from = to;
    }
  });
  for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, () => (from = null));
  canvas.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -NOTE, ArrowDown: NOTE }[e.key];
    if (move) {
      e.preventDefault();
      if (at < 0) at = 5 * NOTE + 5;
      else if (Math.abs(move) === 1 ? Math.floor((at + move) / NOTE) === Math.floor(at / NOTE) && at + move >= 0 : at + move >= 0 && at + move < px.length) at += move;
      draw();
    } else if ((e.key === ' ' || e.key === 'Enter') && at >= 0) {
      e.preventDefault();
      keep();
      dab(at);
    }
  });
  canvas.addEventListener('blur', () => ((at = -1), draw()));
  undo.addEventListener('click', () => {
    const was = past.pop();
    if (was) px = [...was];
    draw();
  });
  clear.addEventListener('click', () => {
    keep();
    px = px.map(() => '.');
    draw();
  });

  send.addEventListener('click', async () => {
    const note: Note = { px: px.join(''), at: Date.now() };
    const who = name.value.trim();
    if (who) note.name = who;
    send.disabled = true;
    msg.textContent = '';
    try {
      const r = await fetch('/guestbook/notes.json', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(note) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error);
      try {
        localStorage.setItem('guestbook-mine', JSON.stringify(note));
      } catch {}
      opts.mine = note;
      opts.pinned(note);
      px = px.map(() => '.');
      past = [];
      fill();
      msg.textContent = 'Got it. Only you can see it until I’ve had a look.';
    } catch (e) {
      msg.textContent = (e instanceof Error && e.message && !/fetch/i.test(e.message) && e.message) || 'That didn’t go through. Try again in a minute.';
    }
    draw();
  });

  function fill() {
    const all = [...(opts.mine ? [opts.mine] : []), ...opts.notes.filter((n) => n.px !== opts.mine?.px)];
    none.hidden = all.length > 0;
    wall.replaceChildren(
      ...all.map((n) => {
        const li = document.createElement('li');
        const img = noteImage(n.px, 5);
        const who = n === opts.mine ? 'You' : (n.name ?? '');
        img.alt = who ? `A drawing by ${who}` : 'A drawing';
        li.append(img);
        if (who) li.append(Object.assign(document.createElement('span'), { textContent: who }));
        return li;
      }),
    );
    msg.textContent = '';
    draw();
  }
  dialog.addEventListener('fill', fill);
  q<HTMLButtonElement>('[data-close]').addEventListener('click', () => dialog.close());
  // A click on the dimmed page behind closes it too.
  dialog.addEventListener('pointerdown', (e) => e.target === dialog && dialog.close());
}
