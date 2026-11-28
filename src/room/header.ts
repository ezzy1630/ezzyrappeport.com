/**
 * The sprite at the top of every project page, and where it sits. The room's zoom lands on exactly
 * this rect, so the object in the room becomes the page's header with no jump.
 *
 * Keep in step with src/pages/work/[slug].astro (.topbar, .project, .head) and the .page grid in
 * src/styles/base.css.
 */

/** Same breakpoint as the project page's own wide styles (48rem). */
export const HEADER_WIDE_REM = 48;

/** The box a header sprite is fitted into, at a whole-number pixel scale. */
const FIT = { narrow: { w: 280, h: 120 }, wide: { w: 480, h: 160 } } as const;

export function headerScale(w: number, h: number, wide: boolean): number {
  const f = FIT[wide ? 'wide' : 'narrow'];
  return Math.max(2, Math.floor(Math.min(f.w / w, f.h / h)));
}

/** The header sprite's rect on a project page at scroll 0, in CSS px, for a viewport `vw` wide. */
export function headerRect(vw: number, rem: number, w: number, h: number) {
  const wide = vw >= HEADER_WIDE_REM * rem;
  const gutter = (wide ? 2 : 1.25) * rem;
  const col = Math.min(40 * rem, vw - gutter * 2);
  const s = headerScale(w, h, wide);
  // .topbar padding (0.75rem) + the 44px home link + .project padding-top (2rem, or 3rem when wide).
  const y = 0.75 * rem + 44 + (wide ? 3 : 2) * rem;
  return { x: Math.round((vw - col) / 2), y: Math.round(y), s, w: w * s, h: h * s };
}
