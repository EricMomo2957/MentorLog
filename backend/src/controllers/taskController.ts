import { Request, Response } from 'express';
import pool from '../config/db';
import { logAction } from '../utils/logger';
import { createNotification, notifyAdmins } from './notificationController';
import { parseStudentPreferences } from '../utils/studentPreferences';
import { sendNotificationEmail } from '../utils/mailer';
import fs from 'fs';
import path from 'path';

interface AuthRequest extends Request {
    user?: {
        id: number;
        role: string;
        full_name?: string;
    };
}

const getManilaTodayYmd = (): string => {
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Manila',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(new Date());
        const p: Record<string, string> = {};
        parts.forEach((pt) => { p[pt.type] = pt.value; });
        return `${p.year}-${p.month}-${p.day}`;
    } catch {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
};

const getMondayOfWeekYmd = (ymd: string): string => {
    const d = new Date(`${ymd}T12:00:00Z`);
    const dow = d.getUTCDay(); // 0=Sun..6=Sat
    const diff = dow === 0 ? -6 : 1 - dow;
    d.setUTCDate(d.getUTCDate() + diff);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

/**
 * Pure helper: determines whether a recurring routine task ('daily' | 'weekly')
 * should automatically roll over back to 'Pending' for the current Manila day/week.
 */
export const shouldResetRecurringTask = (
    recurrence: string | null | undefined,
    status: string | null | undefined,
    lastCompletedDate: string | null | undefined,
    todayYmd: string
): boolean => {
    const rec = String(recurrence || 'none').toLowerCase();
    if (rec !== 'daily' && rec !== 'weekly') return false;
    if (String(status || '') !== 'Completed') return false;
    if (!lastCompletedDate) return true;
    const cleanLast = String(lastCompletedDate).split('T')[0];
    if (rec === 'daily') {
        return cleanLast < todayYmd;
    }
    // weekly: reset once a new ISO week (Monday) begins
    return getMondayOfWeekYmd(cleanLast) < getMondayOfWeekYmd(todayYmd);
};

const resetDueRecurringTasks = async (userId?: number) => {
    try {
        const todayYmd = getManilaTodayYmd();
        const [rows]: any = userId
            ? await pool.query(
                `SELECT id, recurrence, status, last_completed_date FROM tasks WHERE user_id = ? AND recurrence IN ('daily', 'weekly') AND status = 'Completed'`,
                [userId]
            )
            : await pool.query(
                `SELECT id, recurrence, status, last_completed_date FROM tasks WHERE recurrence IN ('daily', 'weekly') AND status = 'Completed'`
            );

        for (const r of rows || []) {
            if (shouldResetRecurringTask(r.recurrence, r.status, r.last_completed_date, todayYmd)) {
                await pool.query(
                    `UPDATE tasks SET status = 'Pending', verified_by_mentor = FALSE WHERE id = ?`,
                    [r.id]
                );
            }
        }
    } catch {
        // Non-blocking if column isn't migrated yet
    }
};

/**
 * 1. Submit a Task Report (Self-submission by Student)
 */
export const submitTask = async (req: AuthRequest, res: Response) => {
    const { task_description, title } = req.body;
    const userId = req.user?.id;

    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    try {
        await pool.query(
            'INSERT INTO tasks (user_id, title, task_description, status, due_date) VALUES (?, ?, ?, "Pending", CURDATE())',
            [userId, title || 'Daily Task Report', task_description]
        );

        await logAction(userId, 'CREATE', 'Task Directives', `Submitted daily task report: ${title || 'Daily Task Report'}`);

        res.status(201).json({ message: 'Task report submitted successfully!' });
    } catch (error) {
        console.error("Error in submitTask:", error);
        res.status(500).json({ message: 'Error submitting task report.' });
    }
};

/**
 * 2. Get Tasks for the Logged-in Student (Personal View)
 */
export const getMyTasks = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;

    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    try {
        await resetDueRecurringTasks(userId);
        const [rows] = await pool.query(
            'SELECT * FROM tasks WHERE user_id = ? ORDER BY due_date DESC',
            [userId]
        );
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error in getMyTasks:", error);
        res.status(500).json({ message: 'Error fetching your tasks.' });
    }
};

