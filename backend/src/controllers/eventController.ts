// backend/src/controllers/eventController.ts
import { Response } from 'express';
import db from '../config/db';
import { AuthRequest } from '../middleware/authMiddleware';

/**
 * POST: Create a new event (strictly bound to JWT user unless admin assigns to another user)
 */
export const addEvent = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { title, description, location, start_time, end_time } = req.body;
    const targetUserId =
        authUser.role === 'admin' && req.body.user_id
            ? Number(req.body.user_id)
            : Number(authUser.id);

    if (!title?.trim()) {
        return res.status(400).json({ success: false, message: 'Missing event title' });
    }

    try {
        const query = `
            INSERT INTO events (user_id, title, description, location, start_time, end_time) 
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        await db.execute(query, [
            targetUserId,
            title.trim(),
            description || '',
            location || '',
            start_time,
            end_time || start_time,
        ] as any);

        return res.status(201).json({ success: true, message: 'Event created' });
    } catch (error) {
        console.error('Database Error (Add):', error);
        return res.status(500).json({ success: false, error: 'Internal Server Error' });
    }
};

/**
 * GET: Fetch events strictly for the logged-in user (or requested user if admin)
 */
export const getEvents = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const targetUserId =
        authUser.role === 'admin' && req.query.user_id
            ? Number(req.query.user_id)
            : Number(authUser.id);

    try {
        const query = 'SELECT * FROM events WHERE user_id = ? ORDER BY start_time ASC';
        const [rows] = await db.execute(query, [targetUserId] as any);
        return res.status(200).json(rows);
    } catch (error) {
        console.error('Fetch Error:', error);
        return res.status(500).json({ success: false, error: 'Failed to fetch events' });
    }
};

/**
 * PUT: Update an existing event (enforces JWT ownership for non-admins)
 */
export const updateEvent = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { id } = req.params;
    const { title, description, location, start_time, end_time } = req.body;

    try {
        const [result]: any =
            authUser.role === 'admin'
                ? await db.execute(
                    `UPDATE events SET title = ?, description = ?, location = ?, start_time = ?, end_time = ? WHERE id = ?`,
                    [title, description || '', location || '', start_time, end_time || start_time, id] as any
                )
                : await db.execute(
                    `UPDATE events SET title = ?, description = ?, location = ?, start_time = ?, end_time = ? WHERE id = ? AND user_id = ?`,
                    [title, description || '', location || '', start_time, end_time || start_time, id, authUser.id] as any
                );

        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Not found or permission denied' });
        }
        return res.status(200).json({ success: true, message: 'Updated successfully' });
    } catch (error) {
        console.error('Update Error:', error);
        return res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
};

/**
 * DELETE: Remove an event (enforces JWT ownership for non-admins)
 */
export const deleteEvent = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { id } = req.params;

    try {
        const [result]: any =
            authUser.role === 'admin'
                ? await db.execute('DELETE FROM events WHERE id = ?', [id])
                : await db.execute('DELETE FROM events WHERE id = ? AND user_id = ?', [id, authUser.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Event not found or unauthorized' });
        }

        return res.status(200).json({ success: true, message: 'Deleted successfully' });
    } catch (error: unknown) {
        console.error('Delete Error:', error);
        return res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
};

/**
 * GET: Fetch events for a specific user (non-admins restricted strictly to their own JWT user ID)
 */
export const getUserEvents = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const targetUserId =
        authUser.role === 'admin' && req.params.userId
            ? Number(req.params.userId)
            : Number(authUser.id);

    try {
        const [rows] = await db.execute('SELECT * FROM events WHERE user_id = ? ORDER BY start_time ASC', [targetUserId]);
        return res.status(200).json(rows);
    } catch (error: any) {
        console.error('Fetch User Events Error:', error);
        return res.status(500).json({ success: false, error: error.message || 'Failed to fetch user events' });
    }
};

/**
 * PUT: Update a specific student's event (JWT owner check enforced)
 */
export const updateUserEvent = async (req: AuthRequest, res: Response) => {
    return updateEvent(req, res);
};

/**
 * DELETE: Remove a specific student's event (JWT owner check enforced)
 */
export const deleteUserEvent = async (req: AuthRequest, res: Response) => {
    return deleteEvent(req, res);
};
