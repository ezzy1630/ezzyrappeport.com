import { grid, Pix, type Sprite } from '../gfx.ts';
import { LOOKS, DEFAULT_LOOK, type Head, type Look } from './ezzy-heads.ts';

/*
 * Ezzy, stylized rather than traced: a good-looking indie-game protagonist at his desk. Dark brown hair
 * with volume on top, thin tortoise frames, a clean jaw, a charcoal quarter-zip with the collar up and
 * the sleeves pushed up, mid-blue jeans and white sneakers. Broad shoulders with a slight taper and an
 * upright back. He sits facing right, toward the Mac, in three-quarter view. Light comes from the window
 * on the right.
 *
 * Keys: k outline, K/c quarter-zip and its lit edge, m zipper, f/F skin, D/B jeans, p/P/m sneakers.
 */

export { LOOKS, DEFAULT_LOOK, type Head, type Look };

/** Heads are anchored by the bottom of the neck, which sits this many rows below the top of the collar. */
export const NECK_DROP = 1;

/**
 * Seated body facing right, without the near arm. The collar's top is at y 0; the seat (top of the
 * thighs) is row 13; shoe soles at the last row.
 */
export const BODY = grid([
  '..kkkk',
  '.kKKck...kk',
  '.kKcKKkkkcmk',
  'kKcKKKKKKKcmk',
  'kKKKKKKKKKKcmk',
  'kKKKKKKKKKKcck',
  'kKKKKKKKKKKcck',
  '.kKKKKKKKKKcck',
  '.kKKKKKKKKKcck',
  '.kKKKKKKKKKKck',
  '.kKKKKKKKKKKck',
  '.kKKKKKKKKKKck',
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
]);

/** Near arm down to the keyboard, two typing frames. Origin at the shoulder. The lit edge faces the window. */
export const ARM_TYPE = [
  grid([
    '.kkk',
    'kKKck',
    'kKKKck',
    'kKKKck',
    '.kKKKck',
    '.kKKKck',
    '..kKKKckkkkkkkk',
    '..kKKKcKfffffffkk',
    '...kKKKkFFFFFFffk',
    '....kkkkkkkkkkkk',
  ]),
  grid([
    '.kkk',
    'kKKck',
    'kKKKck',
    'kKKKck',
    '.kKKKck',
    '.kKKKck',
    '..kKKKckkkkkkkk',
    '..kKKKcKffffffffkk',
    '...kKKKkFFFFFFFfffk',
    '....kkkkkkkkkkkkkk',
  ]),
];

/** Near arm raised in an easy wave, sleeve pushed up: the hand rocks between two angles. Origin: bottom-left at the shoulder. */
export const ARM_WAVE = [
  grid([
    '.......kkk',
    '......kfffk',
    '......kfffk',
    '......kfffk',
    '.......kfFk',
    '.......kfFk',
    '.......kfFk',
    '......kKKck',
    '......kKKck',
    '.....kKKck',
    '....kKKck',
    '...kKKck',
    '..kKKck',
    '.kKKck',
    'kKKck',
    'kKck',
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
    '......kKKck',
    '......kKKck',
    '.....kKKck',
    '....kKKck',
    '...kKKck',
    '..kKKck',
    '.kKKck',
    'kKKck',
    'kKck',
    '.kk',
  ]),
];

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

/** Front view shoulders in the quarter-zip, for the bust: the collar stands up around the neck. 19 wide; the neck is x 7–11. */
const SHOULDERS = grid([
  '.....kk.....kk',
  '....kKck...kcKk',
  '..kkKKKKkkmkKKKKkk',
  '.kKKKKKKKKmKKKKKcck',
  'kKKKKKKKKKKKKKKKKck',
  'kKKKKKKKKKKKKKKKKck',
  'kkkkkkkkkkkkkkkkkkk',
]);

function stack(head: Sprite): Sprite {
  // The front head is 13 wide with its neck at x 4–8; the collar starts at its neck-shadow row.
  const top = head.h - 2;
  const p = new Pix(SHOULDERS.w, top + SHOULDERS.h);
  p.blit(head, 3, 0);
  p.blit(SHOULDERS, 0, top);
  return { w: p.w, h: p.h, d: p.d };
}

/** A small bust for the site footer and anywhere else a tiny Ezzy is needed. */
export const BUST = stack(LOOKS[DEFAULT_LOOK].front);
