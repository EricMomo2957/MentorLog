/**
 * ============================================================================
 * MentorLog - Attendance Routes & Approval Pipeline
 * ============================================================================
 */
import { Router } from 'express';
import { 
    toggleAttendance, 
    getAllAttendance, 
    getWeeklyReport, 
    getMyAttendanceHistory,
    bulkApproveAttendance,
    requestManualAttendance,
    approveAttendance,
    rejectAttendance,
    addManualLog
} from '../controllers/attendanceController';
import { protect, adminOnly } from '../middleware/authMiddleware';
import { requireFields, requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = Router();

// --- STUDENT & AUTHENTICATED ACTIONS ---
router.post('/toggle', protect, requireFields(['action']), toggleAttendance);
router.get('/history', protect, getMyAttendanceHistory);
router.post('/request-manual', protect, requireFields(['date', 'clock_in']), requestManualAttendance);
router.get('/weekly-report', protect, getWeeklyReport);

// --- ADMIN / MENTOR ONLY ACTIONS ---
router.get('/all', protect, adminOnly, getAllAttendance);
router.post('/manual-log', protect, adminOnly, addManualLog);
router.post('/bulk-approve', protect, adminOnly, bulkApproveAttendance);
router.put('/:id/approve', protect, adminOnly, requirePositiveIntParam('id'), approveAttendance);
router.put('/:id/reject', protect, adminOnly, requirePositiveIntParam('id'), rejectAttendance);

export default router;
