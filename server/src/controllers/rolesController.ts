import { Request, Response } from 'express';
import { ROLES } from '../data/roleCatalog';

export const listRoles = (_req: Request, res: Response): void => {
  res.json({ roles: ROLES });
};
