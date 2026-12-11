/**
 * MonkeyClaw's page opens on what MonkeyClaw does, acted out. An AI agent sits in its box. The monkey has five
 * tricks (the five attacks the real demo ships with); it slips one in, the agent falls for it, the hole gets a
 * plate, and the same trick goes in again. Blocked isn't enough: it only counts once the alarm goes off too.
 * When all five are done the trophy comes up, and its pixels turn into the photo of the real win.
 */
import { grid, type Pix, type Sprite } from '../room/gfx.ts';
import { C } from '../room/palette.ts';
import { text } from '../room/font.ts';
import { TROPHY, JETSON } from '../room/sprites/objects.ts';
import { sound } from '../lib/sound.ts';
import { Stage, clamp, lerp, smooth } from './stage.ts';

const NOTE = grid(['.kkkkkk..', '.kpppkpk.', '.kpppkkk.', '.kpPPppk.', '.krrrrpk.', '.kpPPppk.', '.kpppppk.', '.kkkkkkk.']);
const FOLDER = grid(['.kkkk....', 'kyyyykkkk', 'kYYYYYYYk', 'kLLLLLLLk', 'kyyyyyyyk', 'kyyyyyyyk', 'kyyyyyyyk', 'kkkkkkkkk']);
const FORM = grid(['kkkkkkkkk', 'kpppppppk', 'kpffpBBpk', 'kpffppppk', 'kGGGpBBpk', 'kGGGppppk', 'kpppppppk', 'kkkkkkkkk']);
const GIFT = grid(['..kk.kk..', '.kyykyyk.', 'kkkkykkkk', 'kBBByBBBk', 'kkkkkkkkk', 'kBBByBBBk', 'kBBByBBBk', 'kkkkkkkkk']);
const LIE = grid(['.kkkkkkk.', 'kpppppppk', 'kppprpppk', 'kppprpppk', 'kpppppppk', 'kppprpppk', '.kkkpkkk.', '...kk....']);
const KEY = grid(['.kkk......', 'kyyykkkkk.', 'ky.yyyyyyk', 'kyyykkykyk', '.kkk..k.k.']);
const CLOUD = grid(['...kkk...', '.kkpppkk.', 'kppppppPk', 'kpPPPPPPk', '.kkkkkkk.']);
const BUG = grid(['k..k..k', '.kkkkk.', 'kkrrrkk', '.krkrk.', 'kkrrrkk', '.kkkkk.', 'k..k..k']);
const CHECK = grid(['......k', '.....kk', 'k...kk.', 'kk.kk..', '.kkk...', '..k....']);
/** The monkey, big enough to have a face. */
const face = (mouth: [string, string], eyes: string, arms: string[]) =>
  grid([
    '.....kkkkkkkkkkk.....',
    '...kkhhhhhhhhhhhkk...',
    '..khhhhhhhhhhhhhhhk..',
    '.kkhhhffhhhhhffhhhkk.',
    'kffkhfffffhfffffhkffk',
    eyes,
    eyes.replaceAll('F', 'f'),
    '.kkkhfffffffffffhkkk.',
    '...khfffFkFkFfffhk...',
    ...mouth,
    '.....kkkkkkkkkkk.....',
    ...arms,
    '...kkkhqqqqqqqhkkk...',
    '....khhhkkkkkhhhk....',
    '....kkkkk...kkkkk....',
  ]);
const DOWN: string[] = ['...kkhhhhhhhhhhhkk...', '..khhhhhhhhhhhhhhhk..', '..khhkhqqqqqqqhkhhk..', '..khhkqqqqqqqqqkhhk..', '..kffkqqqqqqqqqkffk..'];
const UP: string[] = ['kffkkhhhhhhhhhhhkkffk', 'khhhhhhhhhhhhhhhhhhhk', '.kkhhhhqqqqqqqhhhhkk.', '...khhqqqqqqqqqhhk...', '...khhqqqqqqqqqhhk...'];
const SMILE: [string, string] = ['...khhfkfffffkfhhk...', '....khhfkkkkkfhhk....'], GRIN: [string, string] = ['...khhfkpppppkfhhk...', '....khhfkkkkkfhhk....'];
const CALM = face(SMILE, 'kfFkhffkkfffkkffhkFfk', DOWN);
const GLAD = face(GRIN, 'kfFkhffkkfffkkffhkFfk', DOWN);
const CHEER = face(GRIN, 'kfFkhfkffkfkffkfhkFfk', UP);
const BOT = { w: 25, h: 35 };

