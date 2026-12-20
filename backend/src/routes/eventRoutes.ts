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

const router = express.Router();

// Require valid JWT across all calendar endpoints
router.use(protect);

router.get('/user/:userId', getUserEvents);
router.post('/add', addEvent);
router.put('/user/update/:id', updateUserEvent);
router.delete('/user/delete/:id/:userId', deleteUserEvent);

router.get('/', getEvents);
router.put('/:id', updateEvent);
router.delete('/:id', deleteEvent);

export default router;
