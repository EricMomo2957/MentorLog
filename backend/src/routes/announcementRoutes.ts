// src/routes/announcementRoutes.ts
import { Router } from 'express';
import { 
    createAnnouncement, 
    getAnnouncements, 
    getPublicAnnouncements,
    deleteAnnouncement,
    updateAnnouncement
} from '../controllers/announcementController';
import { protect, adminOnly } from '../middleware/authMiddleware';
import { createPersistentUpload } from '../utils/fileStorage';
import { requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = Router();

const upload = createPersistentUpload({
    subFolder: 'announcements',
    fileFilter: (_req: any, file: any, cb: any) => {
        if (file.mimetype && file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed!'), false);
        }
    },
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// POST: Admin creates announcement
router.post('/create', protect, adminOnly, upload.single('image'), createAnnouncement);

// GET: Public announcements for visitors & outsiders (no login required)
router.get('/public', getPublicAnnouncements);

// GET: All users (Students & Admins) see the news
router.get('/', getAnnouncements);
router.get('/all', getAnnouncements);

// PUT: Admin updates an existing announcement (handles text and optional new image)
router.put('/update/:id', protect, adminOnly, requirePositiveIntParam('id'), upload.single('image'), updateAnnouncement);

// DELETE: Admin removes an announcement
router.delete('/delete/:id', protect, adminOnly, requirePositiveIntParam('id'), deleteAnnouncement);

export const announcementRouter = router;
