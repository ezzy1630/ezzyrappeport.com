/**
 * Identity and links. Every string here was chosen by Ezzy (Fri 27 Nov 2026; email changed to me@ezzyrappeport.com and intro reworded by Ezzy on Sat 28 Nov).
 * Don't reword without asking him.
 */
export const site = {
  name: 'Ezzy Rappeport',
  shortName: 'Ezzy',
  url: 'https://www.ezzyrappeport.com',
  intro:
    "Hi, I'm Ezzy. Double major at UC Santa Cruz, full-time engineer at Unruly, co-founder of Caveira. In between, I make open-source software, some of which now has thousands of downloads.",
  facts: [
    'Software Engineer at Unruly',
    'Co-founder of Caveira, with Justin Lee',
    'Computer Science + Cognitive Science at UC Santa Cruz, class of 2029',
    'Santa Cruz, CA',
  ],
  /** Email is the main contact (Ezzy, Sat 28 Nov 2026), with X DMs offered right beside it. */
  contact: {
    email: 'me@ezzyrappeport.com',
    emailLabel: 'Email me',
    x: { label: 'or DM on X', href: 'https://x.com/ezzy1630' },
  },
  links: [
    { label: 'X', href: 'https://x.com/ezzy1630' },
    { label: 'GitHub', href: 'https://github.com/ezzy1630' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ezzy-rappeport' },
    // No résumé link at launch (Ezzy, Sat 28 Nov 2026): LinkedIn covers it. The Jul 2026 one predates Unruly and has a phone number.
  ],
  /** Real place the room's window shows; drives time of day and weather. */
  location: { label: 'Santa Cruz, CA', lat: 36.9741, lon: -122.0308, timeZone: 'America/Los_Angeles' },
} as const;
