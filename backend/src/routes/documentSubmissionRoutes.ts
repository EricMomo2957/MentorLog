import express from 'express';
import multer from 'multer';
import path from 'path';
import { 
    submitDocument, 
    getMySubmissions,
    getAllSubmissions, 
    updateSubmissionStatus,
    editDocument,     
    deleteDocument    
} from '../controllers/documentSubmissionController';
import { protect, adminOnly } from '../middleware/authMiddleware';
import { createPersistentUpload } from '../utils/fileStorage';
import { requirePositiveIntParam } from '../middleware/validateMiddleware';

const router = express.Router();

const ALLOWED_MIME_TYPES = [
    'image/jpeg', 'image/png', 'image/webp',
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
];

const fileFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const allowedExtensions = /jpeg|jpg|png|webp|pdf|doc|docx|txt/;
    const isExtValid = allowedExtensions.test(path.extname(file.originalname).toLowerCase());
    const isMimeValid = ALLOWED_MIME_TYPES.includes(file.mimetype);

    if (isExtValid && isMimeValid) {
        cb(null, true);
    } else {
        cb(new Error("Security Error: Uploaded file type is not allowed. Only JPG, PNG, WEBP, PDF, DOC, DOCX, and TXT files are permitted."));
    }
};

const upload = createPersistentUpload({
    subFolder: '',
    fileFilter,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB Limit
});

// Student routes (Authenticated)
router.post('/submit', protect, upload.single('document'), submitDocument);
router.get('/my-submissions', protect, getMySubmissions);

// Admin-only management routes
router.get('/all', protect, adminOnly, getAllSubmissions);
router.put('/update/:id', protect, adminOnly, requirePositiveIntParam('id'), updateSubmissionStatus);
router.put('/edit/:id', protect, adminOnly, requirePositiveIntParam('id'), editDocument);
router.delete('/delete/:id', protect, adminOnly, requirePositiveIntParam('id'), deleteDocument);

export default router;
