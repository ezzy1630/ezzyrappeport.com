import { getCollection, type CollectionEntry } from 'astro:content';
import type { RoomProject } from '../room/contract';

export type Project = CollectionEntry<'projects'>;

const byOrder = (a: Project, b: Project) => a.data.order - b.data.order;

export async function getRoomProjects(): Promise<Project[]> {
  return (await getCollection('projects', (p) => p.data.tier === 'room')).sort(byOrder);
}

export async function getAlsoProjects(): Promise<Project[]> {
  return (await getCollection('projects', (p) => p.data.tier === 'also')).sort(byOrder);
}

export const projectHref = (p: Project) => `/work/${p.id}/`;

/** Room-tier entries must name a sprite; fail the build instead of drawing a hole in the room. */
export function spriteOf(p: Project): string {
  if (!p.data.sprite) throw new Error(`Room project "${p.id}" has no sprite id in its frontmatter.`);
  return p.data.sprite;
}

export function toRoomProject(p: Project): RoomProject {
  return {
    slug: p.id,
    name: p.data.name,
    sprite: spriteOf(p),
    since: p.data.since.toISOString().slice(0, 10),
    href: projectHref(p),
    oneLiner: p.data.oneLiner,
  };
}
