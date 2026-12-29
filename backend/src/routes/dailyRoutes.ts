import express from 'express';
import path from 'path';
import { protect, adminOnly } from '../middleware/authMiddleware';
import { createPersistentUpload } from '../utils/fileStorage';
import { requireFields, requirePositiveIntParam } from '../middleware/validateMiddleware';
import {
    getMyLiveShiftStatus,
    getMyDailyWorkLogs,
    saveDailyWorkLog,
    getAdminStandupFeed,
    getMorningRollCall,
    sendClockInNudge,
    getMyLeaveRequests,
    submitLeaveRequest,
    getAllLeaveRequests,
    reviewLeaveRequest,
    toggleShiftBreak,
    getUnclosedShifts,
    resolveUnclosedShift,
} from '../controllers/dailyController';

const router = express.Router();

const ALLOWED_LEAVE_MIMES = [
    'image/jpeg', 'image/png', 'image/webp', 'application/pdf'
];

const uploadLeaveAttachment = createPersistentUpload({
    subFolder: 'leaves',
    filePrefix: 'leave',
    fileFilter: (_req, file, cb) => {
        const extOk = /jpeg|jpg|png|webp|pdf/.test(path.extname(file.originalname || '').toLowerCase());
        const mimeOk = ALLOWED_LEAVE_MIMES.includes(file.mimetype);
        if (extOk && mimeOk) return cb(null, true);
        cb(new Error('Only JPG, PNG, WEBP, or PDF files are allowed for excuse/leave attachments.'));
    },
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

// 0. Live Student Shift Status Pill (used across all student pages)
router.get('/my-shift-status', protect, getMyLiveShiftStatus);

// 1. Daily Accomplishment Micro-Logs
router.get('/work-logs/mine', protect, getMyDailyWorkLogs);
router.post('/work-logs', protect, requireFields(['summary']), saveDailyWorkLog);
router.get('/work-logs/today', protect, adminOnly, getAdminStandupFeed);

// 2. Morning Roll-Call Board & 1-Click Nudge (Admin)
router.get('/roll-call', protect, adminOnly, getMorningRollCall);
router.post('/nudge', protect, adminOnly, sendClockInNudge);

// 3. Official Leave & Excuse Slip Filing
router.get('/leaves/mine', protect, getMyLeaveRequests);
router.post('/leaves', protect, uploadLeaveAttachment.single('attachment'), submitLeaveRequest);
router.get('/leaves/all', protect, adminOnly, getAllLeaveRequests);
router.put('/leaves/:id/review', protect, adminOnly, requirePositiveIntParam('id'), reviewLeaveRequest);

// 4. Break Timer (Take Break / Resume Shift)
router.post('/break/toggle', protect, toggleShiftBreak);

// 6. Missed Clock-Out Guard
router.get('/unclosed-shifts', protect, getUnclosedShifts);
router.post('/unclosed-shifts/:id/resolve', protect, requirePositiveIntParam('id'), resolveUnclosedShift);

export default router;
