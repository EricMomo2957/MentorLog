import express from 'express';
import { 
    askQuestion, 
    getAllQuestions, 
    getConversation, 
    postReply,
    getQuestionsByStudent,
    deleteQuestion,
    updateReply
} from '../controllers/AskQuestionController';
import { protect, adminOnly } from '../middleware/authMiddleware';
import { requireFields, requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = express.Router();

// Require authentication for all inquiry desk routes
router.use(protect);

// Student & shared conversation routes
router.post('/ask', requireFields(['subject', 'message']), askQuestion);
router.get('/student/:student_id', getQuestionsByStudent);
router.get('/thread/:id', requirePositiveIntParam('id'), getConversation);
router.post('/reply', requireFields(['question_id', 'reply_text']), postReply);
router.delete('/delete/:id', requirePositiveIntParam('id'), deleteQuestion);
router.put('/reply/:id', requirePositiveIntParam('id'), updateReply);

// Admin-only global inbox
router.get('/all', adminOnly, getAllQuestions);

export default router;
