import express from 'express';
import { 
    addEvent, 
    getEvents, 
    updateEvent, 
    deleteEvent,
    getUserEvents,
    updateUserEvent,
    deleteUserEvent
} from '../controllers/eventController';
import { protect } from '../middleware/authMiddleware';
import { requireFields, requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = express.Router();

// Require valid JWT across all calendar endpoints
router.use(protect);

router.get('/user/:userId', getUserEvents);
router.post('/add', requireFields(['title']), addEvent);
router.put('/user/update/:id', requirePositiveIntParam('id'), updateUserEvent);
router.delete('/user/delete/:id/:userId', requirePositiveIntParam('id'), deleteUserEvent);

router.get('/', getEvents);
router.put('/:id', requirePositiveIntParam('id'), updateEvent);
router.delete('/:id', requirePositiveIntParam('id'), deleteEvent);

export default router;
