import rolesData from './roles.json';

export interface Role {
  id: string;
  name: string;
  skills: string[];
}

// File is named roleCatalog.ts (not roles.ts) on purpose: next to roles.json, an import of
// '../data/roles' resolves to the JSON file under ts-node-dev and ROLES becomes undefined.
export const ROLES: Role[] = rolesData.roles;

export const findRole = (id: string): Role | undefined => ROLES.find((r) => r.id === id);