/**
 * 3. Get All Tasks (Admin/Mentor View)
 */
export const getAllTasks = async (req: Request, res: Response) => {
    try {
        await resetDueRecurringTasks();
        const [rows] = await pool.query(`
            SELECT 
                t.id, 
                t.user_id,
                t.title,
                t.task_description, 
                t.status,
                t.due_date, 
                t.attachment_url,
                t.attachment_name,
                t.proof_link,
                t.proof_file_url,
                t.submission_notes,
                t.verified_by_mentor,
                COALESCE(t.recurrence, 'none') as recurrence,
                t.last_completed_date,
                u.full_name as student_name,
                u.profile_pic 
            FROM tasks t
            LEFT JOIN users u ON t.user_id = u.id
            ORDER BY t.id DESC
        `);
        
        res.status(200).json({
            success: true,
            data: rows
        });
    } catch (error) {
        try {
            const [fallbackRows] = await pool.query(`
                SELECT 
                    t.id, 
                    t.user_id,
                    t.title,
                    t.task_description, 
                    t.status,
                    t.due_date, 
                    u.full_name as student_name,
                    u.profile_pic 
                FROM tasks t
                LEFT JOIN users u ON t.user_id = u.id
                ORDER BY t.id DESC
            `);
            res.status(200).json({ success: true, data: fallbackRows });
        } catch (innerErr) {
            console.error("Error in getAllTasks:", error);
            res.status(200).json({ success: true, data: [] });
        }
    }
};

/**
 * 4. General Task Fetching
 */
export const getTasks = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;
    
    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    try {
        const [rows] = await pool.query(
            'SELECT * FROM tasks WHERE user_id = ? ORDER BY id DESC',
            [userId]
        );
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error in getTasks:", error);
        res.status(500).json({ message: 'Error fetching tasks.' });
    }
};

/**
 * 5. Admin Assigns a Task to a Specific Student (Supports Photo & Document Attachment)
 */
export const assignTask = async (req: AuthRequest, res: Response) => {
    const { student_id, user_id, title, task_description, due_date, recurrence } = req.body;
    const targetUserId = student_id || user_id;
    const normalizedRecurrence = ['daily', 'weekly'].includes(String(recurrence || '').toLowerCase())
        ? String(recurrence).toLowerCase()
        : 'none';

    const attachmentUrl = req.file ? `/uploads/tasks/${req.file.filename}` : null;
    const attachmentName = req.file ? req.file.originalname : null;

    if (!targetUserId || (!title && !task_description)) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(400).json({ success: false, message: 'Student ID and Task details are required.' });
    }

    try {
        await pool.query(
            'INSERT INTO tasks (user_id, title, task_description, status, due_date, attachment_url, attachment_name, recurrence) VALUES (?, ?, ?, "Pending", ?, ?, ?, ?)',
            [targetUserId, title || 'New Assignment', task_description || '', due_date || new Date(), attachmentUrl, attachmentName, normalizedRecurrence]
        );

        const [targetRows]: any = await pool.query(
            'SELECT full_name, email, student_preferences FROM users WHERE id = ? LIMIT 1',
            [targetUserId]
        );
        const targetStudent = targetRows?.[0];
        const studentPrefs = parseStudentPreferences(targetStudent?.student_preferences);

        if (studentPrefs.emailAlertsTask) {
            const notifTitle =
                normalizedRecurrence !== 'none'
                    ? `New ${normalizedRecurrence === 'daily' ? 'Daily' : 'Weekly'} Routine Task`
                    : 'New OJT Task Assigned';
            const notifBody = `You have been assigned a new ${normalizedRecurrence !== 'none' ? `${normalizedRecurrence} routine ` : ''}task: "${title || 'New Assignment'}".`;

            await createNotification(targetUserId, notifTitle, notifBody, 'info');

            if (targetStudent?.email) {
                sendNotificationEmail({
                    to: targetStudent.email,
                    recipientName: targetStudent.full_name || 'Student Intern',
                    subject: `MentorLog: ${notifTitle}`,
                    heading: notifTitle,
                    bodyHtml: `<p>${notifBody}</p>${task_description ? `<p style="color:#475569">${String(task_description).slice(0, 320)}</p>` : ''}`,
                }).catch(() => {});
            }
        }

        await logAction(req.user?.id || null, 'CREATE', 'Task Directives', `Assigned ${normalizedRecurrence !== 'none' ? `${normalizedRecurrence} routine ` : ''}task "${title || 'New Assignment'}" to student ID #${targetUserId}`);

        res.status(201).json({ success: true, message: 'Task assigned to student successfully!' });
    } catch (error) {
        console.error("Error in assignTask:", error);
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(500).json({ success: false, message: 'Error assigning task.' });
    }
};

