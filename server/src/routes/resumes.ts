import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { authorizeRoles } from '../middleware/roles';
import { upload } from '../config/multer';
import { uploadLimiter, analysisLimiter } from '../middleware/uploadRateLimiter';
import {
  uploadResume,
  listResumes,
  getResume,
  updateConsent,
  deleteResume,
  analyzeResumeForRole,
  claimResume,
} from '../controllers/resumesController';

const router = Router();
router.use(authenticate, authorizeRoles('candidate'));

router.post('/', uploadLimiter, upload.single('file'), uploadResume);
router.post('/claim', claimResume);
router.get('/', listResumes);
router.get('/:id', getResume);
router.patch('/:id/consent', updateConsent);
router.delete('/:id', deleteResume);
router.post('/:id/analyze', analysisLimiter, analyzeResumeForRole);

export default router;
