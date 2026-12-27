import { Response } from 'express';
import db from '../config/db';
import { AuthRequest } from '../middleware/authMiddleware';
import { createNotification, notifyAdmins } from './notificationController';

export const getAllQuestions = async (_req: AuthRequest, res: Response) => {
    try {
        const [rows] = await db.execute(`
            SELECT q.*, u.full_name as student_name, u.profile_pic 
            FROM intern_questions q
            JOIN users u ON q.student_id = u.id
            ORDER BY q.created_at DESC
        `);
        res.status(200).json(rows);
    } catch (_error: unknown) {
        res.status(500).json({ message: 'Error fetching questions' });
    }
};

export const getConversation = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ message: 'Unauthorized' });

    try {
        // Verify ownership unless user is an admin
        if (authUser.role !== 'admin') {
            const [qRows]: any = await db.execute(
                'SELECT student_id FROM intern_questions WHERE id = ? LIMIT 1',
                [id]
            );
            if (!qRows || qRows.length === 0) {
                return res.status(404).json({ message: 'Inquiry thread not found' });
            }
            if (Number(qRows[0].student_id) !== Number(authUser.id)) {
                return res.status(403).json({ message: 'Access denied: You can only view your own inquiry threads.' });
            }
        }

        const [replies] = await db.execute(
            `SELECT r.*, u.full_name as sender_name, u.profile_pic as sender_profile_pic 
             FROM question_replies r 
             LEFT JOIN users u ON r.sender_id = u.id 
             WHERE r.question_id = ? 
             ORDER BY r.created_at ASC`,
            [id]
        );
        return res.status(200).json(replies);
    } catch (_error: unknown) {
        return res.status(500).json({ message: 'Error fetching conversation' });
    }
};

export const askQuestion = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ message: 'Unauthorized' });

    const { subject, message } = req.body;
    // Always use authenticated user ID for students to prevent IDOR spoofing
    const studentId =
        authUser.role === 'admin' && req.body.student_id
            ? Number(req.body.student_id)
            : Number(authUser.id);

    if (!subject?.trim() || !message?.trim()) {
        return res.status(400).json({ message: 'Subject and message are required.' });
    }

    try {
        await db.execute(
            `INSERT INTO intern_questions (student_id, subject, message, status) VALUES (?, ?, ?, 'pending')`,
            [studentId, subject.trim(), message.trim()]
        );

        const [uRows]: any = await db.execute('SELECT full_name FROM users WHERE id = ?', [studentId]);
        const sName = (uRows && uRows[0]?.full_name) || 'An OJT Student';
        await notifyAdmins('New Student Inquiry', `${sName} sent a question: "${subject.trim()}"`, 'info');

        return res.status(201).json({ success: true, message: 'Question submitted successfully' });
    } catch (error: unknown) {
        console.error(error);
        return res.status(500).json({ message: 'Error submitting question' });
    }
};