/**
 * 6. Update Task (Admin/Mentor, Supports Updating Attachments)
 */
export const updateTask = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { title, task_description, due_date, status, user_id, student_id, recurrence } = req.body;
    const rawUserId = user_id || student_id;
    const targetUserId = rawUserId && !isNaN(Number(rawUserId)) ? Number(rawUserId) : null;
    const normalizedRecurrence = ['daily', 'weekly'].includes(String(recurrence || '').toLowerCase())
        ? String(recurrence).toLowerCase()
        : 'none';

    try {
        let attachmentUrl = null;
        let attachmentName = null;

        if (req.file) {
            attachmentUrl = `/uploads/tasks/${req.file.filename}`;
            attachmentName = req.file.originalname;
        }

        if (req.file) {
            if (targetUserId) {
                await pool.query(
                    'UPDATE tasks SET title = ?, task_description = ?, due_date = ?, status = ?, recurrence = ?, user_id = ?, attachment_url = ?, attachment_name = ? WHERE id = ?',
                    [title, task_description, due_date, status || 'Pending', normalizedRecurrence, targetUserId, attachmentUrl, attachmentName, id]
                );
            } else {
                await pool.query(
                    'UPDATE tasks SET title = ?, task_description = ?, due_date = ?, status = ?, recurrence = ?, attachment_url = ?, attachment_name = ? WHERE id = ?',
                    [title, task_description, due_date, status || 'Pending', normalizedRecurrence, attachmentUrl, attachmentName, id]
                );
            }
        } else {
            if (targetUserId) {
                await pool.query(
                    'UPDATE tasks SET title = ?, task_description = ?, due_date = ?, status = ?, recurrence = ?, user_id = ? WHERE id = ?',
                    [title, task_description, due_date, status || 'Pending', normalizedRecurrence, targetUserId, id]
                );
            } else {
                await pool.query(
                    'UPDATE tasks SET title = ?, task_description = ?, due_date = ?, status = ?, recurrence = ? WHERE id = ?',
                    [title, task_description, due_date, status || 'Pending', normalizedRecurrence, id]
                );
            }
        }

        await logAction(req.user?.id || null, 'UPDATE', 'Task Directives', `Updated task directive #${id}: ${title}`);

        res.status(200).json({ success: true, message: 'Task updated successfully.' });
    } catch (error) {
        console.error("Error in updateTask:", error);
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(500).json({ success: false, message: 'Error updating task.' });
    }
};

/**
 * 7. Update Task Status (Student / Admin with Deliverable Proof Support)
 */
