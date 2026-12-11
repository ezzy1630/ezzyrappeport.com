/** Downright's own themes: colors copied from the app (downright-website/src/data/app/themes.json). */
export interface Theme {
  id: string;
  name: string;
  dark: boolean;
  bg: string;
  surface: string;
  text: string;
  soft: string;
  faint: string;
  heading: string;
  accent: string;
  link: string;
  rule: string;
  selection: string;
  code: string;
  quote: string;
  tick: string;
  tickOn: string;
  added: string;
}
export const THEMES: Theme[] = [
  { id: 'paper-light', name: 'Paper Light', dark: false, bg: '#f7f4ee', surface: '#fffdfa', text: '#292522', soft: '#685f56', faint: '#8b8178', heading: '#181513', accent: '#307afe', link: '#245fb8', rule: '#d9d2c8', selection: '#d9e7fc', code: '#e8e2d9', quote: '#c9b294', tick: '#81766c', tickOn: '#2b2724', added: '#2f7a46' },
  { id: 'warm-dark', name: 'Warm Dark', dark: true, bg: '#171614', surface: '#24211e', text: '#e3ddd5', soft: '#aca297', faint: '#7f776f', heading: '#f4eee5', accent: '#6ea8ff', link: '#8ab8ff', rule: '#3d3832', selection: '#253a56', code: '#2d2822', quote: '#625344', tick: '#958b82', tickOn: '#d9d4cd', added: '#7fb77e' },
  { id: 'nord', name: 'Nord', dark: true, bg: '#2e3440', surface: '#3b4252', text: '#d8dee9', soft: '#aeb8c8', faint: '#747e90', heading: '#eceff4', accent: '#88c0d0', link: '#81a1c1', rule: '#4c566a', selection: '#434c5e', code: '#353b48', quote: '#4c566a', tick: '#8f9bad', tickOn: '#d8dee9', added: '#a3be8c' },
  { id: 'solarized-light', name: 'Solarized Light', dark: false, bg: '#fdf6e3', surface: '#eee8d5', text: '#526b72', soft: '#526b72', faint: '#849090', heading: '#586e75', accent: '#268bd2', link: '#006d9c', rule: '#eee8d5', selection: '#e6dfc6', code: '#eee8d5', quote: '#93a1a1', tick: '#93a1a1', tickOn: '#586e75', added: '#788b00' },
  { id: 'high-contrast', name: 'High Contrast', dark: false, bg: '#ffffff', surface: '#f2f2f2', text: '#000000', soft: '#2a2a2a', faint: '#4a4a4a', heading: '#000000', accent: '#0000cc', link: '#0000cc', rule: '#000000', selection: '#ffd400', code: '#e8e8e8', quote: '#000000', tick: '#4a4a4a', tickOn: '#000000', added: '#006600' },
];
