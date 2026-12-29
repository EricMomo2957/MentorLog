import express from 'express';
import { protect } from '../middleware/authMiddleware';
import { requireFields } from '../middleware/validateMiddleware';
import {
    createSupervisorSignOffLink,
    getSupervisorSignOffLinks,
    verifySupervisorSignOffToken,
    submitSupervisorSignOff,
} from '../controllers/supervisorSignOffController';

const router = express.Router();

// Authenticated routes (Admin or Student generating/viewing magic sign-off links)
router.post('/links', protect, createSupervisorSignOffLink);
router.get('/links', protect, getSupervisorSignOffLinks);

// Public token-verified endpoints for external Host Company Supervisors (no login needed)
router.get('/verify/:token', verifySupervisorSignOffToken);
router.post('/sign/:token', requireFields(['signedByName', 'signatureData']), submitSupervisorSignOff);

export default router;
