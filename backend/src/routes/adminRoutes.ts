import express from 'express';
import { 
    getStudentSummary, 
    getAllStudents, 
    createStudent,
    updateStudent, 
    deleteStudent,
    getAllUsers, 
    adminOnly,
    getAuditLogs,
    updateAdminProfile,
    getSystemSettings,
    updateSystemSettings,
    bulkImportStudents,
    archiveStudents,
    getClearancePackData,
    getSystemDiagnostics,
    sendTestEmailDiagnostics,
    getHolidays,
    addHoliday,
    seedPhilippineHolidays,
    deleteHoliday,
    exportFullDatabaseBackup,
    getCoordinatorScope,
    updateCoordinatorScope
} from '../controllers/adminController';

// Note: Ensure the function names match your adminCodeController.ts
import { 
    getAdminCodes, 
    createAdminCode, // If you renamed this to generateAdminCode in the controller, update it here
    deleteAdminCode 
} from '../controllers/adminCodeController';

import { protect } from '../middleware/authMiddleware';
import { requireFields, requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = express.Router();

/**
 * --- SYSTEM SECURITY & LOGGING ---
 */
router.get('/audit-logs', protect, adminOnly, getAuditLogs);

/**
 * --- ADMIN DASHBOARD & PROFILE ---
 */
router.get('/users/all', protect, adminOnly, getAllUsers);
router.get('/summary', protect, adminOnly, getStudentSummary);
router.put('/profile/:id', protect, adminOnly, updateAdminProfile);

/**
 * --- SYSTEM CONFIGURATION SETTINGS (DB-SYNCED) ---
 */
router.get('/settings', protect, getSystemSettings);
router.put('/settings', protect, adminOnly, updateSystemSettings);
router.get('/diagnostics', protect, adminOnly, getSystemDiagnostics);
router.post('/settings/test-email', protect, adminOnly, sendTestEmailDiagnostics);
router.get('/backup/export', protect, adminOnly, exportFullDatabaseBackup);
router.get('/coordinator-scope', protect, adminOnly, getCoordinatorScope);
router.put('/coordinator-scope', protect, adminOnly, updateCoordinatorScope);

/**
 * --- HOLIDAYS & CLASS/TYPHOON SUSPENSIONS (NO-ABSENCE DAYS) ---
 */
router.get('/holidays', protect, getHolidays);
router.post('/holidays', protect, adminOnly, addHoliday);
router.post('/holidays/seed-ph', protect, adminOnly, seedPhilippineHolidays);
router.delete('/holidays/:id', protect, adminOnly, requirePositiveIntParam('id'), deleteHoliday);

/**
 * --- STUDENT MANAGEMENT (CRUD) ---
 */
router.get('/students', protect, adminOnly, getAllStudents);
router.post('/students', protect, adminOnly, requireFields(['full_name', 'email', 'password']), createStudent);
router.post('/students/bulk-import', protect, adminOnly, bulkImportStudents);
router.post('/students/archive', protect, adminOnly, archiveStudents);
router.put('/students/:id', protect, adminOnly, requirePositiveIntParam('id'), updateStudent);
router.delete('/students/:id', protect, adminOnly, requirePositiveIntParam('id'), deleteStudent);

/**
 * --- COMPLETE OJT CLEARANCE PACK ---
 */
router.get('/clearance-pack/mine', protect, getClearancePackData);
router.get('/clearance-pack/:studentId', protect, adminOnly, requirePositiveIntParam('studentId'), getClearancePackData);

/**
 * --- ADMIN REGISTRATION CODES ---
 * Synchronized with frontend calls: http://localhost:5000/api/admin/admin-codes
 */
router.get('/admin-codes', protect, adminOnly, getAdminCodes);
router.post('/admin-codes', protect, adminOnly, createAdminCode);
router.delete('/admin-codes/:id', protect, adminOnly, requirePositiveIntParam('id'), deleteAdminCode);

export default router;