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

const router = express.Router();

// Require authentication for all inquiry desk routes
router.use(protect);

// Student & shared conversation routes
router.post('/ask', askQuestion);
router.get('/student/:student_id', getQuestionsByStudent);
router.get('/thread/:id', getConversation);
router.post('/reply', postReply);
router.delete('/delete/:id', deleteQuestion);
router.put('/reply/:id', updateReply);

// Admin-only global inbox
router.get('/all', adminOnly, getAllQuestions);

export default router;
