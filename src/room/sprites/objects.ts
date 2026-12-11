import { grid, type Sprite } from '../gfx.ts';

/*
 * The project objects. Light from the right: highlights sit on right edges, shade on the left.
 * Each object's animated parts (steam, streamlines, glints, pages, LEDs) are drawn by the scene on top.
 */

/** Downright: an open notebook lying on the desk, a Markdown # heading on the left page. 24×11. */
export const NOTEBOOK = grid([
  '..kkkkkkkkkk.kkkkkkkkkk',
  '.kppppppppppkppppppppppk',
  '.kpkPkPpppppkpPPPPPPppPk',
  '.kpkkkkPPPPpkppppppppppk',
  '.kpkPkPpppppkpPPPPPPPppk',
  '.kpkkkkPPPpPkppppppppppk',
  '.kppppppppppkpBBBBpPPppk',
  '.kpPPPPPPPppkppppppppppk',
  'kDppppppppppkppppppppppDk',
  'kDDDDDDDDDDDkDDDDDDDDDDDk',
  '.kkkkkkkkkkkkkkkkkkkkkkk',
]);

/** A page mid-flip, two frames (rising, falling). Same frame as NOTEBOOK. */
export const NOTEBOOK_FLIP = [
  grid([
    '.............kkkkk',
    '............kppppPk',
    '............kpPPPPk',
    '............kppppPk',
    '............kpPPPpk',
    '............kpppPk',
    '............kppppk',
    '............kpPPk',
    '............kkkk',
  ]),
  grid([
    '.......kkkkkk',
    '......kPppppk',
    '......kPPPPpk',
    '......kPppppk',
    '.......kPPPpk',
    '.......kPpppk',
    '........kpppk',
    '........kPpk',
    '.........kkk',
  ]),
];

/** Caveira: a charcoal mug with the Caveira app icon as a sticker (black socket on an off-white squircle). 13×14. */
export const MUG = grid([
  '..kkkkkkkkkk',
  '.kKKKKKKKKKKk',
  '.kkkkkkkkkkkk',
  '.kKKKKKKKKKmk',
  '.kKkkkkkkKKmkkk',
  '.kKkppppkKKmk.mk',
  '.kKkpkkkpkKmk.mk',
  '.kKkpkkkpkKmk.mk',
  '.kKkppkkpkKmkkmk',
  '.kKkkppppkKmkkk',
  '.kKKkkkkKKKmk',
  '.kKKKKKKKKKmk',
  '..kkkkkkkkkk',
]);

/** MonkeyClaw: a gold cup with handles on a dark plinth with a "1st" plate. 18×24. */
export const TROPHY = grid([
  '...kkkkkkkkkkkk',
  '..kYyyyyyyyyyLyk',
  'kkkYyyyyyyyyyLykkk',
  'kYkYyyyyyyyyyyykYk',
  'kYkYyyyyyyyyyyykYk',
  'kYkYYyyyyyyyyyYkYk',
  '.kYkYyyyyyyyyyykYk',
  '..kkYYyyyyyyyYYkk',
  '....kYYyyyyyYYk',
  '.....kkYyyyYkk',
  '.......kYyYk',
  '.......kYyYk',
  '......kYyyyYk',
  '.....kYYyyyyYk',
  '....kkkkkkkkkkk',
  '...knnnnnnnnnnOk',
  '...knnkkkkkknnOk',
  '...knnkYyyykknOk',
  '...knnkkkkkknnOk',
  '...knnnnnnnnnnOk',
  '...kkkkkkkkkkkkk',
]);

/** MonkeyClaw's monkey, holding its trophy up: two frames of a victory dance. 17×11. */
export const MONKEY = grid([
  'khhk.........khhk',
  '.khhkkkkkkkkkhhk.',
  '..khhhhhhhhhhhk..',
  '.kkhhffhhhffhhkk.',
  'kfkhffffhffffhkfk',
  'kfkhfkffffkffhkfk',
  '.kkhffffffffhkk..',
  '...khfkkkkfhk....',
  '....kkffffkk.....',
  '...khhhhhhhhk....',
  '...khkkkkkkhk....',
]);
export const MONKEY_2 = grid([
  '.khhk.......khhk.',
  '.khhkkkkkkkkkhhk.',
  '..khhhhhhhhhhhk..',
  '.kkhhffhhhffhhkk.',
  'kfkhffffhffffhkfk',
  'kfkhfkffffkffhkfk',
  '.kkhffffffffhkk..',
  '...khfkppkfhk....',
  '....kkfkkfkk.....',
  '...khhhhhhhhk....',
  '..khkkkkkkkhk....',
]);

