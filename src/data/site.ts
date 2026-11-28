/**
 * Identity and links. Every string here was chosen by Ezzy (Fri 27 Nov 2026; email changed to me@ezzyrappeport.com on Sat 28 Nov).
 * Don't reword without asking him.
 */
export const site = {
  name: 'Ezzy Rappeport',
  shortName: 'Ezzy',
  url: 'https://www.ezzyrappeport.com',
  intro:
    "Hi, I'm Ezzy. Double major at UC Santa Cruz, full-time engineer at Unruly, co-founder of Caveira. In between, I make open-source software with thousands of downloads.",
  facts: [
    'Software Engineer at Unruly',
    'Co-founder of Caveira, with Justin Lee',
    'Computer Science + Cognitive Science at UC Santa Cruz, class of 2029',
    'Santa Cruz, CA',
  ],
  /** Main contact is X DMs. Email is shown quietly in the footer as plain text, not a button. */
  contact: {
    primary: { label: 'DMs are open on X', href: 'https://x.com/ezzy1630' },
    email: 'me@ezzyrappeport.com',
  },
  links: [
    { label: 'X', href: 'https://x.com/ezzy1630' },
    { label: 'GitHub', href: 'https://github.com/ezzy1630' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ezzy-rappeport' },
    // TODO(ezzy): résumé. The only current one (Jul 2026) predates Unruly and contains a phone number.
  ],
  /** Real place the room's window shows; drives time of day and weather. */
  location: { label: 'Santa Cruz, CA', lat: 36.9741, lon: -122.0308, timeZone: 'America/Los_Angeles' },
} as const;
