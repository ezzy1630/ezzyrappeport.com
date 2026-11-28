import { Pix, type Sprite } from '../gfx.ts';
import { drawScene, LAYOUTS, staticState, type ObjectId } from '../scene.ts';
import { BUST } from './ezzy.ts';

/** Every id the room can draw. Room-tier project files must use one of these as `sprite`. */
export const OBJECT_IDS: readonly ObjectId[] = [
  'downright', 'caveira', 'monkeyclaw', 'kutta', 'etch', 'dishwatch', 'argyph', 'flowe', 'coops', 'mathpilot',
];

const cache = new Map<string, Sprite>();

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
  const L = { ...base, spots };
  const spot = L.spots[id as ObjectId]!;
  const [bx, by, bw, bh] = spot.box;
  const pad = id === 'monkeyclaw' ? 3 : 0;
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