// Unified Reply Function — strictly derives sender_id and sender_role from verified JWT
export const postReply = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ message: 'Unauthorized' });

    const { question_id, reply_text } = req.body;
    if (!question_id || !reply_text?.trim()) {
        return res.status(400).json({ message: 'Missing required fields' });
    }

    const senderId = Number(authUser.id);
    const senderRole = authUser.role === 'admin' ? 'admin' : 'intern';

    try {
        const [qRows]: any = await db.execute(
            'SELECT q.student_id, q.subject, u.full_name FROM intern_questions q JOIN users u ON q.student_id = u.id WHERE q.id = ? LIMIT 1',
            [question_id]
        );
        if (!qRows || qRows.length === 0) {
            return res.status(404).json({ message: 'Inquiry thread not found.' });
        }

        // Prevent a student from replying to another student's inquiry thread
        if (senderRole !== 'admin' && Number(qRows[0].student_id) !== senderId) {
            return res.status(403).json({ message: 'Access denied: Cannot reply to another student inquiry.' });
        }

        await db.execute(
            `INSERT INTO question_replies (question_id, sender_id, sender_role, reply_text) VALUES (?, ?, ?, ?)`,
            [question_id, senderId, senderRole, reply_text.trim()]
        );

        const newStatus = senderRole === 'intern' ? 'pending' : 'replied';
        await db.execute(
            `UPDATE intern_questions SET status = ? WHERE id = ?`,
            [newStatus, question_id]
        );

        if (senderRole === 'intern') {
            const sName = qRows[0].full_name || 'An OJT Student';
            const subj = qRows[0].subject || 'Inquiry';
            await notifyAdmins('New Reply from Student', `${sName} replied on thread: "${subj}"`, 'info');
        } else {
            await createNotification(
                qRows[0].student_id,
                'New Reply from Admin',
                `An admin replied to your question: "${qRows[0].subject}"`,
                'info'
            );
        }

        return res.status(200).json({ success: true });
    } catch (error: unknown) {
        const err = error as Error;
        console.error('Reply Error:', err.message);
        return res.status(500).json({ message: 'Reply failed', error: err.message });
    }
};

export const getQuestionsByStudent = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ message: 'Unauthorized' });

    // Non-admins can ONLY fetch their own questions
    const targetStudentId =
        authUser.role === 'admin' && req.params.student_id
            ? Number(req.params.student_id)
            : Number(authUser.id);

    try {
        const [rows] = await db.execute(
            `SELECT q.*, u.full_name as student_name, u.profile_pic 
             FROM intern_questions q
             JOIN users u ON q.student_id = u.id
             WHERE q.student_id = ? 
             ORDER BY q.created_at DESC`,
            [targetStudentId]
        );
        return res.status(200).json(rows);
    } catch (error: unknown) {
        const err = error as Error;
        console.error('Database Error:', err.message);
        return res.status(500).json({ message: 'Server Error' });
    }
};

export const deleteQuestion = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ message: 'Unauthorized' });

    const { id } = req.params;
    try {
        if (authUser.role !== 'admin') {
            const [qRows]: any = await db.execute(
                'SELECT student_id FROM intern_questions WHERE id = ? LIMIT 1',
                [id]
            );
            if (!qRows || qRows.length === 0) {
                return res.status(404).json({ message: 'Inquiry not found.' });
            }
            if (Number(qRows[0].student_id) !== Number(authUser.id)) {
                return res.status(403).json({ message: 'Access denied: Cannot delete another student inquiry.' });
            }
        }

        await db.execute(`DELETE FROM question_replies WHERE question_id = ?`, [id]);
        await db.execute(`DELETE FROM intern_questions WHERE id = ?`, [id]);

        return res.status(200).json({ success: true, message: 'Deleted successfully' });
    } catch (error: unknown) {
        const err = error as Error;
        console.error('Delete Error:', err.message);
        return res.status(500).json({ message: 'Server Error during deletion' });
    }
};

export const updateReply = async (req: AuthRequest, res: Response) => {
    const authUser = req.user;
    if (!authUser) return res.status(401).json({ message: 'Unauthorized' });

    const { id } = req.params;
    const { reply_text } = req.body;

    try {
        if (!reply_text?.trim()) {
            return res.status(400).json({ message: 'Reply text is required' });
        }

        const [result]: any =
            authUser.role === 'admin'
                ? await db.execute(`UPDATE question_replies SET reply_text = ? WHERE id = ?`, [reply_text.trim(), id])
                : await db.execute(
                    `UPDATE question_replies SET reply_text = ? WHERE id = ? AND sender_id = ?`,
                    [reply_text.trim(), id, authUser.id]
                );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Reply not found or permission denied' });
        }

        return res.status(200).json({ success: true, message: 'Reply updated' });
    } catch (error: unknown) {
        const err = error as Error;
        console.error('Update Error:', err.message);
        return res.status(500).json({ message: 'Server Error during update' });
    }
};
