// Ezzy's head in four looks that differ only in the hair. /room-lab?ezzy=a|b|c|d switches between them (d, curls, is the default).
// Stylized, not a portrait: dark brown hair with volume on top and tidy tapered sides, thin round
// brandy-tortoise glasses in one frame color, 1×2 eyes, a small ear under each sideburn, a jaw wrapped in
// a warm brown outline, a little blush and a rose mouth with one corner up, and a short neck that the
// raised collar mostly hides. Light comes from the window on the right.
// Keys: k outline and eyes (J under each eye); j/J/u hair shadow, base, highlight; f/F/s skin light,
// shade, deep; e glasses, l lens glint; w jaw outline; z blush; a mouth.
import { grid, type Sprite } from '../gfx.ts';

export interface Head {
  /** Three-quarter view facing right (typing). 14 wide; the neck is x 6–9. */
  side: Sprite;
  /** Turned to the viewer, calm. 13 wide; the neck is x 4–8. */
  front: Sprite;
  /** Turned to the viewer, smiling (waving). */
  smile: Sprite;
  /** The same three with the eyes shut, for the idle blink. */
  blink: { side: Sprite; front: Sprite; smile: Sprite };
  /** Eyes moved a pixel inside the lenses: toward something he's looking at. */
  look: { left: Sprite; right: Sprite; sideOn: Sprite };
  /** Side view mid-yawn (late at night): eyes shut, mouth open. */
  yawn: Sprite;
}

/**
 * Front face from the brow rim down: thin frames open at the bottom (top rim, outer sides, bridge), each eye
 * centred in its lens with a soft lens tint up top and ears under the sideburns, cheeks with blush, the mouth, the jaw outline, the neck.
 */
const FRONT_FACE = [
  '.jFeeefeeeFj.',
  '.Felkfefklef.',
  '.wefJfffJfew.',
  '.wFfffffffFw.',
  '.wzffffaffzw.',
  '..wFfaaffFw..',
  '...wFfffFw...',
  '....wwwww....',
  '....FFFFF....',
];
/** The smile turns both corners up and is a pixel wider, so it reads at true size. */
const SMILE = { 4: '.wzfafffafzw.', 5: '..wFfaaafFw..' } as const;
/** Shut: each eye becomes a short line along the bottom of the lens. */
const FRONT_SHUT = { 1: '.Felffefflef.', 2: '.wefJJfJJfew.' } as const;

/** Side face from the brow rim down: the glasses' arm runs back to the ear; the far lens is one pixel at the profile. */
const SIDE_FACE = [
  '.kjJJjFffeefe.',
  '.kjJjseeekleke',
  '..kjjfFfeJffJ.',
  '...kjsFzfffffF',
  '....kwFffafff.',
  '....kwFfffaaf.',
  '.....wwFffffFw',
  '......sswwwww.',
  '......FFFF....',
];
const SIDE_SHUT = { 1: '.kjJjseeeflefe', 2: '..kjjfFfeJJfJ.' } as const;
/** Eyes a pixel left or right in the front lenses, and a pixel further forward in the side view. */
const FRONT_LEFT = { 1: '.Feklfeklfef.', 2: '.weJfffJffew.' } as const;
const FRONT_RIGHT = { 1: '.Felfkeflkef.', 2: '.weffJfffJew.' } as const;
const SIDE_ON = { 1: '.kjJjseeelkeke', 2: '..kjjfFfefJfJ.' } as const;
/** A yawn: eyes shut and the mouth open. */
const SIDE_YAWN = { ...SIDE_SHUT, 4: '....kwFffaaff.', 5: '....kwFfffkkf.' } as const;

type Rows = Readonly<Record<number, string>>;
const swap = (rows: string[], over: Rows) => rows.map((r, i) => over[i] ?? r);

function head(front: string[], side: string[]): Head {
  const smile = swap(FRONT_FACE, SMILE);
  const f = (face: string[]) => grid([...front, ...face]);
  const sd = (face: string[]) => grid([...side, ...face]);
  return {
    front: f(FRONT_FACE),
    smile: f(smile),
    side: sd(SIDE_FACE),
    blink: { front: f(swap(FRONT_FACE, FRONT_SHUT)), smile: f(swap(smile, FRONT_SHUT)), side: sd(swap(SIDE_FACE, SIDE_SHUT)) },
    look: { left: f(swap(FRONT_FACE, FRONT_LEFT)), right: f(swap(FRONT_FACE, FRONT_RIGHT)), sideOn: sd(swap(SIDE_FACE, SIDE_ON)) },
    yawn: sd(swap(SIDE_FACE, SIDE_YAWN)),
  };
}

/** A, swept quiff: textured volume combed up and to the right, one loose curl on the forehead. */
const A = head(
  [
    '......kkkk...',
    '....kkuJJJk..',
    '..kkJuJJJuJk.',
    '.kJJuJJJuJJJk',
    '.kJJJJJuJJJjk',
    '.jjffJjfffFj.',
  ],
  [
    '........kkkk..',
    '......kkJuJJk.',
    '....kkJJuJJuJk',
    '..kkJJJuJJuJJk',
    '.kJJJJuJJuJJjk',
    '.kjJJJJJjffjf.',
  ],
);

/** B, wavy fringe: loose waves falling forward in three tips across the forehead. */
const B = head(
  [
    '....kkkkk....',
    '..kkJJuJJkk..',
    '.kJuJJJuJJuk.',
    'kJJJuJJJuJJk.',
    '.kJJjJJJjJJjk',
    '.jJjfJjffJjj.',
  ],
  [
    '.......kkkkk..',
    '.....kkJuJJuk.',
    '...kkJJuJJuJJk',
    '..kJJJuJJuJJJk',
    '.kJJJuJJJJJJuk',
    '.kjJJJJJjJfjJj',
  ],
);

/** D, curls: brown curls with volume, each curl lit on its upper left and shaded below, a few tips on the forehead. */
const D = head(
  [
    '...kkk.kkk...',
    '..kuJJkuJJk..',
    '.kuJjJuJjJJk.',
    'kJjJuJjJuJjJk',
    '.kuJjJuJjJujk',
    '.jJjfuJffjJj.',
  ],
  [
    '......kkk.kk..',
    '....kkuJkkuJk.',
    '...kuJjJuJjuJk',
    '..kJjuJjJuJjJk',
    '.kuJjJuJjJuJuk',
    '.kjJjuJJjJfjJj',
  ],
);

/** C, pompadour: taller volume swept up and back, a clean forehead with one curl. */
const C = head(
  [
    '.....kkk.....',
    '...kkJuJkk...',
    '..kJJuJJuJk..',
    '.kJJuJJJuJJk.',
    '.kJJJJJJJJJjk',
    '.kjJJjJJJjjk.',
    '.jffffJjfffj.',
  ],
  [
    '.........kkk..',
    '.......kkJuJk.',
    '.....kkJJuJJk.',
    '...kkJJJuJJJJk',
    '..kJJJuJJJJuJk',
    '.kJJJJJJJJJJjk',
    '.kjJJJJjjffjf.',
  ],
);

export const LOOKS = { a: A, b: B, c: C, d: D } as const;
export type Look = keyof typeof LOOKS;

export const DEFAULT_LOOK: Look = 'd';
