import { Response } from 'express';
import db from '../config/db';
import { AuthRequest } from '../middleware/authMiddleware';
import { createNotification, notifyAdmins } from './notificationController';
import { calculateCreditHours } from './attendanceController';
import { sendNotificationEmail } from '../utils/mailer';

const getTodayYmd = (tz: string = 'Asia/Manila'): string => {
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: tz,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(new Date());
        const p: Record<string, string> = {};
        parts.forEach((part) => {
            p[part.type] = part.value;
        });
        return `${p.year}-${p.month}-${p.day}`;
    } catch {
        return new Date().toISOString().split('T')[0];
    }
};

const toYmd = (val: any): string => {
    if (!val) return '';
    if (val instanceof Date) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, '0');
        const d = String(val.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    return String(val).split('T')[0];
};

const parseTimeToMinutes = (timeStr: string): number | null => {
    if (!timeStr) return null;
    const clean = timeStr.trim();
    const ampmMatch = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
    if (ampmMatch) {
        let h = parseInt(ampmMatch[1], 10);
        const m = parseInt(ampmMatch[2], 10);
        const period = ampmMatch[3].toUpperCase();
        if (period === 'PM' && h !== 12) h += 12;
        if (period === 'AM' && h === 12) h = 0;
        return h * 60 + m;
    }
    const match24 = clean.match(/^(\d{1,2}):(\d{2})/);
    if (match24) {
        return parseInt(match24[1], 10) * 60 + parseInt(match24[2], 10);
    }
    return null;
};

