import { Router } from 'express';
import path from 'path';
import { 
    submitTask, 
    getMyTasks, 
    getAllTasks, 
    getTasks,
    assignTask,
    updateTask,
    updateTaskStatus,
    deleteTask,
    verifyTaskDeliverable
} from '../controllers/taskController';
import { verifyToken, adminOnly } from '../middleware/authMiddleware';
import { createPersistentUpload } from '../utils/fileStorage';
import { requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = Router();

const ALLOWED_TASK_MIME_TYPES = [
    'image/jpeg', 'image/png', 'image/webp',
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain', 'application/zip', 'application/x-zip-compressed'
];

const upload = createPersistentUpload({
    subFolder: 'tasks',
    fileFilter: (_req: any, file: any, cb: any) => {
        const allowedExts = /jpeg|jpg|png|webp|pdf|doc|docx|txt|zip/;
        const isExtValid = allowedExts.test(path.extname(file.originalname).toLowerCase());
        const isMimeValid = ALLOWED_TASK_MIME_TYPES.includes(file.mimetype);

        if (isExtValid && isMimeValid) {
            cb(null, true);
        } else {
            cb(new Error('Security Block: Invalid file type for task attachment. Only images, documents, and ZIP archives are allowed.'));
        }
    },
    limits: { fileSize: 25 * 1024 * 1024 } // 25MB limit
});

router.use(verifyToken);

// --- Student Routes ---
router.post('/submit', submitTask);
router.get('/my-tasks', getMyTasks);
router.put('/status', upload.single('proof_file'), updateTaskStatus);
router.put('/:id/status', requirePositiveIntParam('id'), upload.single('proof_file'), updateTaskStatus);

// --- Admin/Mentor Routes ---
router.put('/:id/verify', adminOnly, requirePositiveIntParam('id'), verifyTaskDeliverable);
router.post('/assign', adminOnly, upload.single('attachment'), assignTask);
router.get('/all', adminOnly, getAllTasks);
router.put('/:id', adminOnly, requirePositiveIntParam('id'), upload.single('attachment'), updateTask);
router.delete('/:id', adminOnly, requirePositiveIntParam('id'), deleteTask);

// --- General/Utility ---
router.get('/', getTasks);

export default router;
