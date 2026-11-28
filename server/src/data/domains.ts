/**
 * The 11 domains the NLP classifier can return. Admin corrections are validated against this
 * list, so keep it identical to nlp-service/app/data/domains.json (names are matched exactly).
 */
export const DOMAINS = [
  'Frontend',
  'Backend',
  'Full Stack',
  'Data Science and ML',
  'Data Analyst',
  'DevOps and Cloud',
  'Mobile',
  'QA and Testing',
  'Cybersecurity',
  'UI/UX',
  'Other',
] as const;

export type Domain = (typeof DOMAINS)[number];

export const isDomain = (value: unknown): value is Domain =>
  typeof value === 'string' && (DOMAINS as readonly string[]).includes(value);
