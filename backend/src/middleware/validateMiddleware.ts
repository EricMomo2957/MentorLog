import { Request, Response, NextFunction } from 'express';

const PASSWORD_LIKE_KEYS = new Set([
    'password',
    'newPassword',
    'new_password',
    'current_password',
    'confirmPassword',
    'signatureData',
    'supervisor_signature',
]);

/**
 * Middleware factory to enforce required non-empty fields in req.body
 */
export const requireFields = (fields: string[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const body = req.body || {};
        const missing = fields.filter((field) => {
            const val = body[field];
            if (typeof val === 'string') return val.trim().length === 0;
            return val === undefined || val === null || val === '';
        });

        if (missing.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Missing required field(s): ${missing.join(', ')}`,
                missingFields: missing,
            });
        }
        return next();
    };
};

/**
 * Middleware factory to validate numeric route params (e.g., :id, :studentId)
 */
export const requirePositiveIntParam = (paramName: string = 'id') => {
    return (req: Request, res: Response, next: NextFunction) => {
        const raw = req.params?.[paramName];
        const parsed = Number(raw);
        if (!raw || !Number.isInteger(parsed) || parsed <= 0) {
            return res.status(400).json({
                success: false,
                message: `Invalid numeric parameter: ${paramName}`,
            });
        }
        return next();
    };
};

/**
 * Middleware to trim non-password string inputs in req.body safely
 */
export const sanitizeInputs = (req: Request, _res: Response, next: NextFunction) => {
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
        Object.keys(req.body).forEach((key) => {
            if (!PASSWORD_LIKE_KEYS.has(key) && typeof req.body[key] === 'string') {
                req.body[key] = req.body[key].trim();
            }
        });
    }
    next();
};

/**
 * Honeypot spam-protection middleware — rejects automated bots that blindly
 * populate hidden trap fields (website, company_url, hp_field).
 */
export const rejectHoneypotSpam = (req: Request, res: Response, next: NextFunction) => {
    const body = req.body;
    if (body && typeof body === 'object') {
        const trapValue = body.website || body.company_url || body.hp_field;
        if (typeof trapValue === 'string' && trapValue.trim().length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request detected.',
            });
        }
    }
    return next();
};

/**
 * Lightweight request latency monitor — logs slow API requests (> 2000ms) for Render/Neon diagnostics
 */
export const requestLatencyLogger = (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
        const durationMs = Date.now() - start;
        if (durationMs >= 2000) {
            console.warn(`🐢 [Slow API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms)`);
        }
    });
    next();
};
