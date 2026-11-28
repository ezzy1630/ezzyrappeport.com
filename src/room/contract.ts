/**
 * Contract between the pages lane and the room lane. Owned by the lead: change only by agreement.
 *
 * The page passes plain data in; the room never imports content collections itself.
 */
export interface RoomProject {
  slug: string;
  name: string;
  /** Sprite id, e.g. 'kutta'. Must exist in src/room/sprites. */
  sprite: string;
  /** ISO date (first commit). The "desk over time" slider shows objects whose since <= slider date. */
  since: string;
  /** Project page URL, e.g. '/work/kutta/'. */
  href: string;
  oneLiner: string;
  /**
   * Optional. 'also' entries become small props (FlowE's phone, CoOps' map, MathPilot's book) that only
   * show a tag on hover or tap, and link to the home page's "Also made" list (href '/#also').
   * Omitted means 'room'.
   */
  tier?: 'room' | 'also';
}

export interface LiveData {
  /** Build-time snapshot; the room may refresh weather client-side. */
  downrightStars?: number;
  latestCommit?: { repo: string; message: string; date: string; url: string };
  /** The last few public commits, newest first (latestCommit is the first). Tapping the Mac cycles them. */
  recentCommits?: { repo: string; message: string; date: string; url: string }[];
  /** Set client-side from Open-Meteo; undefined means "unknown", never fake it. */
  weather?: { code: number; tempC: number; isDay: boolean };
}
