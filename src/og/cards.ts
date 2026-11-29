/**
 * What the link-preview cards show, from the same content the pages use. Pages point their meta here;
 * the endpoints in src/pages/og/ draw each card on request, from the room as it is right now: a PNG (the
 * first frame), an MP4 of the room's loop, and a player page that plays the MP4 (X's player card).
 */
import { getAlsoProjects, getRoomProjects, spriteOf, toRoomProject, toRoomProp, type Project } from '../lib/projects';
import { OBJECT_IDS } from '../room/sprites/index';
import type { ObjectId } from '../room/scene';
import { site } from '../data/site';
import { smart } from '../lib/text';
import type { Conditions } from './conditions';
import { homeCard, projectCard, type Shot } from './render';

export interface ShareImage {
  /** Site-relative path, e.g. '/og/home.png'. */
  path: string;
  /** The same card as an eight-second loop, e.g. '/og/home.mp4'. */
  video: string;
  /** A page that plays the video, for X's player card, e.g. '/og/live/'. */
  player: string;
  alt: string;
}

/**
 * X's card type. 'player' plays the card's video (via the /og/live/ page) when X agrees to render it; X
 * may decline player cards that aren't for real audio or video. 'summary_large_image' is the plain still.
 */
export const X_CARD: 'player' | 'summary_large_image' = 'player';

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
  video: '/og/home.mp4',
  player: '/og/live/',
  alt: `${site.name}, ${HOME_LINE}. A pixel drawing of Ezzy at his desk, typing at a Mac, in a small room full of his projects, with a window onto the Santa Cruz coast.`,
};

export function projectImage(p: Project): ShareImage {
  return {
    path: `/og/work/${p.id}.png`,
    video: `/og/work/${p.id}.mp4`,
    player: `/og/live/work/${p.id}/`,
    alt: `${p.data.name}, by ${site.name}. A pixel drawing from Ezzy's room: ${DRAWN[roomObject(p)]}.`,
  };
}

/** The home card, for the room as `now` has it. */
export async function drawHome(now: Conditions): Promise<Shot> {
  return homeCard({ name: site.name, line: HOME_LINE, ids: await presentIds(), now });
}

/** The room project a card URL names, if it is one. */
export async function cardProject(slug: string | undefined): Promise<Project | undefined> {
  return (await getRoomProjects()).find((p) => p.id === slug);
}

/** A project page's card, for the room as `now` has it. */
export async function drawProject(project: Project, now: Conditions): Promise<Shot> {
  const d = project.data;
  return projectCard({ id: roomObject(project), name: d.name, byline: site.name, note: d.status && smart(d.status), ids: await presentIds(), now });
}
