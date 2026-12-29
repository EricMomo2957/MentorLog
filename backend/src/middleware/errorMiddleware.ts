import { Request, Response, NextFunction } from 'express';

/**
 * Global Express JSON Error Handler
 * Ensures Multer errors, malformed JSON, CORS violations, and unexpected runtime errors
 * always return consistent JSON payloads without leaking raw HTML stack traces.
 */
export const globalErrorHandler = (
    err: any,
    _req: Request,
    res: Response,
    _next: NextFunction
) => {
    if (res.headersSent) return;

    // Malformed JSON payload from express.json()
    if (err instanceof SyntaxError && 'body' in err) {
        return res.status(400).json({
            success: false,
            message: 'Invalid JSON request payload.',
        });
    }

    // Multer file size / upload errors
    if (err?.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
            success: false,
            message: 'Uploaded file exceeds the maximum allowed size limit.',
        });
    }

    // CORS policy rejection
    if (typeof err?.message === 'string' && err.message.startsWith('CORS policy violation')) {
        return res.status(403).json({
            success: false,
            message: err.message,
        });
    }

    const statusCode = Number(err?.status || err?.statusCode) || 500;
    const isProd = process.env.NODE_ENV === 'production';

    console.error(`❌ [API Error ${statusCode}]:`, err?.message || err);

    return res.status(statusCode).json({
        success: false,
        message:
            statusCode >= 500 && isProd
                ? 'An unexpected server error occurred. Please try again.'
                : err?.message || 'Internal Server Error',
    });
};
