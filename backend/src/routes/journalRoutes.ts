import express from 'express';
import { 
    submitJournal, 
    getMyJournals, 
    getAllJournals, 
    reviewJournal, 
    deleteJournal 
} from '../controllers/journalController';
import { protect, adminOnly } from '../middleware/authMiddleware';
import { requireFields, requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = express.Router();

// Student & authenticated routes
router.post('/submit', protect, requireFields(['week_number', 'tasks_completed']), submitJournal);
router.get('/my-journals', protect, getMyJournals);
router.delete('/:id', protect, requirePositiveIntParam('id'), deleteJournal);

// Admin-only management routes
router.get('/all', protect, adminOnly, getAllJournals);
router.put('/:id/review', protect, adminOnly, requirePositiveIntParam('id'), reviewJournal);
router.put('/review/:id', protect, adminOnly, requirePositiveIntParam('id'), reviewJournal);

export default router;
