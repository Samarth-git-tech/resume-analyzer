import { Router } from 'express';
import { register, login, logout, getMe } from '../controllers/authController';
import { validateBody } from '../middleware/validation';
import { registerSchema, loginSchema } from '../validators/authSchemas';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/register', validateBody(registerSchema), register);
router.post('/login', validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);

export default router;

