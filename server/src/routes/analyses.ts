import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { authorizeRoles } from '../middleware/roles';
import { listAnalyses, getAnalysis, downloadAnalysisPdf } from '../controllers/analysesController';

const router = Router();
router.use(authenticate, authorizeRoles('candidate'));

router.get('/', listAnalyses);
router.get('/:id', getAnalysis);
router.get('/:id/pdf', downloadAnalysisPdf);

export default router;
