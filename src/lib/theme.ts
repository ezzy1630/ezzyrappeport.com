/**
 * The site theme, as set up before first paint by the inline script in src/layouts/Base.astro
 * (window.siteTheme). This is only its type and a typed accessor; the logic lives in that script so
 * it can run before anything renders.
 */
export interface SiteTheme {
  /** Is it really night in Santa Cruz (the sun 6° under the horizon)? */
  real: boolean;
  /** Is it night in Santa Cruz at this moment? */
  realAt(date: Date): boolean;
  /** The sun's elevation over Santa Cruz at this moment, degrees. */
  sunAt(date: Date): number;
  /** A visitor's flip of the light switch, remembered until the real sky catches up. */
  forced: { mode: 'night' | 'day'; real: boolean; at: number } | null;
  /** Is the page showing the night desk right now? */
  night: boolean;
  /** The room's sky reports what it shows; the theme follows unless the visitor has flipped the switch. */
  sync(realNight: boolean): void;
  /** Flip to the night desk or day paper. */
  set(night: boolean): void;
}

export const siteTheme = (): SiteTheme | undefined => (window as unknown as { siteTheme?: SiteTheme }).siteTheme;
