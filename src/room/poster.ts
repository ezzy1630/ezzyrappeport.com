// Build-time only: the static room as a PNG data URI, for the no-JS fallback and first paint.
import { Pix } from './gfx.ts';
import { KEYS, paletteRGB, pngLevel, type Phase } from './palette.ts';
import { encodeIndexedPNG } from './png.ts';
import { drawScene, lightMask, LAYOUTS, staticState, type ObjectId } from './scene.ts';
import { OBJECT_IDS } from './sprites/index.ts';

/** The objects on the desk as of this build: projects with a room sprite whose start date has passed. */
export function presentSprites(projects: { sprite: string; since: string }[]): ObjectId[] {
  const today = new Date().toISOString().slice(0, 10);
  return projects
    .filter((p) => OBJECT_IDS.includes(p.sprite as ObjectId) && p.since.slice(0, 10) <= today)
    .map((p) => p.sprite as ObjectId);
}

export function posterDataURI(
  layout: keyof typeof LAYOUTS,
  ids: ObjectId[],
  { phase = 'day', away = false, margin = 0 }: { phase?: Phase; away?: boolean; /** Columns of room past each side of the layout. */ margin?: number } = {},
): string {
  const L = LAYOUTS[layout];
  const W = L.w + margin * 2;
  const p = new Pix(W, L.h);
  const st = staticState(phase, ids);
  st.away = away;
  drawScene(p, L, st);
  const m = lightMask(L, W, phase, st);
  const n = KEYS.length;
  const pal: [number, number, number][] = [];
  for (let lv = 0; lv < 5; lv++) pal.push(...paletteRGB(phase, lv));
  const px = new Uint8Array(p.d.length);
  for (let i = 0; i < px.length; i++) px[i] = pngLevel(m[i]) * n + p.d[i];
  const png = encodeIndexedPNG(W, L.h, px, pal);
  let bin = '';
  for (const b of png) bin += String.fromCharCode(b);
  return 'data:image/png;base64,' + btoa(bin);
}