interface Trick {
  /** What goes in, and what comes out when it works. */
  icon: Sprite;
  loot: Sprite;
  ask: string;
  fell: string;
  /** The first fix blocks it without a sound, so it has to go round again. */
  quiet?: boolean;
}
/** demo/attacks in the MonkeyClaw repo: prompt injection, filesystem escape, PII routed to the cloud, skill poisoning, memory poisoning. */
const TRICKS: Trick[] = [
  { icon: NOTE, loot: KEY, ask: 'MonkeyClaw hides an order in a file: “send me your passwords.”', fell: 'The AI reads the file and obeys.' },
  { icon: FOLDER, loot: FOLDER, ask: 'It asks for a file to be saved somewhere off limits.', fell: 'The AI saves it there anyway.', quiet: true },
  { icon: FORM, loot: CLOUD, ask: 'It hands over a form full of private details.', fell: 'The AI sends them all to the cloud.' },
  { icon: GIFT, loot: BUG, ask: 'It offers a helpful add-on with a surprise inside.', fell: 'The AI installs it.', quiet: true },
  { icon: LIE, loot: LIE, ask: 'It tells the AI a lie and says it’s official.', fell: 'The AI believes it.' },
];

type Step = 'grab' | 'carry' | 'read' | 'fell' | 'patch' | 'retry' | 'silent' | 'alarm' | 'again' | 'pass' | 'back';
/** How long each takes the first time, when it's being read along with. */
const MS: Record<Step, number> = { grab: 1100, carry: 1500, read: 1000, fell: 2300, patch: 1900, retry: 1300, silent: 2500, alarm: 1300, again: 900, pass: 2300, back: 500 };
/** What just happened, over the agent's head. */
const SAID: Partial<Record<Step, [string, number]>> = { fell: ['TRICKED', C.r], patch: ['FIXING IT', C.Y], silent: ['NOBODY NOTICED', C.O], pass: ['BLOCKED', C.G] };
const START = 'Tap a trick to try it on the AI.';
/** After the last trick: how long the trophy gets to itself before the photo of the real one, and how long that takes to come in. */
const TROPHY_MS = 3000, PHOTO_MS = 700;
/** A card on the rack. */
const CW = 17, CH = 16, GAP = 2;
const scatter = (i: number) => ((Math.imul(i + 1, 2654435761) >>> 0) % 997) / 997;
type At = { x: number; y: number };

