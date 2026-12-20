import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';
import db from '../config/db';

const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

interface PersistentUploadOptions {
    subFolder?: string;
    filePrefix?: string;
    fileFilter?: multer.Options['fileFilter'];
    limits?: multer.Options['limits'];
}

/**
 * Generates a clean, URL-safe unique filename preserving the original extension.
 */
const buildSafeFilename = (originalName: string, prefix?: string): string => {
    const ext = path.extname(originalName || '').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    return prefix ? `${prefix}_${uniqueSuffix}${ext}` : `${uniqueSuffix}${ext}`;
};

/**
 * Normalizes any "/uploads/..." URL or relative path into a clean storage_key (e.g. "profiles/123.jpg").
 */
export const normalizeStorageKey = (inputPath: string): string => {
    const cleaned = inputPath
        .replace(/\\/g, '/')
        .replace(/^\/+/, '')
        .replace(/^uploads\/+/i, '')
        .replace(/\.\./g, '');
    return cleaned.replace(/^\/+/, '');
};

/**
 * Best-effort local disk cache write (speeds up repeat reads while the Render instance stays warm).
 */
const writeLocalCache = (storageKey: string, buffer: Buffer): string => {
    const fullDiskPath = path.resolve(UPLOADS_ROOT, storageKey);
    try {
        const dir = path.dirname(fullDiskPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(fullDiskPath, buffer);
    } catch {
        // Ephemeral or read-only filesystems are fine because the file lives in PostgreSQL.
    }
    return fullDiskPath;
};

/**
 * Persists an uploaded file buffer into PostgreSQL/MySQL `stored_files` so uploads survive
 * Render restarts & redeploys permanently.
 */
export const saveFileToDatabase = async (
    storageKey: string,
    originalName: string,
    mimeType: string,
    buffer: Buffer
): Promise<void> => {
    const base64Data = buffer.toString('base64');
    const sizeBytes = buffer.length;

    const [existing]: any = await db.execute(
        'SELECT id FROM stored_files WHERE storage_key = ? LIMIT 1',
        [storageKey]
    );

    if (existing && existing.length > 0) {
        await db.execute(
            'UPDATE stored_files SET original_name = ?, mime_type = ?, size_bytes = ?, data_base64 = ? WHERE storage_key = ?',
            [originalName, mimeType, sizeBytes, base64Data, storageKey]
        );
    } else {
        await db.execute(
            'INSERT INTO stored_files (storage_key, original_name, mime_type, size_bytes, data_base64) VALUES (?, ?, ?, ?, ?)',
            [storageKey, originalName, mimeType, sizeBytes, base64Data]
        );
    }
};

/**
 * Removes a file from both the database `stored_files` table and local disk cache.
 */
export const deleteStoredFile = async (urlOrPath?: string | null): Promise<void> => {
    if (!urlOrPath) return;
    const storageKey = normalizeStorageKey(urlOrPath);
    if (!storageKey) return;

    try {
        await db.execute('DELETE FROM stored_files WHERE storage_key = ?', [storageKey]);
    } catch (err) {
        console.warn('Could not delete stored file from DB:', err);
    }

    try {
        const fullDiskPath = path.resolve(UPLOADS_ROOT, storageKey);
        if (fullDiskPath.startsWith(UPLOADS_ROOT) && fs.existsSync(fullDiskPath)) {
            fs.unlinkSync(fullDiskPath);
        }
    } catch {
        // Ignore local disk cleanup errors
    }
};

/**
 * Factory for Multer middleware that stores uploaded files in memory first, persists them to
 * PostgreSQL/MySQL `stored_files`, caches them to local disk, and populates `req.file.filename`
 * and `req.file.path` identically to diskStorage so existing controllers work seamlessly.
 */
export const createPersistentUpload = (options: PersistentUploadOptions = {}) => {
    const subFolder = (options.subFolder || '').replace(/^\/+|\/+$/g, '');
    const upload = multer({
        storage: multer.memoryStorage(),
        fileFilter: options.fileFilter,
        limits: options.limits || { fileSize: 10 * 1024 * 1024 },
    });

    const single = (fieldName: string) => {
        const multerMiddleware = upload.single(fieldName);
        return (req: Request, res: Response, next: NextFunction) => {
            multerMiddleware(req, res, async (err: any) => {
                if (err) {
                    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
                    return res.status(status).json({
                        success: false,
                        message: err.message || 'File upload failed.',
                    });
                }

                const file = (req as any).file as Express.Multer.File | undefined;
                if (!file || !file.buffer) {
                    return next();
                }

                try {
                    const filename = buildSafeFilename(file.originalname, options.filePrefix);
                    const storageKey = subFolder ? `${subFolder}/${filename}` : filename;

                    await saveFileToDatabase(
                        storageKey,
                        file.originalname || filename,
                        file.mimetype || 'application/octet-stream',
                        file.buffer
                    );

                    // Best-effort local cache + compatible fields for existing controllers
                    writeLocalCache(storageKey, file.buffer);
                    file.filename = filename;
                    file.path = subFolder ? `uploads/${storageKey}` : `uploads/${filename}`;
                    (file as any).storageKey = storageKey;

                    return next();
                } catch (saveErr) {
                    console.error('Persistent File Storage Error:', saveErr);
                    return res.status(500).json({
                        success: false,
                        message: 'Failed to save uploaded file persistently.',
                    });
                }
            });
        };
    };

    return { single };
};

/**
 * Express middleware mounted on `/uploads` before `express.static`.
 * Serves from local disk when present, and automatically restores & streams from PostgreSQL
 * `stored_files` after Render restarts or fresh container deploys.
 */
export const servePersistentUploads = async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
    }

    const decodedPath = decodeURIComponent(req.path || '');
    const storageKey = normalizeStorageKey(decodedPath);
    if (!storageKey) return next();

    const localDiskPath = path.resolve(UPLOADS_ROOT, storageKey);
    if (localDiskPath.startsWith(UPLOADS_ROOT) && fs.existsSync(localDiskPath) && fs.statSync(localDiskPath).isFile()) {
        return next(); // Fast path: let express.static serve the cached local file
    }

    try {
        const [rows]: any = await db.execute(
            'SELECT mime_type, original_name, data_base64 FROM stored_files WHERE storage_key = ? LIMIT 1',
            [storageKey]
        );

        if (!rows || rows.length === 0) {
            return next();
        }

        const record = rows[0];
        const buffer = Buffer.from(record.data_base64, 'base64');

        // Re-hydrate local cache so repeat hits stay fast while instance is warm
        writeLocalCache(storageKey, buffer);

        res.setHeader('Content-Type', record.mime_type || 'application/octet-stream');
        res.setHeader('Content-Length', buffer.length);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        if (record.original_name) {
            const safeHeaderName = String(record.original_name).replace(/["\r\n]/g, '');
            res.setHeader('Content-Disposition', `inline; filename="${safeHeaderName}"`);
        }

        return res.status(200).send(buffer);
    } catch (err) {
        console.error('Serve Persistent Upload Error:', err);
        return next();
    }
};
