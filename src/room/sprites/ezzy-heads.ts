// Ezzy's head in three looks that differ only in the hair. /room-lab?ezzy=a|b|c switches between them.
// Stylized, not a portrait: dark brown hair with volume on top and tidy tapered sides, thin tortoise
// frames (the top rim is the brow line), a clean jaw shaded by tone rather than outlined, and a short neck
// that the raised quarter-zip collar mostly hides. Light comes from the window on the right.
// Keys: k outline and eyes; j/J/u hair shadow, base, highlight; f/F/s skin light, shade, deep;
// n top rim, O sides and bridge, o far lens edge.
import { grid, type Sprite } from '../gfx.ts';

export interface Head {
  /** Three-quarter view facing right (typing). 14 wide; the neck is x 6–9. */
  side: Sprite;
  /** Turned to the viewer, calm. 13 wide; the neck is x 4–8. */
  front: Sprite;
  /** Turned to the viewer, smiling (waving). */
  smile: Sprite;
}

/** Front face from the brow rim down: eyes, lower rim, cheeks, mouth, jaw, chin, neck shadow, neck. */
const FRONT_FACE = [
  '.jFnnnfnnnFj.',
  '..FOkfOfkOF..',
  '..FOfffffOF..',
  '..FfffffffF..',
  '..sFffFFffF..',
  '...sFffffF...',
  '....sFffF....',
  '....sssss....',
  '....FFFFF....',
];
/** The smile widens the mouth and darkens it, so it reads at true size. */
const SMILE = { 4: '..sFfsssffF..' } as const;

/** Side face from the brow rim down. The profile is at x 12; the near lens, bridge and far lens sit on it. */
const SIDE_FACE = [
  '.kjJJjFfnnnfnn',
  '.kjJjsFfOkfOko',
  '..kjjsFfOfffo.',
  '...kjsFffffffF',
  '....ksFfffFFf.',
  '....ksFffffff.',
  '.....sssFfffF.',
  '......ssss....',
  '......FFFF....',
];

function head(front: string[], side: string[]): Head {
  const smile = FRONT_FACE.map((r, i) => SMILE[i as keyof typeof SMILE] ?? r);
  return { front: grid([...front, ...FRONT_FACE]), smile: grid([...front, ...smile]), side: grid([...side, ...SIDE_FACE]) };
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

export const LOOKS = { a: A, b: B, c: C } as const;
export type Look = keyof typeof LOOKS;

export const DEFAULT_LOOK: Look = 'a';
