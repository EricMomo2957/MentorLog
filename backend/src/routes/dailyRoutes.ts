import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { protect, adminOnly } from '../middleware/authMiddleware';
import {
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

const leavesUploadDir = path.resolve(__dirname, '../../uploads/leaves');
if (!fs.existsSync(leavesUploadDir)) {
    fs.mkdirSync(leavesUploadDir, { recursive: true });
}

const leaveStorage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, leavesUploadDir),
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
        cb(null, `leave_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`);
    },
});

const uploadLeaveAttachment = multer({
    storage: leaveStorage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

// 1. Daily Accomplishment Micro-Logs
router.get('/work-logs/mine', protect, getMyDailyWorkLogs);
router.post('/work-logs', protect, saveDailyWorkLog);
router.get('/work-logs/today', protect, adminOnly, getAdminStandupFeed);

// 2. Morning Roll-Call Board & 1-Click Nudge (Admin)
router.get('/roll-call', protect, adminOnly, getMorningRollCall);
router.post('/nudge', protect, adminOnly, sendClockInNudge);

// 3. Official Leave & Excuse Slip Filing
router.get('/leaves/mine', protect, getMyLeaveRequests);
router.post('/leaves', protect, uploadLeaveAttachment.single('attachment'), submitLeaveRequest);
router.get('/leaves/all', protect, adminOnly, getAllLeaveRequests);
router.put('/leaves/:id/review', protect, adminOnly, reviewLeaveRequest);

// 4. Break Timer (Take Break / Resume Shift)
router.post('/break/toggle', protect, toggleShiftBreak);

// 6. Missed Clock-Out Guard
router.get('/unclosed-shifts', protect, getUnclosedShifts);
router.post('/unclosed-shifts/:id/resolve', protect, resolveUnclosedShift);

export default router;
