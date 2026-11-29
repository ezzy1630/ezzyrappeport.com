import { grid, recolor, Pix, type Sprite } from '../gfx.ts';
import { LOOKS, DEFAULT_LOOK, type Head, type Look } from './ezzy-heads.ts';

/*
 * Ezzy, stylized rather than traced: a good-looking indie-game protagonist at his desk. Dark brown hair,
 * thin tortoise frames and a clean jaw (see ezzy-heads.ts); a hoodie or a polo in one of three colors
 * that stand out from the cream wall and the charcoal chair; mid-blue jeans and white sneakers. A flat
 * stomach, the chest the widest point, an upright back. He sits facing right, toward the Mac, in
 * three-quarter view. Light comes from the window on the right.
 *
 * Tops are drawn in generic keys and recolored per color: 1/2/3 shade, base and light, 0 trim
 * (drawstrings, buttons). Other keys: k outline, f/F skin, D/B jeans, p/P/m sneakers.
 */

export { LOOKS, DEFAULT_LOOK, type Head, type Look };

/** Heads are anchored by the bottom of the neck, which sits this many rows below the top of the collar. */
export const NECK_DROP = 1;

/** Jeans and sneakers, shared by every outfit: the waistband line, thighs on the seat, shins, shoes. */
const LEGS = [
  '.kkkkkkkkkkkkkk',
  '.kDDDDDDDDDDDDkkkkk',
  '.kDDDDDDDDDDDDDDDDBk',
  '.kDDDDDDDDDDDDDDDBBk',
  '..kkkkkkkkkkkkDDDBBk',
  '.............kDDDBBk',
  '.............kDDDBBk',
  '.............kDDDBBk',
  '.............kDDDBBk',
  '.............kDDDBBk',
  '.............kDDDBBk',
  '.............kDDDBBk',
  '.............kDDDBBk',
  '.............kkkkkkkk',
  '............kppppppppk',
  '............kPpppppppPk',
  '............kmmmmmmmmmmk',
  '.............kkkkkkkkkk',
];

/** The mug in the sip: white with a red band, the handle toward him under his fingers. */
const SIP_MUG_ROWS = ['.........kkkk.', '........kpppPk', '.......kfprrPk', '.......kfpppPk', '........kkkkk.'];

export interface Outfit {
  /** Seated body facing right, without the near arm. Row `top` is the top of the collar (the scene's y). */
  body: Sprite;
  top: number;
  /** Near arm to the keyboard, two typing frames, and where its top-left sits relative to (x, y). */
  type: readonly [Sprite, Sprite];
  typeAt: readonly [number, number];
  /** Near arm raised in a wave, two frames, and where its top-left sits relative to (x, y). */
  wave: readonly [Sprite, Sprite];
  waveAt: readonly [number, number];
  /** Near arm bent up, holding a mug to his mouth (a sip), and where its top-left sits relative to (x, y). */
  sip: Sprite;
  sipAt: readonly [number, number];
  /** Front-view shoulders for the bust. 19 wide; the neck is x 7–11 and starts at row 0. */
  shoulders: Sprite;
}

/**
 * Hoodie: a slim rolled hood rim lying flat around the neck, two thin drawstrings, a kangaroo-pocket line,
 * ribbed cuffs and hem. The near arm is lit on the window side and shaded underneath, and the torso behind
 * it falls into shade, so the arm separates from the body by value.
 */
