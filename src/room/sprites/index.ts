import { Pix, type Sprite } from '../gfx.ts';
import { drawScene, LAYOUTS, staticState, type ObjectId, type Spot } from '../scene.ts';
import { BUST, BUST_BLINK } from './ezzy.ts';

/** Every id the room can draw. Room-tier project files must use one of these as `sprite`. */
export const OBJECT_IDS: readonly ObjectId[] = [
  'downright', 'caveira', 'monkeyclaw', 'kutta', 'etch', 'dishwatch', 'argyph', 'flowe', 'coops', 'mathpilot', 'izu',
];

const cache = new Map<string, Sprite>();
/** Extra rows above the box a sprite keeps (MonkeyClaw's trophy handles). */
const PAD: Partial<Record<string, number>> = { monkeyclaw: 3 };

/**
 * Where spriteFor(id)'s top-left falls on `spot` in a room layout, so the standalone sprite lines up
 * with the object as drawn there. Dish Watch's sprite is tucked, so it lines up on the rack instead.
 */
export function spriteAnchor(id: ObjectId, spot: Spot): readonly [number, number] {
  if (id === 'dishwatch' && spot.at2) return [spot.at2[0], spot.at2[1] - 11];
  return [spot.box[0], spot.box[1] - (PAD[id] ?? 0)];
}

/** A sprite's blink frame, if it has one (only 'ezzy'): same size, eyes shut. */
export function blinkFor(id: string): Sprite | undefined {
  return id === 'ezzy' ? BUST_BLINK : undefined;
}

/**
 * A standalone sprite for one object, cut from the wide room exactly as it's drawn there
 * (so a page header and the room always match). 'ezzy' is the bust.
 */
export function spriteFor(id: string): Sprite | undefined {
  if (id === 'ezzy') return BUST;
  if (!OBJECT_IDS.includes(id as ObjectId)) return undefined;
  const hit = cache.get(id);
  if (hit) return hit;
  const base = LAYOUTS.wide;
  // Dish Watch's camera sits on a shelf well above its rack in the room; for a standalone sprite, tuck it in.
  const spots = id === 'dishwatch' ? { ...base.spots, dishwatch: { ...base.spots.dishwatch!, at: [32, 54] as const, box: [8, 54, 39, 26] as const } } : base.spots;
  // (The tuck keeps the rack where it is, at2 [8, 65], so the sprite's top is 11 above the rack: see spriteAnchor.)
  const L = { ...base, spots };
  const spot = L.spots[id as ObjectId]!;
  const [bx, by, bw, bh] = spot.box;
  const pad = PAD[id] ?? 0;
  const full = new Pix(L.w, L.h);
  const st = staticState('day', [id as ObjectId]);
  // Draw only this object over an empty room, then crop.
  drawScene(full, { ...L, furniture: () => {} }, st);
  const bg = new Pix(L.w, L.h);
  drawScene(bg, { ...L, furniture: () => {} }, staticState('day', []));
  const out = new Pix(bw, bh + pad);
  for (let y = 0; y < bh + pad; y++)
    for (let x = 0; x < bw; x++) {
      const sx = bx + x, sy = by + y - pad;
      const v = full.get(sx, sy);
      if (v !== bg.get(sx, sy)) out.d[y * bw + x] = v;
    }
  const s = { w: out.w, h: out.h, d: out.d };
  cache.set(id, s);
  return s;
}