/** The monkey at work: arms down, minding its claw. 15×13. */
export const MONKEY_SIT = grid([
  '...kkkkkkkkk...',
  '..khhhhhhhhhk..',
  '.kkhffhhhffhkk.',
  'kfkffffhffffkfk',
  'kfkfkffffkffkfk',
  '.kkffffffffkk..',
  '..kffkkkkffk...',
  '...kkffffkk....',
  '..khhkkkkhhk...',
  '.khhhhhhhhhhk..',
  '.khkhhqqhhkhk..',
  '.khkhqqqqhkhk..',
  '..kkkkkkkkkk...',
]);

/** The prize: a dark Jetson dev kit box with a kraft edge, leaning nearby. 13×9. */
export const JETSON = grid([
  'kkkkkkkkkkkkk',
  'kqkKKKKKKKKKk',
  'kqkKKKKKKKKKk',
  'kqkKKKKKKKKKk',
  'kqkKKKKmmmKKk',
  'kqkKKKKKKKKKk',
  'kqkKKKKKKKKKk',
  'kOkKKKKKKKKKk',
  'kkkkkkkkkkkkk',
]);

/** Kutta: a small clear wind tunnel on a base, a race car in it. 46×20. Glass is left transparent. */
const TUNNEL_AND_CAR = grid([
  '.kkkkkkk..................................kkkk',
  'kKKKKKKKkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkmmk',
  'kKkkkkKKk.p...........................p...kmmk',
  'kKkKKkKKk..p...........................p..kmmk',
  'kKKkkKKKk...................................mk',
  'kKkKKkKKk...................................mk',
  'kKKkkKKKk...................................mk',
  'kKkKKkKKk..................kkkkk............mk',
  'kKKkkKKKk...............kkkrrrrrk...........mk',
  'kKkKKkKKk.............kkrrrrrrrrrkk.........mk',
  'kKKkkKKKk...........kkrrrrkkbbkrrrrkk.......mk',
  'kKkKKkKKk..........krrrrrrrrrrrrrrrrrk......mk',
  'kKKkkKKKk..........kkkkkkkkkkkkkkkkkkk......mk',
  'kKkkkkKKk...........kKKk.....k.....kKKk.....mk',
  'kKKKKKKKk............kk......k......kk......mk',
  'kKKKKKKKkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkmk',
  '.kkkkkkkkmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmk',
  '........kKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKk',
  '........kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
]);

/** Where the car sits in the tunnel's sprite: [x, y, w, h]. */
export const CAR_AT = [19, 7, 20, 8] as const;
/** The tunnel and its car apart, so the car can be picked up. */
function split(): [Sprite, Sprite] {
  const t = TUNNEL_AND_CAR;
  const [cx, cy, w, h] = CAR_AT;
  const car: Sprite = { w, h, d: new Uint8Array(w * h) };
  const empty: Sprite = { ...t, d: t.d.slice() };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (cy + y) * t.w + cx + x;
      car.d[y * w + x] = t.d[i];
      empty.d[i] = 0;
    }
  return [empty, car];
}
export const [TUNNEL, CAR] = split();

/** Etch: a desk magnifier lamp over a little green board with a chip. 26×32. Base clamps at the right. */
export const MAGNIFIER = grid([
  '......kkkkkkkk',
  '....kkmmmmmmmmkk',
  '...kmmkkkkkkkkmmk',
  '..kmkk........kkmk',
  '..kmk..........kmkkkkk',
  '..kmk..........kmmmmmmk',
  '..kmkk........kkmkkkkmk',
  '...kmmkkkkkkkkmmk...kmk',
  '....kkmmmmmmmmkk.....kmk',
  '......kkkkkkkk........kmk',
  '.......................kmk',
  '........................kmk',
  '........................kmk',
  '.......................kmk',
  '......................kmk',
  '.....................kmk',
  '....................kmk',
  '...................kmk',
  '...................kmk',
  '..................kKKKk',
  '..................kKmKk',
  '.................kkKKKkk',
]);

/** The board under the lens. 18×7. */
export const BOARD = grid([
  'kkkkkkkkkkkkkkkkkk',
  'kGgGGGkkkkkkGGGgGk',
  'kGyyyGkKKKKkGyyGgk',
  'kgGGGykKmKKkyGGGGk',
  'kGGgGGkKKKKkGGgyGk',
  'kGGGGGkkkkkkGGGGGk',
  'kkkkkkkkkkkkkkkkkk',
]);

/** Dish Watch: a little white camera on a bracket, lens down-left, red light on top. 15×9. */
export const CAMERA = grid([
  '.....kkkkkkkkk',
  '...kkppppppppPk',
  '.kkpppppppppPPk',
  'kKkpppppppppPPk',
  'kkKkkppppppPPk.',
  '.kkk.kkkkkkkk..',
  '.........kmk',
  '........kkmkk',
  '........kKKKk',
]);