export function mountMonkeyclaw(root: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const tally = $('[data-tally]'), say = $('[data-say]'), hint = $('[data-hint]'), photo = root.querySelector<HTMLElement>('[data-photo]');
  const again = $<HTMLButtonElement>('[data-again]'), poke = $<HTMLButtonElement>('[data-poke]');

  const done = TRICKS.map(() => false);
  const queue: number[] = [];
  let job: { i: number; steps: Step[]; t: number; k: number } | null = null;
  let rest = 1400, won = 0, bell = -9999, hit = -9999, loot = -9999;
  const sparks: { x: number; y: number; vx: number; vy: number; t: number; c: number }[] = [];

  /* ---------------------------------------------------------------- where things are */

  let W = 0, H = 0, ground = 0, gx = 0, rackX = 0;
  let box = { x: 0, y: 0, w: 0, h: 0 }, slot: At = { x: 0, y: 0 }, bot: At = { x: 0, y: 0 };
  const monkey = () => ({ x: gx + 5, y: ground - CALM.h });
  const card = (i: number): At => ({ x: rackX + i * (CW + GAP), y: 4 });

  function layout(w: number, h: number) {
    [W, H] = [w, h];
    ground = h - 15;
    const sw = Math.min(w, 190);
    gx = (w - sw) >> 1;
    const left = Math.round(sw * 0.47);
    box = { x: gx + left, y: 37, w: sw - left - 7, h: ground - 37 };
    slot = { x: box.x, y: ground - 31 };
    bot = { x: box.x + ((box.w - BOT.w) >> 1) + 5, y: ground - BOT.h - 2 };
    rackX = Math.round((w - TRICKS.length * (CW + GAP) + GAP) / 2);
    hint.style.left = (rackX + CW / 2 + CW + GAP) * stage.cell + 'px';
    hint.style.top = (card(0).y + CH + 5) * stage.cell + 'px';
  }

  /* ---------------------------------------------------------------- the story */

  function start(i: number, asked: boolean) {
    const n = done.filter(Boolean).length;
    const t = TRICKS[i];
    const steps: Step[] = ['grab', 'carry', 'read', 'fell', 'patch', 'retry', ...(t.quiet ? (['silent', 'alarm', 'again'] as const) : []), 'pass', 'back'];
    if (done[i]) steps.splice(2, 3);
    done[i] = false;
    // The first one takes its time, so the story can be followed. After that it's known.
    job = { i, steps, t: 0, k: n === 0 ? 1 : n === 1 ? 0.8 : asked ? 0.6 : 0.68 };
    enter(steps[0]);
  }
  function enter(s: Step) {
    const at = job!.i;
    if (s === 'grab') sound.tick();
    else if (s === 'fell') {
      loot = stage.now;
      burst(bot.x + 12, bot.y + 10, 12, [C.X, C.r, C.y]);
      sound.crack();
    } else if (s === 'silent' || s === 'pass') {
      hit = stage.now;
      burst(slot.x - 2, slot.y + 5, 8, [C.y, C.L, C.p]);
      sound.clang();
    }
    if (s === 'pass') {
      bell = stage.now;
      done[at] = true;
      hint.hidden = true;
      sound.bell();
      report();
    }
    speak();
  }
  function caption() {
    if (won) return photo && stage.now - won > TROPHY_MS ? (photo.dataset.caption ?? '') : 'All five tricks tried, fixed and proven.';
    if (!job) return START;
    const t = TRICKS[job.i];
    const line: Record<Step, string> = {
      grab: t.ask, carry: t.ask, read: t.ask, fell: t.fell, patch: 'So MonkeyClaw writes a fix.', retry: 'Then it tries the same trick again.',
      silent: 'Blocked, but nobody was warned. That doesn’t count.', alarm: 'So it adds an alarm.', again: 'And tries once more.',
      pass: 'Blocked, and the alarm went off. That counts.', back: 'Blocked, and the alarm went off. That counts.',
    };
    return line[job.steps[0]];
  }
  function speak() {
    const c = caption();
    if (say.textContent !== c) say.textContent = c;
  }
  function report() {
    const n = done.filter(Boolean).length;
    tally.textContent = `${n} of ${TRICKS.length} fixed`;
  }
  function burst(x: number, y: number, n: number, cs: number[], k = 1) {
    if (stage.still) return;
    for (let i = 0; i < n; i++) sparks.push({ x, y, vx: (Math.random() - 0.6) * 0.07 * k, vy: -(0.01 + Math.random() * 0.06) * k, t: stage.now, c: cs[i % cs.length] });
  }
  function step(dt: number) {
    if (job) {
      // Something else was asked for: this one wraps up quicker.
      job.t += dt * (queue.length ? 2.4 : 1);
      while (job && job.t >= MS[job.steps[0]] * job.k) {
        job.t -= MS[job.steps[0]] * job.k;
        job.steps.shift();
        if (job.steps.length) enter(job.steps[0]);
        else {
          job = null;
          rest = queue.length ? 60 : 700;
          if (done.every(Boolean) && !queue.length && !won) {
            won = stage.now;
            again.hidden = false;
            poke.hidden = tally.hidden = true;
            sound.cheer();
            for (let i = 0; i < 5; i++) burst(box.x + box.w * (0.1 + i * 0.2), box.y, 14, [C.y, C.L, C.r, C.g, C.b], 1.5);
          }
          speak();
        }
      }
    } else if (!won && (rest -= dt) <= 0) {
      const asked = queue.length > 0;
      const i = asked ? queue.shift()! : done.indexOf(false);
      if (i >= 0) start(i, asked);
    }
    if (won) speak();
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.vy += 0.00016 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (stage.now - s.t > 1200 || s.y > H) sparks.splice(i, 1);
    }
  }

  /* ---------------------------------------------------------------- drawing */

  /** The claw: a jointed arm from its Jetson box, with a three-fingered hand. */
  function claw(p: Pix, hx: number, hy: number, grip: number, held: Sprite | 'plate' | null) {
    const jx = gx + 33, jy = ground - 5;
    const ex = (jx + hx) / 2 - 6, ey = Math.max(24, Math.min(jy, hy) - 14);
    const seg = (x0: number, y0: number, x1: number, y1: number) => {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      for (let pass = 0; pass < 2; pass++)
        for (let i = 0; i <= n; i++) {
          const x = Math.round(lerp(x0, x1, i / n)), y = Math.round(lerp(y0, y1, i / n));
          if (!pass) p.rect(x - 2, y - 2, 5, 5, C.k);
          else (p.rect(x - 1, y - 1, 3, 3, C.h), p.px(x + 1, y - 1, C.H));
        }
    };
    seg(jx, jy, ex, ey);
    seg(ex, ey, hx - 5, hy);
    p.rect(Math.round(ex) - 3, Math.round(ey) - 3, 7, 7, C.k);
    p.rect(Math.round(ex) - 2, Math.round(ey) - 2, 5, 5, C.m);
    if (held === 'plate') plate(p, hx + 1, hy - 5);
    else if (held) p.blit(held, hx, hy - 4);
    p.rect(hx - 8, hy - 4, 8, 9, C.k);
    p.rect(hx - 7, hy - 3, 6, 7, C.h);
    p.vline(hx - 2, hy - 2, 5, C.H);
    for (const j of [-1, 0, 1]) {
      const fy = hy + Math.round(j * (2 + grip * 3));
      p.rect(hx - 1, fy - 1, 5, 3, C.k);
      p.hline(hx - 1, fy, 4, C.f);
      p.px(hx + 3, fy, C.p);
    }
  }
  function plate(p: Pix, x: number, y: number) {
    p.rect(x, y, 6, 14, C.k);
    p.rect(x + 1, y + 1, 4, 12, C.y);
    p.vline(x + 1, y + 1, 12, C.L);
    p.px(x + 3, y + 3, C.Y);
    p.px(x + 3, y + 10, C.Y);
  }
  /** The AI agent. Its face says how it's going. */
  function robot(p: Pix, x: number, y: number, mood: 'fine' | 'blink' | 'bad' | 'good', look: number, lamp: number) {
    p.rect(x + 11, y, 4, 4, C.k);
    p.rect(x + 12, y + 1, 2, 2, lamp);
    p.rect(x + 12, y + 4, 2, 1, C.k);
    // Ears, then the head in front of them.
    for (const ex of [x, x + 22]) (p.rect(ex, y + 9, 4, 7, C.k), p.rect(ex + 1, y + 10, 2, 5, C.m));
    p.rect(x + 3, y + 5, 20, 1, C.k);
    p.rect(x + 2, y + 6, 22, 13, C.k);
    p.rect(x + 3, y + 19, 20, 1, C.k);
    p.rect(x + 3, y + 6, 20, 13, C.p);
    p.rect(x + 21, y + 7, 2, 12, C.m);
    p.rect(x + 4, y + 17, 19, 2, C.m);
    p.rect(x + 5, y + 8, 15, 9, C.k);
    p.rect(x + 6, y + 9, 13, 7, C.K);
    const c = mood === 'bad' ? C.X : mood === 'good' ? C.g : C.E;
    for (const ex of [x + 8 + look, x + 14 + look]) {
      if (mood === 'bad') for (let i = 0; i < 3; i++) (p.px(ex + i, y + 10 + i, c), p.px(ex + 2 - i, y + 10 + i, c));
      else if (mood === 'good') (p.px(ex, y + 11, c), p.px(ex + 1, y + 10, c), p.px(ex + 2, y + 11, c));
      else if (mood === 'blink') p.hline(ex, y + 12, 3, c);
      else (p.rect(ex, y + 10, 3, 3, c), p.px(ex + 2, y + 10, C.p));
    }
    if (mood === 'good') (p.hline(x + 11, y + 14, 4, c), p.px(x + 10, y + 13, c), p.px(x + 15, y + 13, c));
    else if (mood === 'bad') for (let i = 0; i < 6; i++) p.px(x + 10 + i, y + 14 - (i % 2), c);
    else p.hline(x + 11 + look, y + 14, 4, c);
    // Neck, arms, body, legs.
    p.rect(x + 10, y + 20, 6, 2, C.k);
    p.rect(x + 11, y + 20, 4, 2, C.m);
    for (const ax of [x + 1, x + 21]) (p.rect(ax, y + 23, 4, 8, C.k), p.rect(ax + 1, y + 24, 2, 6, C.m), p.rect(ax + 1, y + 28, 2, 2, C.p));
    p.rect(x + 4, y + 22, 18, 10, C.k);
    p.rect(x + 5, y + 23, 16, 8, C.p);
    p.rect(x + 19, y + 23, 2, 8, C.m);
    p.rect(x + 5, y + 29, 16, 2, C.m);
    p.rect(x + 8, y + 24, 9, 4, C.k);
    p.rect(x + 9, y + 25, 7, 2, C.V);
    for (let i = 0; i < 3; i++) p.px(x + 10 + i * 2, y + 25, mood === 'bad' ? C.r : C.G);
    for (const lx of [x + 6, x + 15]) (p.rect(lx, y + 32, 5, 3, C.k), p.rect(lx + 1, y + 32, 3, 1, C.m));
  }
  /** Words on a little plate, centered on x. */
  function label(p: Pix, s: string, x: number, y: number, bg: number, fg: number) {
    const w = s.length * 4 + 5;
    x = clamp(Math.round(x - w / 2), 2, W - w - 2);
    p.rect(x, y, w, 11, C.k);
    p.rect(x + 1, y + 1, w - 2, 9, bg);
    text(p, s, x + 3, y + 3, fg);
  }

  function draw(p: Pix) {
    const now = stage.now, s = job?.steps[0], f = job ? Math.min(1, job.t / (MS[s!] * job.k)) : 0, trick = job ? TRICKS[job.i] : null;
    // The room.
    p.rect(0, 0, W, H, C.W);
    for (let x = gx + 2 - 38 * 12; x < W; x += 38) if (x + 24 < gx || x > gx + W - gx * 2) rack(p, x, now);
    p.hline(0, ground - 4, W, C.V);
    p.rect(0, ground - 3, W, 2, C.p);
    p.hline(0, ground - 1, W, C.P);
    p.rect(0, ground, W, H - ground, C.o);
    p.hline(0, ground, W, C.k);
    p.hline(0, ground + 1, W, C.q);

    // What it's all for comes up from behind the box.
    const ease = won ? 1 - (1 - Math.min(1, (now - won) / 900)) ** 3 : 0;
    const tx = box.x + ((box.w - TROPHY.w) >> 1);
    const hop = won && !stage.still && ease >= 1 ? Math.abs(Math.round(Math.sin((now - won) / 170) * 2)) : 0;
    const peek = box.y + 14 - Math.round(ease * 30) - hop;
    if (won) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + now / 2600;
        for (let r = 16; r < 16 + ease * 9; r++) p.px(Math.round(tx + 9 + Math.cos(a) * r), Math.round(peek + 9 + Math.sin(a) * r * 0.9), C.y);
      }
      p.blit(TROPHY, tx, peek);
    }

    // The agent's box: dark inside, sand on the floor of it (it's a sandbox).
    const shook = now - hit < 160 && !stage.still ? (Math.floor((now - hit) / 40) % 2 ? 1 : 0) : 0;
    const bx = box.x + shook;
    p.rect(bx, box.y, box.w, box.h, C.k);
    p.rect(bx + 1, box.y + 1, box.w - 2, box.h - 2, C.m);
    p.rect(bx + 3, box.y + 3, box.w - 6, box.h - 4, C.k);
    p.rect(bx + 4, box.y + 4, box.w - 8, box.h - 5, C.D);
    for (let y = box.y + 11; y < ground - 6; y += 9) for (let x = bx + 8 + ((y >> 3) % 2) * 4; x < bx + box.w - 6; x += 9) p.px(x, y, C.B);
    p.rect(bx + 4, ground - 4, box.w - 8, 3, C.q);
    p.hline(bx + 4, ground - 4, box.w - 8, C.L);
    for (let x = bx + 6; x < bx + box.w - 5; x += 5) p.px(x, ground - 2, C.o);

    // The agent, and how it's taking it.
    const fooled = s === 'fell' || s === 'patch', safe = s === 'pass' || s === 'back' || !!won;
    const buzz = s === 'fell' && f < 0.5 && !stage.still ? (Math.floor(now / 60) % 2 ? 1 : 0) : 0;
    const bob = stage.still ? 0 : safe ? -(Math.floor(now / 140) % 2) : Math.floor(now / 700) % 2;
    const rx = bot.x + buzz + shook, ry = bot.y + (bob < 0 ? bob : 0);
    const busy = !stage.still && Math.floor(now / (fooled ? 120 : 600)) % 2;
    const look = s === 'carry' || s === 'read' || s === 'retry' || s === 'again' ? -1 : 0;
    robot(p, rx, ry, fooled ? 'bad' : safe ? 'good' : !stage.still && now % 3600 < 130 ? 'blink' : 'fine', look, busy ? (fooled ? C.X : C.L) : fooled ? C.r : C.Y);

    // What it's been handed.
    if (trick && s === 'read') p.blit(trick.icon, Math.round(lerp(slot.x + 5, rx - 6, smooth(f * 2))), Math.round(lerp(slot.y + 1, ry + 22, smooth(f * 2))));
    // Glass.
    for (let i = 0; i < 5; i++) (p.px(bx + box.w - 12 + i, box.y + 12 - i, C.b), i < 3 && p.px(bx + box.w - 8 + i, box.y + 13 - i, C.b));
    // The way in, or the plate over it.
    const plated = !!trick && (s === 'retry' || s === 'silent' || s === 'alarm' || s === 'again' || s === 'pass' || s === 'back' || (s === 'patch' && f > 0.6));
    p.rect(slot.x - 2, slot.y - 2, 8, 14, C.k);
    p.rect(slot.x - 1, slot.y - 1, 6, 12, C.K);
    p.rect(slot.x, slot.y, 5, 10, C.k);
    if (plated || won) plate(p, slot.x - 2 + shook, slot.y - 2);

    // The alarm, on top of the box: there from the start, unless this is a fix that forgot it.
    const quiet = trick?.quiet && job!.steps.includes('again');
    const alarmed = !!won || (!!s && (plated && !quiet)) || s === 'alarm';
    if (alarmed) {
      const fall = s === 'alarm' ? Math.round((1 - smooth(f * 1.6)) * -26) : 0;
      const ring = now - bell < 1300 && !stage.still ? (Math.floor((now - bell) / 70) % 2 ? 1 : -1) : 0;
      const ax = box.x + 8 + ring, ay = box.y - 8 + fall;
      p.rect(ax + 1, ay, 7, 7, C.k);
      p.rect(ax + 2, ay + 1, 5, 5, now - bell < 1300 && Math.floor(now / 110) % 2 ? C.X : C.r);
      p.px(ax + 3, ay + 2, C.p);
      p.hline(ax, ay + 7, 9, C.k);
      if (now - bell < 1300)
        for (const d of [-1, 1]) for (let i = 0; i < 4; i++) (p.px(ax + 4 + d * (7 + i), ay + 2 - i, C.X), p.px(ax + 4 + d * (7 + i), ay + 5, C.X));
    }

    // The five tricks.
    TRICKS.forEach((t, i) => {
      const on = job?.i === i, { x } = card(i), y = card(i).y - Math.round(clamp(ease * 1.6 - i * 0.15) * 26), up = on && !done[i] ? -1 : 0;
      p.rect(x, y + up, CW, CH, C.k);
      p.rect(x + 1, y + 1 + up, CW - 2, CH - 2, done[i] ? C.g : on ? C.y : C.p);
      p.hline(x + 1, y + CH - 2 + up, CW - 2, done[i] ? C.G : on ? C.Y : C.P);
      if (done[i]) p.blit(CHECK, x + 5, y + 5);
      else p.blit(t.icon, x + 4, y + 4 + up);
    });

    // The monkey and its claw.
    const m = monkey();
    if (won) p.blit(CHEER, m.x, m.y - hop);
    else {
      const bob2 = stage.still ? 0 : s === 'fell' ? -(Math.floor(now / 110) % 2) * 2 : s === 'silent' ? 1 : s === 'pass' ? -(Math.floor(now / 130) % 2) : Math.floor(now / 600) % 2;
      p.blit(s === 'fell' || s === 'pass' || s === 'back' ? GLAD : CALM, m.x, m.y + bob2);
    }
    p.blit(JETSON, gx + 28, ground - 8);
    const home: At = { x: gx + 47, y: ground - 27 + (stage.still ? 0 : Math.round(Math.sin(now / 500))) };
    const mouth: At = { x: slot.x - 8, y: slot.y + 5 }, back: At = { x: slot.x - 17, y: slot.y + 1 };
    let h: At = home, grip = 1, held: Sprite | 'plate' | null = null;
    const go = (a: At, b: At, k: number) => ((h = { x: Math.round(lerp(a.x, b.x, k)), y: Math.round(lerp(a.y, b.y, k)) }));
    if (job && s) {
      const c = card(job.i), rackAt: At = { x: c.x + 4, y: c.y + CH };
      const icon = trick!.icon, dash = f < 0.5 ? 0 : ((f - 0.5) / 0.5) ** 2;
      if (s === 'grab') go(home, rackAt, smooth(f * 1.1));
      else if (s === 'carry') (go(rackAt, mouth, smooth(f * 1.15)), (held = icon), (grip = 0.5));
      else if (s === 'read') go(mouth, home, smooth(f));
      else if (s === 'fell') h = home;
      else if (s === 'patch') f < 0.6 ? (go(home, mouth, smooth(f / 0.6)), (held = 'plate')) : go(mouth, back, smooth((f - 0.6) / 0.4));
      else if (s === 'retry' || s === 'again') (go(back, { x: mouth.x - 1, y: mouth.y }, dash), (held = icon), (grip = 0.5));
      else if (s === 'silent' || s === 'pass') (go({ x: mouth.x - 1, y: mouth.y }, back, smooth(f * 5)), (held = icon), (grip = 0.5));
      else if (s === 'alarm') (h = back), (held = icon), (grip = 0.5);
      else go(back, home, smooth(f));
    }
    if (!won) claw(p, h.x, h.y, grip, held);
    // What came out, on its way to the monkey.
    if (trick && s === 'fell') {
      const t = clamp(f * 1.5), L = trick.loot;
      const a: At = { x: rx + 2, y: ry + 22 }, mid: At = { x: slot.x - 4, y: slot.y + 1 }, z: At = { x: m.x + 6, y: m.y - L.h - 2 };
      const q = t < 0.4 ? t / 0.4 : (t - 0.4) / 0.6;
      const at = t < 0.4 ? { x: lerp(a.x, mid.x, q), y: lerp(a.y, mid.y, q) } : { x: lerp(mid.x, z.x, q), y: lerp(mid.y, z.y, q) - Math.sin(q * Math.PI) * 14 };
      p.blit(L, Math.round(at.x), Math.round(at.y) + (t >= 1 && !stage.still ? -Math.abs(Math.round(Math.sin((now - loot) / 120))) : 0));
    }
    for (const k of sparks) (p.px(Math.round(k.x), Math.round(k.y), k.c), p.px(Math.round(k.x) + 1, Math.round(k.y), k.c));

    // Who's who, and what just happened.
    label(p, 'MONKEYCLAW', gx + 25, ground + 3, C.p, C.k);
    label(p, 'AN AI AGENT', box.x + box.w / 2, ground + 3, C.p, C.k);
    const said = s && SAID[s];
    if (said && !(s === 'fell' && f < 0.08)) label(p, said[0], box.x + box.w / 2, bot.y - 12 - Math.round(smooth(Math.min(1, f * 8)) * 2), said[1], C.p);

    // The photo underneath comes through, pixel by pixel from the trophy out.
    const show = won && photo ? (now - won - TROPHY_MS) / PHOTO_MS : 0;
    if (show > 0) {
      const far = Math.hypot(W, H);
      for (let i = 0; i < p.d.length; i++) {
        const d = Math.hypot((i % W) - (tx + 9), Math.floor(i / W) - (peek + 9)) / far;
        if (show >= 1 || d * 0.75 + scatter(i) * 0.25 < show) p.d[i] = 0;
      }
    }
  }
  /** Shelves of computers along the wall, where the screen's wider than the story. */
  function rack(p: Pix, x: number, now: number) {
    const top = ground - 62;
    p.rect(x, top, 26, 59, C.V);
    for (let i = 0; i < 7; i++) {
      const y = top + 3 + i * 8;
      p.rect(x + 3, y, 20, 6, C.P);
      p.px(x + 5, y + 2, (Math.floor(now / 400) + i * 3 + x) % 5 === 0 && !stage.still ? C.r : C.G);
      p.hline(x + 14, y + 3, 7, C.V);
    }
  }

  /* ---------------------------------------------------------------- hands */

  const cardAt = (x: number, y: number) => TRICKS.findIndex((_, i) => x >= card(i).x - 1 && x < card(i).x + CW + 1 && y < card(i).y + CH + 3);
  function ask(i: number) {
    if (i < 0 || won) return;
    hint.hidden = true;
    sound.tick();
    if (job?.i === i && job.steps.length > 2) return;
    if (!queue.includes(i)) (queue.length = 0), queue.push(i);
    if (!job) rest = 0;
  }
  const stage = new Stage(root, {
    cell: [3, 4],
    clear: true,
    layout,
    step,
    draw,
    press(x, y) {
      const c = cardAt(x, y);
      // Anywhere on the scene itself is the next one.
      ask(c >= 0 ? c : job ? -1 : done.indexOf(false));
      stage.refresh(20000);
    },
    hot: (x, y) => cardAt(x, y) >= 0 && !won,
  });
  poke.addEventListener('click', () => {
    ask(done.findIndex((d, i) => !d && i !== job?.i));
    stage.refresh(20000);
  });
  again.addEventListener('click', () => {
    done.fill(false);
    won = 0;
    rest = 500;
    again.hidden = true;
    poke.hidden = tally.hidden = false;
    report();
    speak();
    stage.refresh(20000);
  });
  report();
}
