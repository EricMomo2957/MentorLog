import express from 'express';
import { protect } from '../middleware/authMiddleware';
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
router.post('/sign/:token', submitSupervisorSignOff);

export default router;
