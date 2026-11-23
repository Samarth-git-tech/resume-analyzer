import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { listRoles } from '../controllers/rolesController';

const router = Router();
router.get('/', authenticate, listRoles);
export default router;
