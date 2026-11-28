// Build-time only: the static day room as a PNG data URI, for the no-JS fallback and first paint.
import { Pix } from './gfx.ts';
import { KEYS, paletteRGB } from './palette.ts';
import { encodeIndexedPNG } from './png.ts';
import { drawScene, lightMask, LAYOUTS, staticState, type ObjectId } from './scene.ts';

export function posterDataURI(layout: keyof typeof LAYOUTS, ids: ObjectId[]): string {
  const L = LAYOUTS[layout];
  const p = new Pix(L.w, L.h);
  const st = staticState('day', ids);
  drawScene(p, L, st);
  const m = lightMask(L, L.w, 'day', st);
  const n = KEYS.length;
  const pal: [number, number, number][] = [];
  for (let lv = 0; lv < 5; lv++) pal.push(...paletteRGB('day', lv));
  const px = new Uint8Array(p.d.length);
  for (let i = 0; i < px.length; i++) px[i] = m[i] * n + p.d[i];
  const png = encodeIndexedPNG(L.w, L.h, px, pal);
  let bin = '';
  for (const b of png) bin += String.fromCharCode(b);
  return 'data:image/png;base64,' + btoa(bin);
}
