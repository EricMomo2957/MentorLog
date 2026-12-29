import express from 'express';
import { 
    getInternsProgress, 
    getIndividualInternLogs 
} from '../controllers/progressTrackingController';
import { protect, adminOnly } from '../middleware/authMiddleware';
import { requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = express.Router();

// Admin-only progress tracking endpoints
router.get('/intern-progress', protect, adminOnly, getInternsProgress);
router.get('/intern-logs/:studentId', protect, adminOnly, requirePositiveIntParam('studentId'), getIndividualInternLogs);

export default router;
