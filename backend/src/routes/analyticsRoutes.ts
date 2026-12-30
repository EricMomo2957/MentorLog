import { Router } from 'express';
import { getSystemStats, recordSitePageview, getSiteTrafficSummary } from '../controllers/analyticsController';
import { protect, adminOnly } from '../middleware/authMiddleware';

const router = Router();

router.get('/stats', protect, adminOnly, getSystemStats);
router.post('/pageview', recordSitePageview);
router.get('/site-traffic', protect, adminOnly, getSiteTrafficSummary);

export const analyticsRouter = router;
