import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { authorizeRoles } from '../middleware/roles';
import { requestLimiter } from '../middleware/requestRateLimiter';
import { createJob, listJobs, getJob, updateJob, closeJob, getMatches, createContactRequest } from '../controllers/jobsController';

const router = Router();
router.use(authenticate, authorizeRoles('company'));

router.post('/', createJob);
router.get('/', listJobs);
router.get('/:id', getJob);
router.patch('/:id', updateJob);
router.post('/:id/close', closeJob);
router.get('/:id/matches', getMatches);
router.post('/:id/requests', requestLimiter, createContactRequest);

export default router;
