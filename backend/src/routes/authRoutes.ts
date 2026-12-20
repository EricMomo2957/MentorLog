import express from 'express';
import path from 'path';
import { 
    login, 
    register, 
    sendRegistrationOTP, 
    verifyRegistrationOTP, 
    resendRegistrationOTP, 
    sendPasswordResetOTP,
    verifyPasswordResetOTP,
    resetPasswordWithOTP,
    forgotPassword, 
    getProfile, 
    updateProfile,
    changePassword,
    logout,
    getMyLoginHistory,
    getPublicStats
} from '../controllers/authController';    
import { 
    getForgotPasswordRequests, 
    resolvePasswordRequest 
} from '../controllers/forgotPasswordController';
import { protect, adminOnly } from '../middleware/authMiddleware';
import { createPersistentUpload } from '../utils/fileStorage';

const router = express.Router();

const uploadProfile = createPersistentUpload({
    subFolder: 'profiles',
    fileFilter: (_req, file, cb) => {
        const extOk = /jpeg|jpg|png|webp/.test(path.extname(file.originalname || '').toLowerCase());
        const mimeOk = file.mimetype.startsWith('image/');
        if (extOk && mimeOk) return cb(null, true);
        cb(new Error('Only JPG, PNG, or WEBP image files are allowed for profile photos.'));
    },
    limits: { fileSize: 5 * 1024 * 1024 }
});

// ==========================================
// STUDENT / PUBLIC ROUTES
// ==========================================

router.get('/public-stats', getPublicStats);
router.post('/login', login);
router.post('/register', register);
router.post('/send-otp', sendRegistrationOTP);
router.post('/verify-otp', verifyRegistrationOTP);
router.post('/resend-otp', resendRegistrationOTP);
router.post('/forgot-password/send-otp', sendPasswordResetOTP);
router.post('/forgot-password/verify-otp', verifyPasswordResetOTP);
router.post('/forgot-password/reset', resetPasswordWithOTP);
router.post('/forgot-password', forgotPassword);

// GET & PUT profile with optional image upload
router.get('/profile', protect, getProfile);
router.put('/profile', protect, uploadProfile.single('profile_pic'), updateProfile);
router.put('/change-password', protect, changePassword);
router.post('/logout', protect, logout);
router.get('/login-history', protect, getMyLoginHistory);

// ==========================================
// ADMIN MANAGEMENT ROUTES
// ==========================================

router.get('/forgot-password-requests', protect, adminOnly, getForgotPasswordRequests);
router.put('/resolve-password/:id', protect, adminOnly, resolvePasswordRequest);

export default router;
