import skillList from './skillList.json';

export interface Skill {
  name: string;
  category: string;
}

// Copy of nlp-service/app/data/skills.json. Named skillCatalog.ts (not skillList.ts) on purpose:
// next to skillList.json, an import of './skillList' would resolve to the JSON under ts-node-dev.
// When the NLP team adds skills, copy that file over skillList.json again.
export const SKILLS: Skill[] = skillList.skills.map(({ name, category }) => ({ name, category }));

const NAMES = new Set(SKILLS.map((s) => s.name));

/** Skill names are canonical lowercase; user input is normalised before lookup. */
export const normalizeSkill = (value: string): string => value.trim().toLowerCase();

export const isKnownSkill = (value: string): boolean => NAMES.has(normalizeSkill(value));
