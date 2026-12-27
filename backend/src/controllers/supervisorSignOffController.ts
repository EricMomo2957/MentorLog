import crypto from 'crypto';
import { Request, Response } from 'express';
import db from '../config/db';
import { AuthRequest } from '../middleware/authMiddleware';
import { createNotification, notifyAdmins } from './notificationController';
import { sendNotificationEmail } from '../utils/mailer';
import { logAction } from '../utils/logger';

const getFrontendOrigin = (req: Request): string => {
    if (req.body?.frontendOrigin && typeof req.body.frontendOrigin === 'string') {
        return req.body.frontendOrigin.replace(/\/+$/, '');
    }
    const envClient = process.env.CLIENT_URL?.split(',')[0]?.trim();
    if (envClient) return envClient.replace(/\/+$/, '');
    const originHeader = req.headers.origin;
    if (originHeader) return originHeader.replace(/\/+$/, '');
    return 'https://mentor-log-two.vercel.app';
};

/**
 * POST /api/supervisor/links (Protected: Admin for any student, or Student for self)
 * Generates a secure 7-day magic sign-off link for the Host Company Supervisor and optionally emails it.
 */
export const createSupervisorSignOffLink = async (req: AuthRequest, res: Response) => {
    try {
        const authUser = req.user;
        if (!authUser) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const targetStudentId =
            authUser.role === 'admin' && req.body.studentId
                ? Number(req.body.studentId)
                : Number(authUser.id);

        const [stuRows]: any = await db.execute(
            `SELECT id, full_name, email, student_id, course, supervisor_name, supervisor_email
             FROM users WHERE id = ? LIMIT 1`,
            [targetStudentId]
        );

        if (!stuRows || stuRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Student intern not found.' });
        }
        const student = stuRows[0];

        const supervisorName = String(req.body.supervisorName || student.supervisor_name || 'Host Company Supervisor').trim();
        const supervisorEmail = String(req.body.supervisorEmail || student.supervisor_email || '').trim();
        const scope = ['dtr', 'journal', 'evaluation', 'all'].includes(req.body.scope) ? req.body.scope : 'all';
        const expiresInDays = Math.min(30, Math.max(1, Number(req.body.expiresInDays) || 7));

        const token = crypto.randomBytes(24).toString('hex');
        const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

        await db.execute(
            `INSERT INTO supervisor_signoff_links
                (token, student_id, created_by, supervisor_name, supervisor_email, scope, status, expires_at)
             VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?)`,
            [token, targetStudentId, authUser.id, supervisorName, supervisorEmail || null, scope, expiresAt]
        );

        const origin = getFrontendOrigin(req);
        const signOffUrl = `${origin}/supervisor-signoff/${token}`;

        let emailSent = false;
        if (supervisorEmail && supervisorEmail.includes('@')) {
            emailSent = await sendNotificationEmail({
                to: supervisorEmail,
                recipientName: supervisorName,
                subject: `MentorLog Supervisor Sign-Off Request for ${student.full_name}`,
                heading: 'OJT Supervisor Verification & Sign-Off',
                bodyHtml: `
                    <p>You have been invited to review and digitally sign off the OJT Daily Time Record (DTR) and weekly accomplishments of <strong>${student.full_name}</strong> (${student.course || 'OJT Intern'}).</p>
                    <p>No MentorLog account or password is required — simply open the secure link below on your phone or desktop. This link expires in <strong>${expiresInDays} days</strong>.</p>
                `,
                ctaLabel: 'Review & Sign Off Intern Record',
                ctaUrl: signOffUrl,
            });
        }

        await logAction(
            authUser.id,
            'CREATE',
            'Supervisor Sign-Off',
            `Generated magic sign-off link for ${student.full_name} (${supervisorName})`
        );

        res.status(201).json({
            success: true,
            token,
            signOffUrl,
            emailSent,
            expiresAt: expiresAt.toISOString(),
            message: emailSent
                ? `Sign-off link created and emailed to ${supervisorEmail}.`
                : 'Sign-off link created! Copy and share it with the Host Company Supervisor.',
        });
    } catch (error) {
        console.error('createSupervisorSignOffLink error:', error);
        res.status(500).json({ success: false, message: 'Failed to create supervisor sign-off link.' });
    }
};

/**
 * GET /api/supervisor/links (Protected)
 */