const format24To12 = (time24: string): string => {
    const [hStr, mStr] = time24.split(':');
    let h = parseInt(hStr, 10);
    const m = mStr || '00';
    if (isNaN(h)) return time24;
    const period = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m}:00 ${period}`;
};

/**
 * GET /api/daily/my-shift-status
 * Lightweight live status endpoint for the persistent Student Header Shift Pill across all pages.
 */
export const getMyLiveShiftStatus = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const today = getTodayYmd();
        const [rows]: any = await db.execute(
            `SELECT id, clock_in, clock_out, status, on_break, break_minutes
             FROM attendance
             WHERE user_id = ? AND date = ?
             ORDER BY id DESC LIMIT 1`,
            [userId, today]
        );

        const [logRows]: any = await db.execute(
            `SELECT id FROM daily_work_logs WHERE student_id = ? AND log_date = ? LIMIT 1`,
            [userId, today]
        );

        const todayLogged = Boolean(logRows && logRows.length > 0);

        if (!rows || rows.length === 0) {
            return res.json({
                success: true,
                data: { state: 'Off Duty', clockIn: null, clockOut: null, breakMinutes: 0, todayLogged },
            });
        }

        const shift = rows[0];
        let state: 'On Duty' | 'On Break' | 'Clocked Out' | 'Excused' = 'On Duty';
        if (shift.status === 'Excused') state = 'Excused';
        else if (shift.clock_out) state = 'Clocked Out';
        else if (Boolean(shift.on_break)) state = 'On Break';

        return res.json({
            success: true,
            data: {
                state,
                clockIn: shift.clock_in || null,
                clockOut: shift.clock_out || null,
                breakMinutes: Number(shift.break_minutes) || 0,
                todayLogged,
            },
        });
    } catch (error) {
        console.error('getMyLiveShiftStatus error:', error);
        return res.status(500).json({ success: false, message: 'Failed to load shift status' });
    }
};

// =========================================================================
// 1. DAILY ACCOMPLISHMENT MICRO-LOGS + WEEKLY JOURNAL AUTO-FILL
// =========================================================================

/**
 * GET /api/daily/work-logs/mine
 * Returns the student's recent daily micro-logs (last 14 entries)
 */
export const getMyDailyWorkLogs = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const [rows]: any = await db.execute(
            `SELECT id, student_id, log_date, summary, mood, blockers, created_at, updated_at
             FROM daily_work_logs
             WHERE student_id = ?
             ORDER BY log_date DESC, id DESC
             LIMIT 21`,
            [userId]
        );

        const today = getTodayYmd();
        const normalized = (rows || []).map((r: any) => ({
            ...r,
            log_date: toYmd(r.log_date),
        }));
        const todayLog = normalized.find((r: any) => r.log_date === today) || null;

        res.json({
            success: true,
            today,
            todayLog,
            data: normalized,
        });
    } catch (error) {
        console.error('getMyDailyWorkLogs error:', error);
        res.status(500).json({ success: false, message: 'Failed to load daily work logs' });
    }
};

/**
 * POST /api/daily/work-logs
 * Create or update today's (or specified date's) daily accomplishment micro-log
 */
export const saveDailyWorkLog = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const { summary, mood = 'Productive', blockers = '', log_date } = req.body;
        if (!summary || !String(summary).trim()) {
            return res.status(400).json({ success: false, message: 'Please write at least one short daily accomplishment.' });
        }

        const targetDate = log_date ? toYmd(log_date) : getTodayYmd();

        const [existing]: any = await db.execute(
            `SELECT id FROM daily_work_logs WHERE student_id = ? AND log_date = ? LIMIT 1`,
            [userId, targetDate]
        );

        if (existing && existing.length > 0) {
            await db.execute(
                `UPDATE daily_work_logs SET summary = ?, mood = ?, blockers = ?, updated_at = NOW() WHERE id = ?`,
                [String(summary).trim(), mood, blockers ? String(blockers).trim() : null, existing[0].id]
            );
            return res.json({
                success: true,
                message: 'Daily work log updated!',
                data: { id: existing[0].id, log_date: targetDate, summary: String(summary).trim(), mood, blockers },
            });
        }

        const [inserted]: any = await db.execute(
            `INSERT INTO daily_work_logs (student_id, log_date, summary, mood, blockers) VALUES (?, ?, ?, ?, ?)`,
            [userId, targetDate, String(summary).trim(), mood, blockers ? String(blockers).trim() : null]
        );

        res.status(201).json({
            success: true,
            message: 'Daily work log saved!',
            data: { id: inserted?.insertId, log_date: targetDate, summary: String(summary).trim(), mood, blockers },
        });
    } catch (error) {
        console.error('saveDailyWorkLog error:', error);
        res.status(500).json({ success: false, message: 'Failed to save daily work log' });
    }
};

/**
 * GET /api/daily/work-logs/today (Admin)
 * Live standup feed of intern daily accomplishment notes (today + recent)
 */
export const getAdminStandupFeed = async (_req: AuthRequest, res: Response) => {
    try {
        const [rows]: any = await db.execute(
            `SELECT d.id, d.student_id, d.log_date, d.summary, d.mood, d.blockers, d.updated_at,
                    u.full_name AS student_name, u.course, u.profile_pic, u.student_id AS student_number
             FROM daily_work_logs d
             JOIN users u ON u.id = d.student_id
             ORDER BY d.log_date DESC, d.updated_at DESC
             LIMIT 30`
        );

        const today = getTodayYmd();
        const data = (rows || []).map((r: any) => ({
            ...r,
            log_date: toYmd(r.log_date),
            is_today: toYmd(r.log_date) === today,
        }));

        res.json({ success: true, today, data });
    } catch (error) {
        console.error('getAdminStandupFeed error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch intern standup feed' });
    }
};

// =========================================================================
// 2. MORNING ROLL-CALL BOARD & 1-CLICK NUDGE (Admin)
// =========================================================================

/**
 * GET /api/daily/roll-call (Admin)
 * Categorizes all active interns for today: On Duty, On Break, Late, Completed, Excused, Missing
 */
export const getMorningRollCall = async (req: AuthRequest, res: Response) => {
    try {
        const today = getTodayYmd();
        const batchFilter = typeof req.query.batch === 'string' && req.query.batch.trim() && req.query.batch !== 'All'
            ? req.query.batch.trim()
            : null;

        const [students]: any = batchFilter
            ? await db.execute(
                `SELECT id, full_name, email, phone, student_id, course, profile_pic, ojt_batch, ojt_hours_required, supervisor_name
                 FROM users
                 WHERE LOWER(role) = 'student' AND COALESCE(is_archived, FALSE) = FALSE AND ojt_batch = ?
                 ORDER BY full_name ASC`,
                [batchFilter]
            )
            : await db.execute(
                `SELECT id, full_name, email, phone, student_id, course, profile_pic, ojt_batch, ojt_hours_required, supervisor_name
                 FROM users
                 WHERE LOWER(role) = 'student' AND COALESCE(is_archived, FALSE) = FALSE
                 ORDER BY full_name ASC`
            );

        const [todayLogs]: any = await db.execute(
            `SELECT id, user_id, clock_in, clock_out, status, total_hours, on_break, break_start, break_minutes
             FROM attendance
             WHERE date = ?`,
            [today]
        );

        const [todayWorkLogs]: any = await db.execute(
            `SELECT student_id, summary, mood, blockers
             FROM daily_work_logs
             WHERE log_date = ?`,
            [today]
        );

        const [todayLeaves]: any = await db.execute(
            `SELECT id, student_id, leave_type, reason, status
             FROM leave_requests
             WHERE leave_date = ?`,
            [today]
        );

        const logByUser = new Map<number, any>();
        (todayLogs || []).forEach((l: any) => logByUser.set(Number(l.user_id), l));

        const workByUser = new Map<number, any>();
        (todayWorkLogs || []).forEach((w: any) => workByUser.set(Number(w.student_id), w));

        const leaveByUser = new Map<number, any>();
        (todayLeaves || []).forEach((lv: any) => leaveByUser.set(Number(lv.student_id), lv));

        const onDuty: any[] = [];
        const onBreak: any[] = [];
        const lateToday: any[] = [];
        const completedToday: any[] = [];
        const excusedToday: any[] = [];
        const missingToday: any[] = [];

        (students || []).forEach((stu: any) => {
            const log = logByUser.get(Number(stu.id));
            const leave = leaveByUser.get(Number(stu.id));
            const work = workByUser.get(Number(stu.id)) || null;

            if (log) {
                const isBreak = Boolean(log.on_break);
                const entry = {
                    ...stu,
                    today_work_log: work,
                    attendance_id: log.id,
                    clock_in: log.clock_in,
                    clock_out: log.clock_out,
                    status: log.status,
                    total_hours: Number(log.total_hours) || 0,
                    on_break: isBreak,
                    break_start: log.break_start,
                    break_minutes: Number(log.break_minutes) || 0,
                    duty_state:
                        log.status === 'Excused'
                            ? 'Excused'
                            : log.clock_out
                            ? 'Clocked Out'
                            : isBreak
                            ? 'On Break'
                            : 'On Duty',
                };

                if (log.status === 'Excused') {
                    excusedToday.push({ ...entry, leave_type: leave?.leave_type || 'Approved Leave' });
                } else if (log.clock_out) {
                    completedToday.push(entry);
                } else if (isBreak) {
                    onBreak.push(entry);
                } else {
                    onDuty.push(entry);
                }

                if (log.status === 'Late') {
                    lateToday.push(entry);
                }
            } else if (leave && leave.status === 'Approved') {
                excusedToday.push({
                    ...stu,
                    today_work_log: work,
                    status: 'Excused',
                    duty_state: 'Excused',
                    leave_type: leave.leave_type,
                    reason: leave.reason,
                });
            } else {
                missingToday.push({
                    ...stu,
                    today_work_log: work,
                    status: 'Not Clocked In',
                    duty_state: 'Missing',
                    pending_leave: leave && leave.status === 'Pending' ? leave : null,
                });
            }
        });

        res.json({
            success: true,
            today,
            summary: {
                totalInterns: (students || []).length,
                onDutyCount: onDuty.length,
                onBreakCount: onBreak.length,
                lateCount: lateToday.length,
                completedCount: completedToday.length,
                excusedCount: excusedToday.length,
                missingCount: missingToday.length,
            },
            data: {
                onDuty,
                onBreak,
                lateToday,
                completedToday,
                excusedToday,
                missingToday,
            },
        });
    } catch (error) {
        console.error('getMorningRollCall error:', error);
        res.status(500).json({ success: false, message: 'Failed to load morning roll-call board' });
    }
};

/**
 * POST /api/daily/nudge (Admin)
 * Sends an instant clock-in reminder notification to one student or all missing interns
 */
export const sendClockInNudge = async (req: AuthRequest, res: Response) => {
    try {
        const { studentId, studentIds, customMessage } = req.body;
        const targets: number[] = Array.isArray(studentIds)
            ? studentIds.map(Number).filter(Boolean)
            : studentId
            ? [Number(studentId)]
            : [];

        if (targets.length === 0) {
            return res.status(400).json({ success: false, message: 'No target intern selected for reminder.' });
        }

        const msg =
            customMessage?.trim() ||
            'Friendly reminder from your OJT Coordinator: Please clock in on MentorLog or file an official excuse/leave notice if you are unable to attend today.';

        await Promise.all(
            targets.map(async (uid) => {
                await createNotification(uid, 'Morning Clock-In Reminder', msg, 'warning');
                try {
                    const [uRows]: any = await db.execute('SELECT full_name, email FROM users WHERE id = ? LIMIT 1', [uid]);
                    if (uRows?.[0]?.email) {
                        sendNotificationEmail({
                            to: uRows[0].email,
                            recipientName: uRows[0].full_name,
                            subject: 'MentorLog Reminder: Morning OJT Clock-In',
                            heading: 'Morning Clock-In Reminder',
                            bodyHtml: `<p>${msg}</p>`,
                        }).catch(() => {});
                    }
                } catch {
                    // Non-blocking email
                }
            })
        );

        res.json({
            success: true,
            message: `Sent clock-in reminder to ${targets.length} intern${targets.length > 1 ? 's' : ''}.`,
        });
    } catch (error) {
        console.error('sendClockInNudge error:', error);
        res.status(500).json({ success: false, message: 'Failed to send reminder' });
    }
};

// =========================================================================
// 3. OFFICIAL LEAVE & EXCUSE SLIP FILING (Student + Admin)
// =========================================================================

/**
 * GET /api/daily/leaves/mine (Student)
 */
export const getMyLeaveRequests = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const [rows]: any = await db.execute(
            `SELECT * FROM leave_requests WHERE student_id = ? ORDER BY leave_date DESC, id DESC LIMIT 25`,
            [userId]
        );

        res.json({
            success: true,
            data: (rows || []).map((r: any) => ({ ...r, leave_date: toYmd(r.leave_date) })),
        });
    } catch (error) {
        console.error('getMyLeaveRequests error:', error);
        res.status(500).json({ success: false, message: 'Failed to load leave requests' });
    }
};

/**
 * POST /api/daily/leaves (Student)
 */
export const submitLeaveRequest = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const { leave_date, leave_type = 'Sick Leave', reason } = req.body;
        if (!leave_date || !reason || !String(reason).trim()) {
            return res.status(400).json({ success: false, message: 'Leave date and reason are required.' });
        }

        const cleanDate = toYmd(leave_date);
        const attachmentUrl = req.file ? `/uploads/leaves/${req.file.filename}` : null;

        const [inserted]: any = await db.execute(
            `INSERT INTO leave_requests (student_id, leave_date, leave_type, reason, attachment_url, status)
             VALUES (?, ?, ?, ?, ?, 'Pending')`,
            [userId, cleanDate, leave_type, String(reason).trim(), attachmentUrl]
        );

        const studentName = req.user?.full_name || 'A student intern';
        await notifyAdmins(
            'New Leave / Excuse Filing',
            `${studentName} submitted a ${leave_type} notice for ${cleanDate}.`,
            'info'
        );

        res.status(201).json({
            success: true,
            message: 'Excuse / Leave notice submitted for coordinator approval.',
            data: { id: inserted?.insertId, leave_date: cleanDate, leave_type, reason, attachment_url: attachmentUrl, status: 'Pending' },
        });
    } catch (error) {
        console.error('submitLeaveRequest error:', error);
        res.status(500).json({ success: false, message: 'Failed to submit leave request' });
    }
};

/**
 * GET /api/daily/leaves/all (Admin)
 */
export const getAllLeaveRequests = async (_req: AuthRequest, res: Response) => {
    try {
        const [rows]: any = await db.execute(
            `SELECT l.*, u.full_name AS student_name, u.course, u.profile_pic, u.student_id AS student_number
             FROM leave_requests l
             JOIN users u ON u.id = l.student_id
             ORDER BY CASE WHEN l.status = 'Pending' THEN 0 ELSE 1 END, l.created_at DESC
             LIMIT 50`
        );

        res.json({
            success: true,
            data: (rows || []).map((r: any) => ({ ...r, leave_date: toYmd(r.leave_date) })),
        });
    } catch (error) {
        console.error('getAllLeaveRequests error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch leave requests' });
    }
};

/**
 * PUT /api/daily/leaves/:id/review (Admin)
 * Approve (auto-marks attendance date as Excused) or Reject
 */
export const reviewLeaveRequest = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { status, admin_remarks = '' } = req.body;

        if (!['Approved', 'Rejected'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Status must be Approved or Rejected.' });
        }

        const [rows]: any = await db.execute(`SELECT * FROM leave_requests WHERE id = ? LIMIT 1`, [id]);
        if (!rows || rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Leave request not found.' });
        }

        const leave = rows[0];
        const leaveDate = toYmd(leave.leave_date);

        await db.execute(
            `UPDATE leave_requests SET status = ?, admin_remarks = ?, reviewed_at = NOW() WHERE id = ?`,
            [status, admin_remarks || null, id]
        );

        if (status === 'Approved') {
            // Auto-tag the attendance date as Excused so it appears cleanly on DTR & Roll-Call
            const [existingAtt]: any = await db.execute(
                `SELECT id FROM attendance WHERE user_id = ? AND date = ? LIMIT 1`,
                [leave.student_id, leaveDate]
            );

            const remark = `Excused (${leave.leave_type}): ${leave.reason}`;
            if (existingAtt && existingAtt.length > 0) {
                await db.execute(
                    `UPDATE attendance SET status = 'Excused', approval_status = 'Approved', admin_remarks = ? WHERE id = ?`,
                    [remark, existingAtt[0].id]
                );
            } else {
                await db.execute(
                    `INSERT INTO attendance (user_id, date, clock_in, clock_out, status, total_hours, approval_status, admin_remarks)
                     VALUES (?, ?, '--', '--', 'Excused', 0, 'Approved', ?)`,
                    [leave.student_id, leaveDate, remark]
                );
            }
        }

        await createNotification(
            leave.student_id,
            `Leave Request ${status}`,
            status === 'Approved'
                ? `Your ${leave.leave_type} for ${leaveDate} was approved and marked as Excused on your DTR.`
                : `Your ${leave.leave_type} for ${leaveDate} was declined.${admin_remarks ? ` Remarks: ${admin_remarks}` : ''}`,
            status === 'Approved' ? 'success' : 'warning'
        );

        try {
            const [stuRows]: any = await db.execute('SELECT full_name, email FROM users WHERE id = ? LIMIT 1', [leave.student_id]);
            if (stuRows?.[0]?.email) {
                sendNotificationEmail({
                    to: stuRows[0].email,
                    recipientName: stuRows[0].full_name,
                    subject: `MentorLog Leave Notice ${status} (${leaveDate})`,
                    heading: `Leave & Excuse Notice ${status}`,
                    bodyHtml:
                        status === 'Approved'
                            ? `<p>Your <strong>${leave.leave_type}</strong> request for <strong>${leaveDate}</strong> has been <strong>Approved</strong> and automatically marked as <strong>Excused</strong> on your Daily Time Record.</p>${admin_remarks ? `<p><strong>Coordinator Remarks:</strong> ${admin_remarks}</p>` : ''}`
                            : `<p>Your <strong>${leave.leave_type}</strong> request for <strong>${leaveDate}</strong> was <strong>Declined</strong>.</p>${admin_remarks ? `<p><strong>Coordinator Remarks:</strong> ${admin_remarks}</p>` : ''}`,
                }).catch(() => {});
            }
        } catch {
            // Non-blocking email
        }

        res.json({
            success: true,
            message:
                status === 'Approved'
                    ? 'Leave approved and date marked Excused on DTR.'
                    : 'Leave request declined.',
        });
    } catch (error) {
        console.error('reviewLeaveRequest error:', error);
        res.status(500).json({ success: false, message: 'Failed to review leave request' });
    }
};

// =========================================================================
// 4. BREAK TIMER (Take Break / Resume Shift) + LIVE DUTY STATUS
// =========================================================================

/**
 * POST /api/daily/break/toggle (Student)
 * Toggles on_break on today's active shift and tracks break_minutes
 */
export const toggleShiftBreak = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const today = getTodayYmd();
        const [rows]: any = await db.execute(
            `SELECT id, clock_out, on_break, break_start, break_minutes
             FROM attendance
             WHERE user_id = ? AND date = ? AND clock_out IS NULL
             ORDER BY id DESC LIMIT 1`,
            [userId, today]
        );

        if (!rows || rows.length === 0) {
            return res.status(400).json({ success: false, message: 'No active shift found for today.' });
        }

        const shift = rows[0];
        const currentlyOnBreak = Boolean(shift.on_break);
        const nowIso = new Date().toISOString();

        if (!currentlyOnBreak) {
            await db.execute(
                `UPDATE attendance SET on_break = TRUE, break_start = ? WHERE id = ?`,
                [nowIso, shift.id]
            );
            return res.json({
                success: true,
                on_break: true,
                break_start: nowIso,
                break_minutes: Number(shift.break_minutes) || 0,
                message: 'Break started — your status is now On Break.',
            });
        } else {
            let addedMinutes = 0;
            if (shift.break_start) {
                const startMs = new Date(shift.break_start).getTime();
                if (!isNaN(startMs)) {
                    addedMinutes = Math.max(1, Math.round((Date.now() - startMs) / 60000));
                }
            }
            const totalBreakMins = (Number(shift.break_minutes) || 0) + addedMinutes;
            await db.execute(
                `UPDATE attendance SET on_break = FALSE, break_start = NULL, break_minutes = ? WHERE id = ?`,
                [totalBreakMins, shift.id]
            );
            return res.json({
                success: true,
                on_break: false,
                break_start: null,
                break_minutes: totalBreakMins,
                message: `Welcome back! Resumed shift (${totalBreakMins} min total break today).`,
            });
        }
    } catch (error) {
        console.error('toggleShiftBreak error:', error);
        res.status(500).json({ success: false, message: 'Failed to toggle shift break' });
    }
};

// =========================================================================
// 6. MISSED CLOCK-OUT GUARD (Fix Yesterday's Unclosed Shift)
// =========================================================================

/**
 * GET /api/daily/unclosed-shifts (Student)
 * Detects any previous-day shift where clock_out IS NULL
 */
export const getUnclosedShifts = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const today = getTodayYmd();
        const [rows]: any = await db.execute(
            `SELECT id, date, clock_in, status
             FROM attendance
             WHERE user_id = ? AND date < ? AND (clock_out IS NULL OR clock_out = '') AND status != 'Excused' AND status != 'Absent'
             ORDER BY date DESC
             LIMIT 5`,
            [userId, today]
        );

        res.json({
            success: true,
            data: (rows || []).map((r: any) => ({ ...r, date: toYmd(r.date) })),
        });
    } catch (error) {
        console.error('getUnclosedShifts error:', error);
        res.status(500).json({ success: false, message: 'Failed to check unclosed shifts' });
    }
};

/**
 * POST /api/daily/unclosed-shifts/:id/resolve (Student)
 * Submits missed clock-out time and sends for coordinator confirmation
 */
export const resolveUnclosedShift = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const { id } = req.params;
        const { clock_out_time = '17:00', reason = 'Forgot to click End Shift' } = req.body;

        const [rows]: any = await db.execute(
            `SELECT id, date, clock_in FROM attendance WHERE id = ? AND user_id = ? LIMIT 1`,
            [id, userId]
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Unclosed shift not found.' });
        }

        const shift = rows[0];
        const inMins = parseTimeToMinutes(shift.clock_in) ?? 8 * 60;
        const outMins = parseTimeToMinutes(clock_out_time) ?? 17 * 60;
        const rawHours = Math.max(0.5, Math.min(11, (outMins - inMins) / 60));
        const creditedHours = calculateCreditHours(rawHours);
        const formattedOut = format24To12(clock_out_time);

        await db.execute(
            `UPDATE attendance
             SET clock_out = ?, total_hours = ?, on_break = FALSE, break_start = NULL,
                 approval_status = 'Pending', admin_remarks = ?
             WHERE id = ? AND user_id = ?`,
            [formattedOut, creditedHours, `Missed clock-out fix: ${String(reason).trim()}`, id, userId]
        );

        const studentName = req.user?.full_name || 'A student intern';
        await notifyAdmins(
            'Missed Clock-Out Resolution',
            `${studentName} closed their ${toYmd(shift.date)} shift at ${formattedOut} (${creditedHours} hrs) — awaiting verification.`,
            'info'
        );

        res.json({
            success: true,
            message: `Unclosed shift fixed (${creditedHours} hrs logged) and sent for coordinator confirmation.`,
            data: { id: Number(id), clock_out: formattedOut, total_hours: creditedHours },
        });
    } catch (error) {
        console.error('resolveUnclosedShift error:', error);
        res.status(500).json({ success: false, message: 'Failed to resolve unclosed shift' });
    }
};
