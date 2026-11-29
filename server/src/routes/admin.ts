import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { authorizeRoles } from '../middleware/roles';
import { bulkUpload as bulkMulter } from '../config/multerBulk';
import { bulkLimiter } from '../middleware/uploadRateLimiter';
import {
  bulkUpload,
  listBatches,
  getBatch,
  listResumes,
  listReview,
  correctDomain,
  createInvite,
  getStats,
} from '../controllers/adminController';
import { listAudit } from '../controllers/auditController';

const router = Router();
router.use(authenticate, authorizeRoles('admin'));

router.post('/resumes/bulk', bulkLimiter, bulkMulter.array('files'), bulkUpload);
router.get('/resumes', listResumes);
router.patch('/resumes/:id/domain', correctDomain);
router.post('/resumes/:id/invite', createInvite);
router.get('/review', listReview);
router.get('/batches', listBatches);
router.get('/batches/:id', getBatch);
router.get('/stats', getStats);
router.get('/audit', listAudit);

export default router;
