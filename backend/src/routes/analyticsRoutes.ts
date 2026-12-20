import { Router } from 'express';
import { getSystemStats } from '../controllers/analyticsController';
import { protect, adminOnly } from '../middleware/authMiddleware';

const router = Router();

router.get('/stats', protect, adminOnly, getSystemStats);

export const analyticsRouter = router;
