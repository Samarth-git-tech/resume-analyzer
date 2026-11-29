import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { SKILLS } from '../data/skillCatalog';

const router = Router();
router.get('/', authenticate, (_req, res) => {
  res.json({ skills: SKILLS });
});

export default router;
