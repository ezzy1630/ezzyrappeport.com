import { grid, Pix, type Sprite } from '../gfx.ts';
import { LOOKS, DEFAULT_LOOK, type Head, type Look } from './ezzy-heads.ts';

/*
 * Ezzy, stylized rather than traced: a long, slim face with a defined jaw, a dark wavy mop swept across
 * the forehead, a calm half-smile, big square Garrett Leight Kinney frames in matte brandy tortoise (a
 * darker top rim, lighter sides and lower rim, keyhole bridge), a slim charcoal quarter-zip with a light
 * collar edge and a zipper pull, and mid-blue jeans.
 * He sits facing right, toward the Mac, in three-quarter view. Light comes from the window on the right.
 *
 * Keys: n/h hair, f/F skin, O/o frames, k outline and eyes, K/c/m quarter-zip, D/B jeans.
 */

export { LOOKS, DEFAULT_LOOK, type Head, type Look };

/** Heads are anchored by the bottom of the neck, which sits this many rows below the top of his shoulders (behind the collar). */
export const NECK_DROP = 1;

/**
 * Seated body facing right, without the near arm. The collar's top is at y 0; the seat (top of the
 * thighs) is row 13; shoe soles at the last row.
 */
export const BODY = grid([
  '...kkkkkkk',
  '..kKmmmmmmk',
  '.kKKKKKmKck',
  '.kKKKKKmcck',
  '.kKKKKKKcck',
  '.kKKKKKKcck',
  '.kKKKKKKcck',
  '.kKKKKKKcck',
  '.kKKKKKKcck',
  '.kKKKKKKcck',
  '.kKKKKKKKck',
  '.kKKKKKKKKk',
  '.kkkkkkkkkkkkk',
  '.kDDDDDDDDDDkkkkkkk',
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
  '............kKKKKKKKk',
  '............kKKKKKKKKk',
  '............kpppppppppk',
  '.............kkkkkkkkk',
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
    '..kKKKccccccccKkk',
    '...kKKKKKKKKKKffk',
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
    '..kKKKccccccccKkkk',
    '...kKKKKKKKKKKfffk',
    '....kkkkkkkkkkkkk',
  ]),
];

/** Near arm raised in an easy wave: the hand rocks between two angles. Origin: bottom-left at the shoulder. */
export const ARM_WAVE = [
  grid([
    '........kkkk',
    '.......kffffk',
    '.......kffffk',
    '........kfffk',
    '........kKKk',
    '........kKKk',
    '.......kKKck',
    '.......kKKck',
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
    '.........kkkk',
    '........kffffk',
    '.......kffffk',
    '.......kfffk',
    '.......kKKk',
    '.......kKKk',
    '.......kKKck',
    '.......kKKck',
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

/** Front view shoulders in the quarter-zip, for the bust. 19 wide; the neck is centered on x 9. */
const SHOULDERS = grid([
  '......kmmmmmk',
  '...kkkKKKmKKKkkk',
  '..kKKKKKKmKKKKcck',
  '.kKKKKKKKKKKKKKcck',
  '.kKKKKKKKKKKKKKcck',
  '.kkkkkkkkkkkkkkkkk',
]);

function stack(head: Sprite): Sprite {
  // The front head is 17 wide with its neck centered on x 8.
  const w = 19, top = head.h - 1 - NECK_DROP;
  const p = new Pix(w, top + SHOULDERS.h);
  p.blit(head, 1, 0);
  p.blit(SHOULDERS, 0, top);
  return { w, h: p.h, d: p.d };
}

/** A small bust for the site footer and anywhere else a tiny Ezzy is needed. */
export const BUST = stack(LOOKS[DEFAULT_LOOK].front);