const HOODIE: Outfit = {
  top: 0,
  body: grid([
    '..kkkk',
    '.k3333k..kkk',
    'k111111kk332k',
    'k11222222020k',
    'k11222222020k',
    'k11222222223k',
    '.k1222222223k',
    '.k1222222223k',
    '.k1222111123k',
    '.k1222222223k',
    '.k1111111111k',
    '.k1111111111k',
    ...LEGS,
  ]),
  typeAt: [3, 2],
  type: [
    grid([
      '.kkkk',
      'k2333k',
      'k1223k',
      'k1223k',
      '.k1223k',
      '.k1223k',
      '..k1223kkkkkkkk',
      '..k12233333331ffk',
      '...k1111111111Ffk',
      '....kkkkkkkkkkkkk',
    ]),
    grid([
      '.kkkk',
      'k2333k',
      'k1223k',
      'k1223k',
      '.k1223k',
      '.k1223k',
      '..k1223kkkkkkkkk',
      '..k122333333331fffk',
      '...k11111111111FFfk',
      '....kkkkkkkkkkkkkkk',
    ]),
  ],
  sipAt: [2, -6],
  sip: grid([
    '',
    ...SIP_MUG_ROWS,
    '.......kfk',
    '......k23k',
    '.kkkk.k23k',
    'k2333kk23k',
    'k1223k123k',
    'k1223k123k',
    '.k1223123k',
    '.k122312k',
    '..k12212k',
    '...k111k',
    '....kkk',
  ]),
  waveAt: [9, -14],
  wave: [
    grid([
      '.......kkk',
      '......kfffk',
      '......kfffk',
      '......kfffk',
      '.......kfFk',
      '......k111k',
      '......k123k',
      '......k123k',
      '......k123k',
      '.....k123k',
      '....k123k',
      '...k123k',
      '..k123k',
      '.k123k',
      'k1233k',
      'k133k',
      '.kkk',
    ]),
    grid([
      '........kkk',
      '.......kfffk',
      '......kfffk',
      '......kfffk',
      '......kfFk',
      '......k111k',
      '......k123k',
      '......k123k',
      '......k123k',
      '.....k123k',
      '....k123k',
      '...k123k',
      '..k123k',
      '.k123k',
      'k1233k',
      'k133k',
      '.kkk',
    ]),
  ],
  shoulders: grid([
    '.....kk.....kk',
    '...kk33k...k33kk',
    '.kk1233kkkkk3322kk',
    'k1122222020222223k',
    'k1122222020222223k',
    'k1122222222222223k',
    'kkkkkkkkkkkkkkkkkkk',
  ]),
};

/** Polo: a folded collar with points, a short placket with two buttons, short sleeves, a slim fit. */
const POLO: Outfit = {
  top: 0,
  body: grid([
    '..kkkk',
    '.k233k...kk',
    '.k1222kkk33k',
    'k1122222k333k',
    'k112222221023k',
    'k112222221223k',
    'k112222221023k',
    '.k1222222223k',
    '.k1222222223k',
    '.k122222223k',
    '.k122222223k',
    '.k122222223k',
    ...LEGS,
  ]),
  typeAt: [3, 2],
  type: [
    grid([
      '.kkk',
      'k223k',
      'k2223k',
      'k1111k',
      '.kfffk',
      '.kFffk',
      '..kFffkkkkkkkkkkk',
      '..kFffffffffffffffk',
      '...kFFFFFFFFFFFFFfk',
      '....kkkkkkkkkkkkkk',
    ]),
    grid([
      '.kkk',
      'k223k',
      'k2223k',
      'k1111k',
      '.kfffk',
      '.kFffk',
      '..kFffkkkkkkkkkkkk',
      '..kFfffffffffffffffk',
      '...kFFFFFFFFFFFFFffk',
      '....kkkkkkkkkkkkkkk',
    ]),
  ],
  sipAt: [2, -6],
  sip: grid([
    '',
    ...SIP_MUG_ROWS,
    '.......kfk',
    '......kfFk',
    '.kkk..kfFk',
    'k223k.kfFk',
    'k2223kkfFk',
    'k1111kffk',
    '.kfffkfFk',
    '.kFffffk',
    '..kFFFk',
    '...kkk',
  ]),
  waveAt: [9, -14],
  wave: [
    grid([
      '.......kkk',
      '......kfffk',
      '......kfffk',
      '......kfffk',
      '.......kfFk',
      '.......kfFk',
      '.......kfFk',
      '......kffFk',
      '......kfFk',
      '.....kffFk',
      '....kffFk',
      '...k111k',
      '..k223k',
      '.k223k',
      'k223k',
      'k23k',
      '.kk',
    ]),
    grid([
      '........kkk',
      '.......kfffk',
      '......kfffk',
      '......kfffk',
      '......kfFk',
      '......kfFk',
      '......kfFk',
      '......kffFk',
      '......kfFk',
      '.....kffFk',
      '....kffFk',
      '...k111k',
      '..k223k',
      '.k223k',
      'k223k',
      'k23k',
      '.kk',
    ]),
  ],
  shoulders: grid([
    '......kk.....kk',
    '.....k33k...k33k',
    '...kk2333kkk3332kk',
    '.k122222k303k22223k',
    'k1122222k202k222233k'.slice(0, 18) + 'k',
    'k1122222222222222 3k'.replace(' ', '').slice(0, 18) + 'k',
    'kkkkkkkkkkkkkkkkkkk',
  ]),
};

