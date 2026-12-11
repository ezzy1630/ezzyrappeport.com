# ezzyrappeport.com

Ezzy Rappeport's personal site. The home page is a small pixel-art room: Ezzy at his desk, and every featured project is an object in the room. Each project page opens with that object's pixels turning into a small toy about the project (`src/toys/`). Everything else is plain, calm and readable.

## Stack
- **Astro, static, TypeScript (strict).** Pages are plain HTML. JavaScript only appears where the room needs it.
- **The room:** a hand-written canvas-2D module in `src/room/`. Sprites are palette-indexed pixel grids in `src/room/sprites/`. No frameworks and no WebGL.
- **Deploys:** Vercel, from `main` on github.com/ezzy1630/ezzyrappeport.com. Pushing to `main` replaces the live site, so pushing needs Ezzy's approval.

## Content rules
- **Projects:** one Markdown file per project in `src/content/projects/`. The schema is in `src/content.config.ts`. To add a project, add one file and one sprite.
- **Approved wording:** `oneLiner` and everything in `src/data/site.ts` are Ezzy's picks. Don't reword them without asking.
- **Real facts only:** use no invented numbers, roles, results or UI. A visual of something that isn't a real capture has to say what it is.
- **Missing material:** goes in a project's `todo` and shows as a visible placeholder. Never fake it.
- **Timeless:** describe each project as what it is, in the present. No "coming next", release plans or anything else that needs an edit just because time passed (Ezzy, Thu 10 Dec 2026).
- **Names:** "Ezzy Rappeport" in public, never "Eliezer". Collaborators are credited by real name: Justin Lee and George Gong.

## Quality bar
- **Phone first:** most visitors arrive from links on X.
- **Text:** body text at least 16px, tap targets at least 44px, and no horizontal scroll.
- **Room:** it's progressive enhancement. With JavaScript off, every project is still reachable.
- **Motion:** respect reduced motion, and pause the room's loop when it's offscreen or the tab is hidden.

## Commands
- `npm run dev` starts the dev server. `npm run build` builds the site.
- Before calling work done, run `npm run build`, then look at phone (390px) and desktop (1440px) screenshots of every page you changed.
