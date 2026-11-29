import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { authorizeRoles } from '../middleware/roles';
import { listRequests, getRequest, respondToRequest, cancelRequest } from '../controllers/requestsController';

const router = Router();
router.use(authenticate);

router.get('/', authorizeRoles('company', 'candidate'), listRequests);
router.get('/:id', authorizeRoles('company'), getRequest);
router.post('/:id/respond', authorizeRoles('candidate'), respondToRequest);
router.post('/:id/cancel', authorizeRoles('company'), cancelRequest);

export default router;
