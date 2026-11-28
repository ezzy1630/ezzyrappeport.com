import { grid } from '../gfx.ts';

/*
 * Ezzy, from several recent photos: loose mid-brown curls, full on top and falling over the forehead
 * and ears (three tones, broken silhouette); a slim young face, clean-shaven; Garrett Leight Kinney
 * frames in matte brandy tortoise (full rim, softly rounded, keyhole bridge: two warm browns and an
 * amber fleck, never black); the off-white varsity quarter-zip with a green-and-white collar.
 * Proportions are a person's, not a mascot's. He sits facing right, toward the Mac, in three-quarter
 * view. Light comes from the window on the right.
 *
 * Keys: h/H/n hair, f/F skin, O/n/Y frames, p lens glint, k outline and pupils, p/P/G sweater.
 */

/** Three-quarter view, facing right. 16×19. Neck at the bottom (x 7–9). */
export const HEAD_SIDE = grid([
  '.......kk.kk',
  '....kkknHkhnkk',
  '...knnnhhnnhhnkk',
  '..kHHhhHHhHHhhHHk',
  '.kHhhnHhhnhhnHhkhk',
  '.khnnhhnnhnnhhnnnk',
  'khHHhHHhhHHHhhHHhk',
  'kHhhnhhnHhhhffhhnk',
  'khnnhnnhfhffffffk',
  'khhHHHfnnnnnfnnnfk',
  'knHhhFFOfkfOOOkOfk',
  'khhnnFfOffpOfOpOff',
  'khhHHFffOOOffOOfff',
  '.kHhhnFffffffffffk',
  '..knnhFfffffffFfk',
  '...kkkFffffFFffk',
  '.....kFFffffffk',
  '......kFFfffkk',
  '.......kFffk',
  '.......kFffk',
  '.......kFffk',
]);

/** Turned to the viewer, calm. 15×19. */
export const HEAD_FRONT = grid([
  '......kk.kk',
  '...kkkhnkhhkkk',
  '..khnnnhhnnhhnk',
  '.kkHHhhHHhHHhhkk',
  'knHhhnHhhnhhnHhhk',
  'khhnnhhnnhnnhhnnk',
  'khHHhHHhhHHHhhHHk',
  'kHhhnhhnHhhhnHhhk',
  'khnnffhfffffhhnnk',
  'khhnnnnnfnnnnnhHk',
  'knHOfkfOOOfkfOnhk',
  'khhOffpOfOffpOhnk',
  '.khFOOOfFfOOOfHk',
  '..kFffffFFffffk',
  '..kFffFfffFfffk',
  '...kFffFFFfffk',
  '...kFffffffffk',
  '....kFFfffffk',
  '.....kFffffk',
  '......kfffk',
  '......kfffk',
]);

/** Turned to the viewer with a warm, closed smile (when he waves). 15×19. */
export const HEAD_SMILE = grid([
  '......kk.kk',
  '...kkkhnkhhkkk',
  '..khnnnhhnnhhnk',
  '.kkHHhhHHhHHhhkk',
  'knHhhnHhhnhhnHhhk',
  'khhnnhhnnhnnhhnnk',
  'khHHhHHhhHHHhhHHk',
  'kHhhnhhnHhhhnHhhk',
  'khnnffhfffffhhnnk',
  'khhnnnnnfnnnnnhHk',
  'knHOfkfOOOfkfOnhk',
  'khhOffpOfOffpOhnk',
  '.khFOOOfFfOOOfHk',
  '..kFffffFFffffk',
  '..kFfFfffffFffk',
  '...kFfFFFFFffk',
  '...kFffffffffk',
  '....kFFfffffk',
  '.....kFffffk',
  '......kfffk',
  '......kfffk',
]);

/**
 * Seated body facing right, without the near arm. Shoulders at y 0; the seat (top of the thighs)
 * is row 13; shoe soles at the last row.
 */
export const BODY = grid([
  '...kkkkkkk',
  '..kGGGGGGGk',
  '.kPGpppppGpk',
  '.kPPGGGGGppk',
  '.kPPppppppppk',
  '.kPPppppppppk',
  '.kPPppppppppk',
  '.kPPppppppppk',
  '.kPPppppppppk',
  '.kPPppppppppk',
  '.kPPppppppppk',
  '.kPPPPPPPPPPk',
  '.kGGGGGGGGGGk',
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

/** Near arm down to the keyboard, two typing frames. Origin at the shoulder. */
export const ARM_TYPE = [
  grid([
    '.kkk',
    'kppPk',
    'kpppPk',
    'kpppPk',
    '.kpppPk',
    '.kpppPk',
    '..kpppPkkkkkkkk',
    '..kpppppppppGGkk',
    '...kPPPPPPPPGGffk',
    '....kkkkkkkkkkkk',
  ]),
  grid([
    '.kkk',
    'kppPk',
    'kpppPk',
    'kpppPk',
    '.kpppPk',
    '.kpppPk',
    '..kpppPkkkkkkkk',
    '..kpppppppppGGkkk',
    '...kPPPPPPPPGGfffk',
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
    '........kGGk',
    '........kppk',
    '.......kppPk',
    '.......kppPk',
    '......kppPk',
    '.....kppPk',
    '....kppPk',
    '...kppPk',
    '..kppPk',
    '.kppPk',
    'kppPk',
    'kpPk',
    '.kk',
  ]),
  grid([
    '.........kkkk',
    '........kffffk',
    '.......kffffk',
    '.......kfffk',
    '.......kGGk',
    '.......kppk',
    '.......kppPk',
    '.......kppPk',
    '......kppPk',
    '.....kppPk',
    '....kppPk',
    '...kppPk',
    '..kppPk',
    '.kppPk',
    'kppPk',
    'kpPk',
    '.kk',
  ]),
]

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

/** A small bust for the site footer and anywhere else a tiny Ezzy is needed. 19×24. */
export const BUST = grid([
  '.......kk.kk.......',
  '....kkkhnkhhkkk....',
  '...khnnnhhnnhhnk...',
  '..kkHHhhHHhHHhhkk..',
  '.knHhhnHhhnhhnHhhk.',
  '.khhnnhhnnhnnhhnnk.',
  '.khHHhHHhhHHHhhHHk.',
  '.kHhhnhhnHhhhnHhhk.',
  '.khnnffhfffffhhnnk.',
  '.khhnnnnnfnnnnnhHk.',
  '.knHOfkfOOOfkfOnhk.',
  '.khhOffpOfOffpOhnk.',
  '..khFOOOfFfOOOfHk..',
  '...kFffffFFffffk...',
  '...kFffFfffFfffk...',
  '....kFffFFFfffk....',
  '....kFffffffffk....',
  '.....kFFfffffk.....',
  '......kFffffk......',
  '.......kfffk.......',
  '....kkkGGpGGkkk...',
  '...kPpGGpppGGppk..',
  '..kPpppGGGGGpppPk.',
  '.kPPpppppppppppPPk',
  '.kPPpppppppppppPPk',
  '.kkkkkkkkkkkkkkkkk',
]);