export const updateTaskStatus = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { status, task_id, proof_link, submission_notes } = req.body;
    const targetId = id || task_id;

    if (!targetId || !status) {
        return res.status(400).json({ success: false, message: 'Task ID and status are required.' });
    }

    try {
        const [tRows]: any = await pool.query(
            'SELECT t.title, u.full_name, t.user_id FROM tasks t JOIN users u ON t.user_id = u.id WHERE t.id = ?',
            [targetId]
        );

        let proofFileUrl = req.file ? `/uploads/tasks/${req.file.filename}` : null;
        const completedDateVal = status === 'Completed' ? getManilaTodayYmd() : null;

        if (proofFileUrl || proof_link || submission_notes) {
            await pool.query(
                `UPDATE tasks 
                 SET status = ?, 
                     proof_link = COALESCE(?, proof_link), 
                     proof_file_url = COALESCE(?, proof_file_url),
                     submission_notes = COALESCE(?, submission_notes),
                     last_completed_date = COALESCE(?, last_completed_date),
                     verified_by_mentor = FALSE
                 WHERE id = ?`,
                [status, proof_link || null, proofFileUrl, submission_notes || null, completedDateVal, targetId]
            );
        } else {
            await pool.query(
                'UPDATE tasks SET status = ?, last_completed_date = COALESCE(?, last_completed_date) WHERE id = ?',
                [status, completedDateVal, targetId]
            );
        }

        if (tRows && tRows.length > 0) {
            const studentName = tRows[0].full_name;
            const taskTitle = tRows[0].title;
            await notifyAdmins(
                'Task Deliverable Updated',
                `${studentName} marked "${taskTitle}" as "${status}"${proof_link ? ' with attached deliverable link' : ''}.`,
                status === 'Completed' ? 'success' : 'info'
            );
        }

        await logAction(req.user?.id || null, 'UPDATE', 'Task Directives', `Set task #${targetId} status to ${status}`);

        res.status(200).json({ success: true, message: 'Task status and deliverables updated successfully.' });
    } catch (error) {
        console.error("Error in updateTaskStatus:", error);
        res.status(500).json({ message: 'Error updating task status.' });
    }
};

/**
 * 7.1. Verify Task Deliverable (Admin/Mentor Sign-Off)
 */
export const verifyTaskDeliverable = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { verified } = req.body;
    const isVerified = verified !== undefined ? Boolean(verified) : true;

    try {
        const [tRows]: any = await pool.query(
            'SELECT t.title, t.user_id, u.full_name FROM tasks t JOIN users u ON t.user_id = u.id WHERE t.id = ?',
            [id]
        );

        if (!tRows || tRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Task not found.' });
        }

        await pool.query(
            'UPDATE tasks SET verified_by_mentor = ? WHERE id = ?',
            [isVerified, id]
        );

        const studentId = tRows[0].user_id;
        const taskTitle = tRows[0].title;

        if (isVerified) {
            await createNotification(
                studentId,
                'Task Deliverable Verified ✓',
                `Your mentor has reviewed and verified your output for "${taskTitle}".`,
                'success'
            );
        }

        await logAction(req.user?.id || null, 'UPDATE', 'Task Directives', `${isVerified ? 'Verified' : 'Unverified'} deliverable output for task #${id}`);

        res.status(200).json({ 
            success: true, 
            message: `Task deliverable ${isVerified ? 'verified' : 'marked unverified'} successfully.` 
        });
    } catch (error) {
        console.error("Error in verifyTaskDeliverable:", error);
        res.status(500).json({ success: false, message: 'Error verifying task deliverable.' });
    }
};

/**
 * 8. Delete Task (Admin/Mentor)
 */
export const deleteTask = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;

    try {
        const [rows]: any = await pool.query('SELECT attachment_url FROM tasks WHERE id = ?', [id]);
        if (rows.length > 0 && rows[0].attachment_url) {
            const filePath = path.join(__dirname, '../../', rows[0].attachment_url);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }

        await pool.query('DELETE FROM tasks WHERE id = ?', [id]);

        await logAction(req.user?.id || null, 'DELETE', 'Task Directives', `Deleted task directive #${id}`);

        res.status(200).json({ success: true, message: 'Task deleted successfully.' });
    } catch (error) {
        console.error("Error in deleteTask:", error);
        res.status(500).json({ success: false, message: 'Error deleting task.' });
    }
};