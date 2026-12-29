import { Router } from 'express';
import { getMyNotifications, markAsRead, markAllAsRead } from '../controllers/notificationController';
import { protect } from '../middleware/authMiddleware';
import { requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = Router();

router.use(protect);

router.get('/', getMyNotifications);
router.put('/read-all', markAllAsRead);
router.put('/:id/read', requirePositiveIntParam('id'), markAsRead);

export default router;