/** A wire dish rack with plates, a bowl and a mug. 32×17. */
export const DISHRACK = grid([
  '..........kk..kk..kk..',
  '.........kppkkppkkppk',
  '........kpPpkpPpkpPpk',
  '........kpPpkpPpkpPpk.........kkk',
  '..kkkk..kpPpkpPpkpPpk........kpPk',
  '.kppPPk.kpPpkpPpkpPpk..kkkkkkpPk',
  'kpbbPPk.kpPpkpPpkpPpk.kpppppppPk',
  'kpbbPPkkkpPpkpPpkpPpk.kpBBBBBpPk',
  'kpbbPPkpkpPpkpPpkpPpkk.kpppppPk',
  'kppPPPkpkpPpkpPpkpPpkp..kkkkkk',
  '.kkkkkkkkPppkPppkPppkkkkkkkkkkkkk',
  'kmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmk',
  'kmk.....kmk.....kmk.....kmk...kmk',
  'kmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmk',
  '.kk............................kk',
]);

/** Argyph: a dark terminal sticky note, pinned on the corkboard. 12×12. */
export const STICKY = grid([
  'kkkkkkkkkkkk',
  'kkkkkkkkkkkk',
  'kkEkkkkkkkkk',
  'kkkEkkkkkkkk',
  'kkEkkkkkkkkk',
  'kkkkkkkkkkkk',
  'kkmkmmmkmkkk',
  'kkkkkkkkkkkk',
  'kkmmkmmkkkkk',
  'kkkkkkkkkkkk',
  'kkkkkkkkkkkk',
  'kkkkkkkkkkkk',
]);

/** FlowE: a phone on a little stand, screen lit with a white swirl on black. 9×14. */
export const PHONE = grid([
  '.kkkkkk',
  'kmkkkkmk',
  'kmDDDDmk',
  'kmDpDDmk',
  'kmpDpDmk',
  'kmDpDpmk',
  'kmDDpDmk',
  'kmDDDDmk',
  'kmmmmmmk',
  '.kkkkkk',
  '..kmmk',
  '.kmmmmk',
  '.kkkkkk',
]);

/** CoOps: a small framed pixel map of a little company town. 18×14. */
export const MAP = grid([
  'kkkkkkkkkkkkkkkkkk',
  'kOOOOOOOOOOOOOOOqk',
  'kOggggBBBggggggOqk',
  'kOgrgggBBgggpggOqk',
  'kOgkgggBBggkkkgOqk',
  'kOggggBBgggkpkgOqk',
  'kOgggBBggyggggGOqk',
  'kOggBBgggkggrggOqk',
  'kOgBBggggggggkgOqk',
  'kOBBgggpkgggggGOqk',
  'kOBggggggggggggOqk',
  'kOOOOOOOOOOOOOOOqk',
  'kqqqqqqqqqqqqqqqqk',
  'kkkkkkkkkkkkkkkkkk',
]);

/** MathPilot: a calculus book standing on a shelf, an integral sign on the spine. 7×16. */
export const BOOK = grid([
  'kkkkkkk',
  'kBBBBBk',
  'kBpBBBk',
  'kBBBBBk',
  'kBBBpBk',
  'kBBBpBk',
  'kBBpBBk',
  'kBBpBBk',
  'kBBpBBk',
  'kBpBBBk',
  'kBBBBBk',
  'kpppppk',
  'kBBBBBk',
  'kBBBBBk',
  'kkkkkkk',
]);

/**
 * Izu: a small framed print of a commit graph. Main runs across with three commits; a branch forks
 * off the first, picks up a commit of its own and merges back into the last. 18×14.
 */
export const GRAPH = grid([
  'kkkkkkkkkkkkkkkkkk',
  'kppppppppppppppppk',
  'kppppppppppppppppk',
  'kppDppppDpppppDppk',
  'kpDDDDDDDDDDDDDDpk',
  'kppDppppDppppGDppk',
  'kpppGpppppppGppppk',
  'kppppGppGppGpppppk',
  'kpppppGGGGGppppppk',
  'kpppppppGppppppppk',
  'kppppppppppppppppk',
  'kpPPPPPppppppppppk',
  'kppppppppppppppppk',
  'kkkkkkkkkkkkkkkkkk',
]);

/** The branch's path in GRAPH, fork to merge, for the commit that travels it on hover. */
export const GRAPH_BRANCH: readonly (readonly [number, number])[] = [
  [4, 6], [5, 7], [6, 8], [7, 8], [8, 8], [9, 8], [10, 8], [11, 7], [12, 6], [13, 5],
];
