import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../config/db';
import { logAction } from '../utils/logger';

/**
 * GET /api/auth/forgot-password-requests
 * Fetch all student password reset requests for the Admin table
 */
export const getForgotPasswordRequests = async (_req: Request, res: Response) => {
    try {
        const [rows] = await pool.query(`
            SELECT pr.*, u.profile_pic 
            FROM password_resets pr 
            LEFT JOIN users u ON pr.email = u.email 
            ORDER BY pr.status ASC, pr.requested_at DESC
        `);
        res.status(200).json(rows);
    } catch (error) {
        console.error('Fetch Requests Error:', error);
        res.status(500).json({ message: 'Error fetching requests' });
    }
};

/**
 * PUT /api/auth/resolve-password/:id
 * Mark a specific request as resolved, optionally assigning a temporary password directly
 */
export const resolvePasswordRequest = async (req: Request, res: Response) => {
    const { id } = req.params;
    const { temporary_password } = req.body || {};

    try {
        const [ticketRows]: any = await pool.query(
            'SELECT * FROM password_resets WHERE id = ?',
            [id]
        );

        if (!ticketRows || ticketRows.length === 0) {
            return res.status(404).json({ message: 'Request not found' });
        }

        const ticket = ticketRows[0];

        if (temporary_password && String(temporary_password).trim().length >= 6) {
            const hashed = await bcrypt.hash(String(temporary_password).trim(), 10);
            await pool.query('UPDATE users SET password = ? WHERE email = ?', [hashed, ticket.email]);
        }

        await pool.query('UPDATE password_resets SET status = ? WHERE id = ?', ['resolved', id]);

        await logAction(
            (req as any).user?.id || null,
            'UPDATE',
            'Password Recovery',
            temporary_password
                ? `Resolved reset ticket #${id} and set temporary password for ${ticket.email}`
                : `Marked password reset ticket #${id} as resolved for ${ticket.email}`
        );

        res.status(200).json({
            success: true,
            message: temporary_password
                ? 'Temporary password applied and ticket marked resolved.'
                : 'Request marked as resolved.',
        });
    } catch (error) {
        console.error('Resolve Request Error:', error);
        res.status(500).json({ message: 'Error updating request' });
    }
};
