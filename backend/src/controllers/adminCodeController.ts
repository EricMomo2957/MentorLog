import { Request, Response } from 'express';
import db from '../config/db';
import crypto from 'crypto';
import { logAction } from '../utils/logger';

const generateRandomCode = (): string => {
    const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `ADM-${randomHex}`;
};

export const getAdminCodes = async (_req: Request, res: Response) => {
    try {
        const [rows] = await db.execute(`
            SELECT ac.*, u.full_name as created_by_name
            FROM admin_codes ac
            LEFT JOIN users u ON ac.created_by = u.id
            ORDER BY ac.created_at DESC
        `);
        return res.status(200).json(rows);
    } catch (error) {
        console.error('Fetch Codes Error:', error);
        return res.status(500).json({ message: 'Error fetching codes' });
    }
};

/**
 * POST: Create 1 to 10 unique admin registration codes
 */
export const createAdminCode = async (req: Request, res: Response) => {
    const adminId = (req as any).user?.id;
    const requestedCount = Math.min(10, Math.max(1, Number(req.body?.count) || 1));

    if (!adminId) {
        return res.status(401).json({ message: 'Unauthorized: Admin ID missing' });
    }

    try {
        const createdCodes: string[] = [];
        for (let i = 0; i < requestedCount; i++) {
            const newCode = generateRandomCode();
            await db.execute(
                'INSERT INTO admin_codes (code, is_used, created_by) VALUES (?, ?, ?)',
                [newCode, false, adminId]
            );
            createdCodes.push(newCode);
        }

        await logAction(
            adminId,
            'CREATE',
            'Admin Codes',
            `Generated ${createdCodes.length} admin reference code(s)`
        );

        return res.status(201).json({
            success: true,
            message: `${createdCodes.length} code(s) generated successfully`,
            code: createdCodes[0],
            codes: createdCodes,
        });
    } catch (error) {
        console.error('DATABASE ERROR:', error);
        return res.status(500).json({ message: 'Error generating code' });
    }
};

export const deleteAdminCode = async (req: Request, res: Response) => {
    const { id } = req.params;
    try {
        const [result]: any = await db.execute('DELETE FROM admin_codes WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Code not found' });
        }
        return res.status(200).json({ success: true, message: 'Code deleted successfully' });
    } catch (error) {
        console.error('Delete Code Error:', error);
        return res.status(500).json({ message: 'Error deleting code' });
    }
};
