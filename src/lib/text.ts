/**
 * Typographic punctuation for strings that skip the Markdown pipeline (frontmatter, site.ts).
 * Only the glyphs change, never the words: ' → ’ ‘, " → “ ”, " - " → " – ".
 */
export function smart(input: string): string {
  return input
    .replace(/(\w)'(\w)/g, '$1’$2') // I'm, Ezzy's
    .replace(/(^|[\s([{])'/g, '$1‘')
    .replace(/'/g, '’')
    .replace(/(^|[\s([{])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/ - /g, ' – ')
    .replace(/\.\.\./g, '…');
}

/** "Justin Lee", "Justin Lee and George Gong", "A, B and C". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/**
 * `since` is a calendar date parsed as UTC midnight, so format it in UTC;
 * formatting in Pacific would show the previous day.
 */
export function monthYear(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/** A real instant (commit time), shown as Ezzy's local date. */
export function pacificDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/Los_Angeles',
  }).format(new Date(iso));
}

/** "github.com/ezzy1630/Downright" for display next to a link label. */
export function displayUrl(href: string): string {
  const url = new URL(href);
  return (url.host.replace(/^www\./, '') + url.pathname).replace(/\/$/, '');
}