export const getSupervisorSignOffLinks = async (req: AuthRequest, res: Response) => {
    try {
        const authUser = req.user;
        if (!authUser) return res.status(401).json({ success: false, message: 'Unauthorized' });

        let rows: any[];
        if (authUser.role === 'admin') {
            const studentId = req.query.studentId ? Number(req.query.studentId) : null;
            const [resRows]: any = studentId
                ? await db.execute(
                    `SELECT s.*, u.full_name as student_name, u.course
                     FROM supervisor_signoff_links s
                     JOIN users u ON u.id = s.student_id
                     WHERE s.student_id = ?
                     ORDER BY s.created_at DESC`,
                    [studentId]
                )
                : await db.execute(
                    `SELECT s.*, u.full_name as student_name, u.course
                     FROM supervisor_signoff_links s
                     JOIN users u ON u.id = s.student_id
                     ORDER BY s.created_at DESC LIMIT 60`
                );
            rows = resRows || [];
        } else {
            const [resRows]: any = await db.execute(
                `SELECT s.* FROM supervisor_signoff_links s
                 WHERE s.student_id = ?
                 ORDER BY s.created_at DESC LIMIT 20`,
                [authUser.id]
            );
            rows = resRows || [];
        }

        res.json({ success: true, data: rows });
    } catch (error) {
        console.error('getSupervisorSignOffLinks error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch sign-off links.' });
    }
};

/**
 * GET /api/supervisor/verify/:token (Public — Token Verified)
 * Returns read-only summary of the intern's DTR & Weekly Journals for external supervisor review.
 */
export const verifySupervisorSignOffToken = async (req: Request, res: Response) => {
    try {
        const { token } = req.params;
        if (!token || token.length < 16) {
            return res.status(400).json({ success: false, message: 'Invalid verification token.' });
        }

        const [links]: any = await db.execute(
            `SELECT * FROM supervisor_signoff_links WHERE token = ? LIMIT 1`,
            [token]
        );
        if (!links || links.length === 0) {
            return res.status(404).json({ success: false, message: 'This sign-off link is invalid or has been removed.' });
        }

        const link = links[0];
        const isExpired = link.status === 'Pending' && new Date(link.expires_at).getTime() < Date.now();
        if (isExpired) {
            return res.status(410).json({ success: false, expired: true, message: 'This sign-off link has expired. Please request a fresh link from the OJT Coordinator or intern.' });
        }

        const [stuRows]: any = await db.execute(
            `SELECT id, full_name, student_id, course, school_name, ojt_hours_required, ojt_batch,
                    supervisor_name, supervisor_designation, supervisor_department
             FROM users WHERE id = ? LIMIT 1`,
            [link.student_id]
        );
        if (!stuRows || stuRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Associated intern record not found.' });
        }
        const student = stuRows[0];

        const [attRows]: any = await db.execute(
            `SELECT id, date, clock_in, clock_out, status, total_hours, approval_status
             FROM attendance WHERE user_id = ? ORDER BY date DESC LIMIT 20`,
            [link.student_id]
        );

        const [allApproved]: any = await db.execute(
            `SELECT COALESCE(SUM(total_hours), 0) as total_hours
             FROM attendance
             WHERE user_id = ? AND (approval_status IS NULL OR approval_status = 'Approved')`,
            [link.student_id]
        );

        const [journalRows]: any = await db.execute(
            `SELECT id, week_number, start_date, end_date, total_hours_rendered, tasks_completed, status
             FROM weekly_journals WHERE student_id = ? ORDER BY week_number DESC LIMIT 6`,
            [link.student_id]
        );

        res.json({
            success: true,
            data: {
                link: {
                    id: link.id,
                    status: link.status,
                    scope: link.scope,
                    supervisor_name: link.supervisor_name,
                    supervisor_email: link.supervisor_email,
                    signed_by_name: link.signed_by_name,
                    signed_designation: link.signed_designation,
                    remarks: link.remarks,
                    evaluation_rating: link.evaluation_rating,
                    signed_at: link.signed_at,
                    expires_at: link.expires_at,
                },
                student,
                totalHours: Number(Number(allApproved?.[0]?.total_hours || 0).toFixed(2)),
                requiredHours: Number(student.ojt_hours_required) || 400,
                recentAttendance: attRows || [],
                recentJournals: journalRows || [],
            },
        });
    } catch (error) {
        console.error('verifySupervisorSignOffToken error:', error);
        res.status(500).json({ success: false, message: 'Failed to load verification record.' });
    }
};

