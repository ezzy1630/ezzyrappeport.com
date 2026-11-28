/**
 * What the link-preview cards show, from the same content the pages use. Pages point their meta here;
 * the endpoints in src/pages/og/ render the PNGs at build time.
 */
import { getAlsoProjects, getRoomProjects, spriteOf, toRoomProject, toRoomProp, type Project } from '../lib/projects';
import { OBJECT_IDS } from '../room/sprites/index';
import type { ObjectId } from '../room/scene';
import { site } from '../data/site';

export interface ShareImage {
  /** Site-relative path, e.g. '/og/home.png'. */
  path: string;
  alt: string;
}

/** The line under the name on the home card: one of Ezzy's approved facts. */
export const HOME_LINE = site.facts[0];

/** Objects on the desk today, the same set the room's static poster draws. */
export async function presentIds(): Promise<ObjectId[]> {
  const all = [...(await getRoomProjects()).map(toRoomProject), ...(await getAlsoProjects()).map(toRoomProp)];
  const today = new Date().toISOString().slice(0, 10);
  return all
    .filter((p) => p !== undefined && OBJECT_IDS.includes(p.sprite as ObjectId) && p.since <= today)
    .map((p) => p!.sprite as ObjectId);
}

export function roomObject(p: Project): ObjectId {
  const id = spriteOf(p);
  if (!OBJECT_IDS.includes(id as ObjectId)) throw new Error(`[og] "${p.id}" has no room object for sprite "${id}".`);
  return id as ObjectId;
}

/** What each object is in the drawing, for alt text. */
const DRAWN: Record<ObjectId, string> = {
  downright: 'an open notebook on the desk',
  caveira: 'a steaming mug on the desk',
  monkeyclaw: 'a gold trophy and a Jetson board on the windowsill',
  kutta: 'a small wind tunnel with a red car inside',
  etch: 'a magnifier lamp over a circuit board',
  dishwatch: 'a camera on the shelf watching the dish rack',
  argyph: 'a corkboard of cards with a terminal sticky note',
  flowe: 'a phone on the desk',
  coops: 'a framed map on the wall',
  mathpilot: 'a book on the shelf',
  izu: 'a framed commit graph on the wall',
};

export const homeImage: ShareImage = {
  path: '/og/home.png',
  alt: `${site.name}, ${HOME_LINE}. A pixel drawing of Ezzy at his desk, typing at a Mac, in a small room full of his projects, with a window onto the Santa Cruz coast.`,
};

export function projectImage(p: Project): ShareImage {
  return {
    path: `/og/work/${p.id}.png`,
    alt: `${p.data.name}, by ${site.name}. A pixel drawing from Ezzy's room: ${DRAWN[roomObject(p)]}.`,
  };
}