export const OUTFITS = { hoodie: HOODIE, polo: POLO } as const;
export type OutfitName = keyof typeof OUTFITS;

/** Each color maps the generic tones (1/2/3) and the trim (0) to palette keys. */
export const COLORS = {
  forest: { '1': '1', '2': '2', '3': '3', '0': '0' },
  cobalt: { '1': '4', '2': '5', '3': '6', '0': '0' },
  cream: { '1': '7', '2': '8', '3': '9', '0': 'O' },
} as const;
export type ColorName = keyof typeof COLORS;

export const DEFAULT_OUTFIT: OutfitName = 'hoodie';
export const DEFAULT_COLOR: ColorName = 'forest';

const dressedCache = new Map<string, Outfit>();
/** An outfit in a color, recolored once and cached. */
export function dressed(outfit: OutfitName, color: ColorName): Outfit {
  const key = outfit + '/' + color;
  const hit = dressedCache.get(key);
  if (hit) return hit;
  const o = OUTFITS[outfit];
  const map: Record<string, string> = { ...COLORS[color] };
  const r = (s: Sprite) => recolor(s, map);
  const out: Outfit = {
    ...o,
    body: r(o.body),
    type: [r(o.type[0]), r(o.type[1])],
    wave: [r(o.wave[0]), r(o.wave[1])],
    sip: r(o.sip),
    shoulders: r(o.shoulders),
  };
  dressedCache.set(key, out);
  return out;
}

/** Office chair, seen from the side; the back is behind him (left). */
export const CHAIR = grid([
  '.kkk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmk',
  'kKmkkkkkkkkkkkkkk',
  'kKKKKKKKKKKKKKKKk',
  '.kkkkkkkkkkkkkkk',
  '.......kmk',
  '.......kmk',
  '.......kmk',
  '.......kmk',
  '.......kmk',
  '....kkkkmkkkk',
  '..kkKKKKKKKKKkk',
  '.kKkk.......kkKk',
  '.kk...........kk',
  'kKk...........kKk',
  '.k.............k',
]);

function stack(head: Sprite, shoulders: Sprite): Sprite {
  // The front head is 13 wide with its neck at x 4–8; the shoulders start at its neck-shadow row.
  const top = head.h - 2;
  const p = new Pix(shoulders.w, top + shoulders.h);
  p.blit(head, 3, 0);
  p.blit(shoulders, 0, top);
  return { w: p.w, h: p.h, d: p.d };
}

/** A small bust for the site footer and anywhere else a tiny Ezzy is needed. */
export const BUST = stack(LOOKS[DEFAULT_LOOK].front, dressed(DEFAULT_OUTFIT, DEFAULT_COLOR).shoulders);
/** The bust mid-blink: the footer swaps its eye pixels in for a moment every few seconds. */
export const BUST_BLINK = stack(LOOKS[DEFAULT_LOOK].blink.front, dressed(DEFAULT_OUTFIT, DEFAULT_COLOR).shoulders);
