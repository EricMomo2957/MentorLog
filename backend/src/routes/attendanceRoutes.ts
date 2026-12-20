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

const router = Router();

// --- STUDENT & AUTHENTICATED ACTIONS ---
router.post('/toggle', protect, toggleAttendance);
router.get('/history', protect, getMyAttendanceHistory);
router.post('/request-manual', protect, requestManualAttendance);
router.get('/weekly-report', protect, getWeeklyReport);

// --- ADMIN / MENTOR ONLY ACTIONS ---
router.get('/all', protect, adminOnly, getAllAttendance);
router.post('/manual-log', protect, adminOnly, addManualLog);
router.post('/bulk-approve', protect, adminOnly, bulkApproveAttendance);
router.put('/:id/approve', protect, adminOnly, approveAttendance);
router.put('/:id/reject', protect, adminOnly, rejectAttendance);

export default router;