/**
 * POST /api/supervisor/sign/:token (Public — Token Verified)
 * Records the Host Company Supervisor's digital signature, remarks, and optional journal sign-off.
 */
export const submitSupervisorSignOff = async (req: Request, res: Response) => {
    try {
        const { token } = req.params;
        const {
            signedByName,
            signedDesignation,
            signatureData,
            remarks,
            evaluationRating,
            approvePendingJournals,
        } = req.body;

        if (!signedByName?.trim() || !signatureData) {
            return res.status(400).json({
                success: false,
                message: 'Supervisor full name and digital signature are required.',
            });
        }

        const [links]: any = await db.execute(
            `SELECT * FROM supervisor_signoff_links WHERE token = ? LIMIT 1`,
            [token]
        );
        if (!links || links.length === 0) {
            return res.status(404).json({ success: false, message: 'Invalid verification link.' });
        }

        const link = links[0];
        if (link.status === 'Signed') {
            return res.status(400).json({ success: false, message: 'This verification link has already been signed.' });
        }
        if (new Date(link.expires_at).getTime() < Date.now()) {
            return res.status(410).json({ success: false, message: 'This verification link has expired.' });
        }

        const ratingNum = evaluationRating ? Math.min(5, Math.max(1, Number(evaluationRating))) : null;

        await db.execute(
            `UPDATE supervisor_signoff_links
             SET status = 'Signed',
                 signed_by_name = ?,
                 signed_designation = ?,
                 signature_data = ?,
                 remarks = ?,
                 evaluation_rating = ?,
                 signed_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
                signedByName.trim(),
                signedDesignation?.trim() || null,
                signatureData,
                remarks?.trim() || null,
                ratingNum,
                link.id,
            ]
        );

        // Save signature onto the intern's official DTR/Certificate supervisor signature field
        await db.execute(
            `UPDATE users
             SET supervisor_signature = ?,
                 supervisor_name = COALESCE(?, supervisor_name),
                 supervisor_designation = COALESCE(?, supervisor_designation)
             WHERE id = ?`,
            [signatureData, signedByName.trim(), signedDesignation?.trim() || null, link.student_id]
        );

        // Optionally sign off any pending Submitted weekly journals
        if (approvePendingJournals) {
            await db.execute(
                `UPDATE weekly_journals
                 SET status = 'Approved',
                     mentor_feedback = COALESCE(mentor_feedback, ?),
                     mentor_rating = COALESCE(mentor_rating, ?),
                     reviewed_at = CURRENT_TIMESTAMP
                 WHERE student_id = ? AND status = 'Submitted'`,
                [
                    remarks?.trim() || `Verified and signed off by Company Supervisor (${signedByName.trim()}).`,
                    ratingNum,
                    link.student_id,
                ]
            );
        }

        const [stuRows]: any = await db.execute('SELECT full_name, email FROM users WHERE id = ? LIMIT 1', [link.student_id]);
        const studentName = stuRows?.[0]?.full_name || 'Student Intern';

        await createNotification(
            link.student_id,
            'Company Supervisor Signed Off!',
            `${signedByName.trim()} verified and digitally signed your OJT DTR & accomplishment records.`,
            'success'
        );

        await notifyAdmins(
            'Supervisor Magic-Link Signed',
            `${signedByName.trim()} digitally signed OJT verification records for ${studentName}.`,
            'success'
        );

        if (stuRows?.[0]?.email) {
            sendNotificationEmail({
                to: stuRows[0].email,
                recipientName: studentName,
                subject: 'MentorLog: Your Company Supervisor Signed Off Your OJT Record',
                heading: 'Supervisor Verification Completed',
                bodyHtml: `<p><strong>${signedByName.trim()}</strong>${signedDesignation ? ` (${signedDesignation.trim()})` : ''} has reviewed and digitally signed your OJT record on MentorLog.</p>${remarks ? `<p><strong>Supervisor Remarks:</strong> ${remarks.trim()}</p>` : ''}`,
            }).catch(() => {});
        }

        res.json({
            success: true,
            message: 'Thank you! Your digital signature and verification have been recorded officially.',
        });
    } catch (error) {
        console.error('submitSupervisorSignOff error:', error);
        res.status(500).json({ success: false, message: 'Failed to record supervisor sign-off.' });
    }
};
