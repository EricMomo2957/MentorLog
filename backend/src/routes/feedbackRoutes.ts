import { Router } from 'express';
import { 
    submitFeedback, 
    getMyFeedback, 
    updateFeedback, 
    deleteMyFeedback, 
    getAllFeedback, 
    deleteFeedback 
} from '../controllers/feedbackController';
import { protect, adminOnly, studentOnly } from '../middleware/authMiddleware';
import { requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = Router();

// Student: Submit feedback & Manage own feedback history
router.post('/submit', protect, studentOnly, submitFeedback);
router.get('/my-feedback', protect, studentOnly, getMyFeedback);
router.put('/update/:id', protect, studentOnly, requirePositiveIntParam('id'), updateFeedback);
router.delete('/my/:id', protect, studentOnly, requirePositiveIntParam('id'), deleteMyFeedback);

// Admin: Manage all feedback entries
router.get('/all', protect, adminOnly, getAllFeedback);
router.delete('/:id', protect, adminOnly, requirePositiveIntParam('id'), deleteFeedback);

export default router;