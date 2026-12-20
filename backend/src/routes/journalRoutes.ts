import express from 'express';
import { 
    submitJournal, 
    getMyJournals, 
    getAllJournals, 
    reviewJournal, 
    deleteJournal 
} from '../controllers/journalController';
import { protect, adminOnly } from '../middleware/authMiddleware';

const router = express.Router();

// Student & authenticated routes
router.post('/submit', protect, submitJournal);
router.get('/my-journals', protect, getMyJournals);
router.delete('/:id', protect, deleteJournal);

// Admin-only management routes
router.get('/all', protect, adminOnly, getAllJournals);
router.put('/:id/review', protect, adminOnly, reviewJournal);
router.put('/review/:id', protect, adminOnly, reviewJournal);

export default router;
