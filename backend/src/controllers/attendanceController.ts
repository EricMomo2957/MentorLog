import { Response, Request } from 'express';
import db from '../config/db';
import { logAction } from '../utils/logger';
import { notifyAdmins } from './notificationController';
import { getAuthoritativeSystemSettings, getCoordinatorAssignedCourse } from '../utils/systemSettings';
import { getHolidayDateMap, shouldCountAsMissedWeekday } from '../utils/holidays';

// Use this interface to fix 'req.user' TypeScript errors
interface AuthRequest extends Request {
    user?: { id: number; role?: string };
}

/**
 * Calculates net credit OJT hours with standard 1-hour unpaid lunch break deduction.
 * If raw duration is >= 5.0 hours, deduct 1.0 hour for standard lunch break (12:00 - 1:00 PM).
 * Example: 9.0 elapsed hours (08:00 - 17:00) yields 8.0 credit hours.
 * Example: 4.0 elapsed hours (08:00 - 12:00) yields 4.0 credit hours.
 */
export const calculateCreditHours = (rawHours: number): number => {
    if (rawHours >= 5.0) {
        return Math.max(0, parseFloat((rawHours - 1.0).toFixed(2)));
    }
    return Math.max(0, parseFloat(rawHours.toFixed(2)));
};

export const getClientTime = (reqTimezone?: string) => {
    const now = new Date();
    const timeZone = reqTimezone || 'Asia/Manila';
    try {
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        });
        const parts = formatter.formatToParts(now);
        const p: Record<string, string> = {};
        parts.forEach(({ type, value }) => { p[type] = value; });
        
        let hour = parseInt(p.hour, 10);
        if (hour === 24) hour = 0;
        const minute = parseInt(p.minute, 10);
        const second = parseInt(p.second || '0', 10);
        
        const dObj = new Date(`${p.year}-${p.month}-${p.day}T12:00:00Z`);
        const dayOfWeek = dObj.getUTCDay();
        const dateStr = `${p.year}-${p.month}-${p.day}`;
        const dateTimeStr = `${dateStr} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
        
        return { hour, minute, second, dayOfWeek, dateStr, dateTimeStr };
    } catch (_e) {
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const h = now.getHours();
        const min = now.getMinutes();
        const sec = now.getSeconds();
        const dateStr = `${y}-${m}-${d}`;
        return {
            hour: h,
            minute: min,
            second: sec,
            dayOfWeek: now.getDay(),
            dateStr,
            dateTimeStr: `${dateStr} ${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
        };
    }
};

/**
 * Evaluates whether a clock-in at (hour, minute, dayOfWeek) is allowed under active shift rules
 * and determines whether it is 'Present' (on-time) or 'Late'.
 * Early check-in is always permitted at least 30 minutes before shiftStart (and from 07:00 AM
 * whenever shiftStart <= 08:00 AM) so students arriving between 07:30–08:00 AM can always clock in.
 */
export const evaluateClockInWindow = (
    hour: number,
    minute: number,
    dayOfWeek: number,
    opts: {
        shiftStart?: string;
        shiftEnd?: string;
        gracePeriod?: number;
        allowWeekendAttendance?: boolean;
    }
): { allowed: boolean; status?: 'Present' | 'Late'; reason?: string } => {
    const shiftStartStr = opts.shiftStart || '07:30';
    const shiftEndStr = opts.shiftEnd || '17:00';
    const gracePeriodMins = typeof opts.gracePeriod === 'number' ? opts.gracePeriod : 30;
    const allowWeekend = Boolean(opts.allowWeekendAttendance);

    if (!allowWeekend && (dayOfWeek === 0 || dayOfWeek === 6)) {
        return {
            allowed: false,
            reason: "It's weekend — spend your time with your family and get rest!",
        };
    }

    const [startH, startM] = shiftStartStr.split(':').map(Number);
    const [endH, endM] = shiftEndStr.split(':').map(Number);
    const shiftStartMins = (Number.isFinite(startH) ? startH : 7) * 60 + (Number.isFinite(startM) ? startM : 30);
    const shiftEndMins = (Number.isFinite(endH) ? endH : 17) * 60 + (Number.isFinite(endM) ? endM : 0);

    // Allow early clock-in 30 mins before shiftStart (and always allow >= 07:00 AM when shift starts <= 08:00 AM)
    const earliestMins = shiftStartMins <= 8 * 60
        ? Math.min(7 * 60, Math.max(0, shiftStartMins - 30))
        : Math.max(0, shiftStartMins - 30);
    const latestMins = Math.max(18 * 60, shiftEndMins + 60);

    const currentMinutes = hour * 60 + minute;
    if (currentMinutes < earliestMins || currentMinutes >= latestMins) {
        const earlyH = String(Math.floor(earliestMins / 60)).padStart(2, '0');
        const earlyM = String(earliestMins % 60).padStart(2, '0');
        return {
            allowed: false,
            reason: `Clock-in is restricted outside official duty hours (${earlyH}:${earlyM} - ${shiftEndStr}). Current server time: ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}.`,
        };
    }

    // Late threshold: e.g., 07:30 + 30m = 08:00 AM, or 08:00 + 30m = 08:30 AM.
    // Any check-in on or before 08:00 AM (or shiftStart + gracePeriod) is On-Time Present.
    const lateThresholdMins = shiftStartMins + gracePeriodMins;
    const status: 'Present' | 'Late' = currentMinutes > lateThresholdMins ? 'Late' : 'Present';

    return { allowed: true, status };
};

export const toggleAttendance = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "User not authenticated" });

    const { action } = req.body;

    try {
        if (action === 'clock-in') {
            // Load authoritative shift & security rules directly from PostgreSQL/MySQL system_settings
            // Never trust shift rules, grace period, weekend flag, or timezone from client req.body
            const serverSettings = await getAuthoritativeSystemSettings();

            if (serverSettings.maintenanceMode) {
                return res.status(503).json({
                    message: serverSettings.maintenanceNotice || 'System is currently under maintenance. Clock-in is temporarily paused.'
                });
            }

            const officialTimezone = serverSettings.timezone || 'Asia/Manila';
            const clientTime = getClientTime(officialTimezone);
            const hour = clientTime.hour;
            const minute = clientTime.minute;
            const dayOfWeek = clientTime.dayOfWeek; // 0 = Sun, 6 = Sat
            const todayDateStr = clientTime.dateStr;

            const windowEval = evaluateClockInWindow(hour, minute, dayOfWeek, {
                shiftStart: serverSettings.shiftStart || '07:30',
                shiftEnd: serverSettings.shiftEnd || '17:00',
                gracePeriod: typeof serverSettings.gracePeriod === 'number' ? serverSettings.gracePeriod : 30,
                allowWeekendAttendance: Boolean(serverSettings.allowWeekendAttendance),
            });

            if (!windowEval.allowed) {
                return res.status(400).json({ message: windowEval.reason });
            }

            // Check if ANY record exists for today in officialTimezone (prevents UTC midnight mismatch before 8:00 AM PH time)
            const [rows]: any = await db.execute(
                'SELECT id, clock_out FROM attendance WHERE user_id = ? AND date = ? LIMIT 1',
                [userId, todayDateStr]
            );

            // If a record exists for today
            if (rows && rows.length > 0) {
                if (rows[0].clock_out !== null) {
                    return res.status(400).json({ message: "Attendance already completed for today." });
                }
                return res.status(400).json({ message: "You are already clocked in." });
            }

            const status = windowEval.status || 'Present';

            const now = new Date();
            const clockInTime = now.toLocaleTimeString('en-US', { 
                timeZone: officialTimezone,
                hour12: true, 
                hour: '2-digit', 
                minute: '2-digit' 
            });

            const notes = req.body.notes || req.body.reason || null;

            await db.execute(
                'INSERT INTO attendance (user_id, date, clock_in, status, notes, is_active, approval_status) VALUES (?, ?, ?, ?, ?, 1, \'Approved\')',
                [userId, todayDateStr, clientTime.dateTimeStr, status, notes]
            );

            // Audit Log
            await logAction(userId, 'CREATE', 'Attendance', `Clocked in for shift (Status: ${status})`);

            // Notify Admins
            const [uRows]: any = await db.execute('SELECT full_name FROM users WHERE id = ?', [userId]);
            const studentName = (uRows && uRows[0]?.full_name) || 'An OJT Student';
            await notifyAdmins('Student Clocked In', `${studentName} clocked in for shift (Status: ${status}).`, 'info');

            return res.json({ 
                success: true, 
                status, 
                clock_in: clockInTime 
            });
        } 
        
        if (action === 'clock-out') {
            // Find active attendance session for this user
            const [activeRows]: any = await db.execute(`
                SELECT id, date, clock_in 
                FROM attendance 
                WHERE user_id = ? AND (is_active = 1 OR clock_out IS NULL)
                ORDER BY id DESC LIMIT 1
            `, [userId]);

            if (!activeRows || activeRows.length === 0) {
                return res.status(404).json({ message: "No active session found to clock out." });
            }

            const activeRecord = activeRows[0];
            const serverSettings = await getAuthoritativeSystemSettings();
            const officialTimezone = serverSettings.timezone || 'Asia/Manila';
            const clientTime = getClientTime(officialTimezone);

            const recordDateStr = typeof activeRecord.date === 'string' 
                ? activeRecord.date.split('T')[0] 
                : (() => {
                    const d = new Date(activeRecord.date);
                    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                })();

            // Company Closing Cutoff calculation (shiftEnd + 90 mins allowance, default 17:00 + 90m = 18:30 / 6:30 PM)
            const shiftEndStr = serverSettings.shiftEnd || '17:00';
            const [endH, endM] = shiftEndStr.split(':').map(Number);
            const extensionMins = 90; // 1 hour 30 mins extension limit
            const cutoffTotalMins = (endH * 60 + (endM || 0)) + extensionMins;
            const cutoffH = String(Math.floor(cutoffTotalMins / 60)).padStart(2, '0');
            const cutoffM = String(cutoffTotalMins % 60).padStart(2, '0');
            const closingCutoffStr = `${recordDateStr} ${cutoffH}:${cutoffM}:00`;

            const effectiveNowStr = clientTime.dateTimeStr;
            const isPastCutoff = effectiveNowStr > closingCutoffStr;
            const effectiveClockOutStr = isPastCutoff ? closingCutoffStr : effectiveNowStr;

            // Parse both timestamps consistently as wall-clock strings in officialTimezone
            const parseWallClockMs = (str: string) => {
                const clean = str.includes('T') ? str.replace('T', ' ').slice(0, 19) : str;
                const withDate = clean.includes('-') ? clean : `${recordDateStr} ${clean}`;
                return Date.parse(withDate.replace(' ', 'T') + '+08:00');
            };
            const clockInStr = activeRecord.clock_in instanceof Date
                ? getClientTime(officialTimezone).dateTimeStr
                : String(activeRecord.clock_in || effectiveClockOutStr);
            const clockInMs = activeRecord.clock_in instanceof Date
                ? activeRecord.clock_in.getTime()
                : parseWallClockMs(clockInStr);
            const clockOutMs = parseWallClockMs(effectiveClockOutStr);
            const diffMs = (!isNaN(clockOutMs) && !isNaN(clockInMs)) ? Math.max(0, clockOutMs - clockInMs) : 0;
            const rawHours = Math.max(0, parseFloat((diffMs / (1000 * 60 * 60)).toFixed(2)));
            const totalHours = calculateCreditHours(rawHours);

            await db.execute(`
                UPDATE attendance 
                SET clock_out = ?, 
                    is_active = 0,
                    on_break = FALSE,
                    break_start = NULL,
                    total_hours = ?
                WHERE id = ?
            `, [effectiveClockOutStr, totalHours, activeRecord.id]);

            // Audit Log
            await logAction(userId, 'UPDATE', 'Attendance', `Clocked out of shift (${totalHours} credit hrs logged with 1hr lunch break policy)`);

            // Notify Admins
            const [uRows]: any = await db.execute('SELECT full_name FROM users WHERE id = ?', [userId]);
            const studentName = (uRows && uRows[0]?.full_name) || 'An OJT Student';
            await notifyAdmins('Student Clocked Out', `${studentName} clocked out of shift (${totalHours} hrs credited).`, 'info');

            return res.json({ success: true, message: "Clocked out successfully", total_hours: totalHours });
        }
    } catch (error) {
        console.error("Database Error:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};

const autoCapOvertimeAttendanceLogs = async () => {
    try {
        const serverSettings = await getAuthoritativeSystemSettings();
        const todayStr = getClientTime(serverSettings.timezone || 'Asia/Manila').dateStr;
        // Auto-close active sessions from prior Manila calendar days
        await db.execute(
            `UPDATE attendance SET is_active = 0 WHERE is_active = 1 AND date < ?`,
            [todayStr]
        );
    } catch (err) {
        // Silent error prevention for auto-capping
    }
};

export const getAllAttendance = async (req: AuthRequest, res: Response) => {
    try {
        // Auto-fix any historical logs that exceed company closing time (6:30 PM)
        await autoCapOvertimeAttendanceLogs();

        const serverSettings = await getAuthoritativeSystemSettings();
        const officialTimezone = serverSettings.timezone || 'Asia/Manila';
        const nowManila = getClientTime(officialTimezone);
        const todayStr = nowManila.dateStr;
        const holidayMap = await getHolidayDateMap(officialTimezone);
        const holidayDates = new Set(holidayMap.keys());
        const assignedCourse = await getCoordinatorAssignedCourse(req.user?.id);

        // 1. Fetch real attendance logs
        const sqlLogs = `
            SELECT a.id, a.user_id, a.date, a.clock_in, a.clock_out, a.status, a.total_hours, a.is_active,
                   a.approval_status, a.admin_remarks,
                   u.full_name as student_name, u.profile_pic, u.student_id, u.course 
            FROM attendance a 
            LEFT JOIN users u ON a.user_id = u.id 
            ORDER BY a.date DESC, a.id DESC
        `;
        const [rawLogs]: any = await db.execute(sqlLogs);
        const logs = assignedCourse
            ? (rawLogs || []).filter(
                (l: any) => String(l.course || '').trim().toLowerCase() === assignedCourse.toLowerCase()
            )
            : (rawLogs || []);

        // 2. Fetch all active student interns (scoped to coordinator's department if assigned)
        const sqlStudents = `
            SELECT id, full_name as student_name, profile_pic, student_id, course 
            FROM users 
            WHERE role = 'student' AND (is_active IS NOT FALSE) AND (is_archived IS NOT TRUE)
        `;
        const [rawStudents]: any = await db.execute(sqlStudents);
        const students = assignedCourse
            ? (rawStudents || []).filter(
                (s: any) => String(s.course || '').trim().toLowerCase() === assignedCourse.toLowerCase()
            )
            : (rawStudents || []);

        // 3. Determine unique dates to check for attendance
        const uniqueDates = new Set<string>();
        uniqueDates.add(todayStr);

        const formatDateHelper = (val: any) => {
            if (!val) return todayStr;
            if (typeof val === 'string') return val.split('T')[0];
            if (val instanceof Date) {
                const y = val.getFullYear();
                const m = String(val.getMonth() + 1).padStart(2, '0');
                const d = String(val.getDate()).padStart(2, '0');
                return `${y}-${m}-${d}`;
            }
            return String(val).split('T')[0];
        };

        logs.forEach((log: any) => {
            if (log.date) {
                uniqueDates.add(formatDateHelper(log.date));
            }
        });

        // Map logged attendance by date + user_id
        const loggedMap = new Set<string>();
        logs.forEach((log: any) => {
            const dStr = formatDateHelper(log.date);
            loggedMap.add(`${dStr}_${log.user_id}`);
        });

        // 4. Generate Absent entries for active students who didn't clock in on non-holiday weekdays
        const absentLogs: any[] = [];
        let synthId = -1;

        Array.from(uniqueDates).forEach((dateStr) => {
            const dObj = new Date(`${dateStr}T12:00:00Z`);
            const dow = dObj.getUTCDay();
            // Skip weekends (Sat/Sun) and official Holidays / Class Suspensions
            if (dow === 0 || dow === 6 || holidayDates.has(dateStr)) return;

            students.forEach((st: any) => {
                const key = `${dateStr}_${st.id}`;
                if (!loggedMap.has(key)) {
                    absentLogs.push({
                        id: synthId--,
                        user_id: st.id,
                        student_name: st.student_name,
                        profile_pic: st.profile_pic,
                        student_id: st.student_id,
                        course: st.course,
                        date: dateStr,
                        clock_in: '---',
                        clock_out: '---',
                        status: 'Absent',
                        total_hours: 0,
                        is_active: 0,
                        approval_status: 'Approved',
                        admin_remarks: null
                    });
                }
            });
        });

        // Combine real logs and absent records, sorted by date DESC, student_name ASC
        const combined = [...logs, ...absentLogs].sort((a, b) => {
            const dateA = formatDateHelper(a.date);
            const dateB = formatDateHelper(b.date);
            if (dateA !== dateB) {
                return dateB.localeCompare(dateA); // Newest dates first
            }
            return (a.student_name || '').localeCompare(b.student_name || '');
        });

        res.status(200).json({ success: true, data: combined, coordinator_scope: assignedCourse });
    } catch (err) {
        console.error("GetAllAttendance Error:", err);
        res.status(500).json({ success: false, message: "Database error" });
    }
};

export const getStudentStats = async (req: Request, res: Response) => {
    const { userId } = req.params;
    const sql = "SELECT * FROM attendance WHERE user_id = ? ORDER BY date DESC";

    try {
        const [results] = await db.execute(sql, [userId]);
        res.json({ success: true, data: results });
    } catch (err: any) {
        res.status(500).json({ success: false, error: err.message });
    }
};

export const getWeeklyReport = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ message: "Not authorized" });

        const [rows]: any = await db.execute(`
            SELECT 
                COALESCE(SUM(CASE WHEN approval_status = 'Approved' OR approval_status IS NULL THEN total_hours ELSE 0 END), 0) as accumulated_hours,
                COUNT(CASE WHEN (approval_status = 'Approved' OR approval_status IS NULL) AND (status = 'Present' OR status = 'Late') THEN 1 END) as days_present,
                COUNT(CASE WHEN (approval_status = 'Approved' OR approval_status IS NULL) AND status = 'Late' THEN 1 END) as days_late
            FROM attendance 
            WHERE user_id = ?
        `, [userId]);

        res.json(rows[0]); 
    } catch (error) {
        console.error("Report Error:", error);
        res.status(500).json({ error: "Failed to generate report" });
    }
};

export const getMyAttendanceHistory = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ message: "Not authorized" });
    }

    try {
        // Auto-fix any historical logs that exceed company closing time (6:30 PM)
        await autoCapOvertimeAttendanceLogs();

        const serverSettings = await getAuthoritativeSystemSettings();
        const officialTimezone = serverSettings.timezone || 'Asia/Manila';
        const nowManila = getClientTime(officialTimezone);
        const todayStr = nowManila.dateStr;
        const currentMonthPrefix = todayStr.slice(0, 7); // YYYY-MM

        const formatYmdInTz = (val: any): string => {
            if (!val) return todayStr;
            if (typeof val === 'string') return val.split('T')[0];
            if (val instanceof Date) {
                try {
                    const parts = new Intl.DateTimeFormat('en-CA', {
                        timeZone: officialTimezone,
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                    }).formatToParts(val);
                    const p: Record<string, string> = {};
                    parts.forEach((pt) => { p[pt.type] = pt.value; });
                    return `${p.year}-${p.month}-${p.day}`;
                } catch {
                    return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, '0')}-${String(val.getDate()).padStart(2, '0')}`;
                }
            }
            return String(val).split('T')[0];
        };

        // 1. Fetch student registration date
        const [userRows]: any = await db.execute(
            'SELECT created_at FROM users WHERE id = ?',
            [userId]
        );
        const createdYmd = userRows && userRows[0]?.created_at
            ? formatYmdInTz(userRows[0].created_at)
            : todayStr;

        // 2. Fetch all real logs for this student
        const [rows]: any = await db.execute(
            `SELECT id, user_id, date, clock_in, clock_out, status, total_hours, is_active,
                    approval_status, admin_remarks, on_break, break_start, break_minutes
             FROM attendance 
             WHERE user_id = ? 
             ORDER BY date DESC`,
            [userId]
        );

        // Normalize row dates & map existing dates logged
        const loggedDates = new Set<string>();
        const normalizedRows = (rows || []).map((log: any) => {
            const cleanDate = log.date ? formatYmdInTz(log.date) : '';
            if (cleanDate) loggedDates.add(cleanDate);
            return { ...log, date: cleanDate || log.date };
        });

        // 3. Synthesize Absent records for past weekdays (Mon-Fri) excluding official Holidays & Suspensions
        const holidayMap = await getHolidayDateMap(officialTimezone);
        const holidayDates = new Set(holidayMap.keys());
        let holidaysSkipped = 0;

        const absentLogs: any[] = [];
        const startDate = new Date(`${createdYmd}T12:00:00Z`);
        const endDate = new Date(`${todayStr}T12:00:00Z`);

        let iterDate = new Date(startDate);
        let synthId = -100;

        while (iterDate <= endDate) {
            const dayOfWeek = iterDate.getUTCDay(); // 0 = Sun, 6 = Sat
            const year = iterDate.getUTCFullYear();
            const month = String(iterDate.getUTCMonth() + 1).padStart(2, '0');
            const day = String(iterDate.getUTCDate()).padStart(2, '0');
            const dateStr = `${year}-${month}-${day}`;

            if (dayOfWeek !== 0 && dayOfWeek !== 6 && holidayDates.has(dateStr)) {
                holidaysSkipped += 1;
            } else if (shouldCountAsMissedWeekday(dateStr, dayOfWeek, todayStr, nowManila.hour, loggedDates, holidayDates)) {
                absentLogs.push({
                    id: synthId--,
                    user_id: userId,
                    date: dateStr,
                    clock_in: '---',
                    clock_out: '---',
                    status: 'Absent',
                    total_hours: 0,
                    is_active: 0,
                    approval_status: 'Approved',
                    admin_remarks: null
                });
            }

            iterDate.setUTCDate(iterDate.getUTCDate() + 1);
        }

        // Combine real logs and absent records, sorted DESC by date
        const combined = [...normalizedRows, ...absentLogs].sort((a, b) => {
            const dateA = typeof a.date === 'string' ? a.date.split('T')[0] : String(a.date);
            const dateB = typeof b.date === 'string' ? b.date.split('T')[0] : String(b.date);
            return dateB.localeCompare(dateA);
        });

        // 4. Build lifetime + monthly absence summary from account creation to today
        const allAbsentDates = combined
            .filter((entry: any) => String(entry.status || '').toLowerCase() === 'absent' && entry.date)
            .map((entry: any) => String(entry.date).split('T')[0]);

        const monthMap = new Map<string, string[]>();
        allAbsentDates.forEach((dStr: string) => {
            const mk = dStr.slice(0, 7);
            if (!monthMap.has(mk)) monthMap.set(mk, []);
            monthMap.get(mk)!.push(dStr);
        });

        const monthlyBreakdown = Array.from(monthMap.entries())
            .sort((a, b) => b[0].localeCompare(a[0]))
            .map(([monthKey, dates]) => {
                const [y, m] = monthKey.split('-').map(Number);
                const labelDate = new Date(Date.UTC(y || 2026, (m || 1) - 1, 15));
                const monthLabel = labelDate.toLocaleDateString('en-US', {
                    month: 'long',
                    year: 'numeric',
                    timeZone: 'UTC',
                });
                return {
                    monthKey,
                    monthLabel,
                    count: dates.length,
                    dates: dates.sort((a, b) => b.localeCompare(a)),
                };
            });

        const thisMonthAbsences = allAbsentDates.filter((d: string) => d.startsWith(currentMonthPrefix)).length;

        res.json({
            success: true,
            data: combined,
            absence_summary: {
                account_created_at: createdYmd,
                total_absences: allAbsentDates.length,
                this_month_absences: thisMonthAbsences,
                holidays_excluded: holidaysSkipped,
                current_month_key: currentMonthPrefix,
                monthly_breakdown: monthlyBreakdown,
            },
        });
    } catch (error) {
        console.error("History Error:", error);
        res.status(500).json({ message: "Error fetching your history" });
    }
};

/**
 * POST /api/attendance/request-manual
 * Student requests a manual attendance log (e.g., fieldwork, forgot to clock in)
 * Defaults to approval_status = 'Pending'
 */
export const requestManualAttendance = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "User not authenticated" });

    const { date, clock_in, clock_out, status, reason } = req.body;

    if (!date || !clock_in || !clock_out) {
        return res.status(400).json({ message: "Date, clock in, and clock out times are required." });
    }

    try {
        const start = new Date(`${date} ${clock_in}`);
        const end = new Date(`${date} ${clock_out}`);
        
        const diffInMs = end.getTime() - start.getTime();
        const rawHours = parseFloat((diffInMs / (1000 * 60 * 60)).toFixed(2));

        if (rawHours <= 0) {
            return res.status(400).json({ message: "Clock out time must be after clock in time." });
        }

        // Apply 1-hour lunch break deduction if raw shift >= 5.0 hours
        const totalHours = calculateCreditHours(rawHours);

        const sql = `
            INSERT INTO attendance (user_id, date, clock_in, clock_out, status, total_hours, is_active, approval_status, admin_remarks) 
            VALUES (?, ?, ?, ?, ?, ?, 0, 'Pending', ?)
        `;

        await db.execute(sql, [userId, date, clock_in, clock_out, status || 'Present', totalHours, reason || null]);

        // Audit Log
        await logAction(userId, 'CREATE', 'Attendance', `Requested manual attendance for ${date} (${totalHours} credit hrs, Pending Approval)`);

        // Notify Admins
        const [uRows]: any = await db.execute('SELECT full_name FROM users WHERE id = ?', [userId]);
        const studentName = (uRows && uRows[0]?.full_name) || 'An OJT Student';
        await notifyAdmins('Manual Attendance Request', `${studentName} submitted a manual log request for ${date} (${totalHours} hrs).`, 'warning');

        return res.json({ 
            success: true, 
            message: "Manual attendance request submitted for admin review!",
            totalHours 
        });
    } catch (error) {
        console.error("Manual Request Error:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};

/**
 * PUT /api/attendance/:id/approve
 * Admin approves a pending attendance log
 */
export const approveAttendance = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const adminId = req.user?.id || 0;

    try {
        const [rows]: any = await db.execute('SELECT a.*, u.full_name FROM attendance a LEFT JOIN users u ON a.user_id = u.id WHERE a.id = ?', [id]);
        if (!rows || rows.length === 0) {
            return res.status(404).json({ message: "Attendance record not found." });
        }

        const record = rows[0];

        await db.execute(`
            UPDATE attendance 
            SET approval_status = 'Approved',
                admin_remarks = NULL 
            WHERE id = ?
        `, [id]);

        await logAction(adminId, 'UPDATE', 'Attendance', `Approved manual attendance record #${id} for ${record.full_name} (${record.total_hours} hrs)`);

        return res.json({ success: true, message: `Approved attendance log for ${record.full_name}.` });
    } catch (error) {
        console.error("Approve Attendance Error:", error);
        res.status(500).json({ message: "Failed to approve attendance log." });
    }
};

/**
 * PUT /api/attendance/:id/reject
 * Admin rejects a pending attendance log with optional remarks
 */
export const rejectAttendance = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const adminId = req.user?.id || 0;
    const { admin_remarks } = req.body;

    try {
        const [rows]: any = await db.execute('SELECT a.*, u.full_name FROM attendance a LEFT JOIN users u ON a.user_id = u.id WHERE a.id = ?', [id]);
        if (!rows || rows.length === 0) {
            return res.status(404).json({ message: "Attendance record not found." });
        }

        const record = rows[0];

        await db.execute(`
            UPDATE attendance 
            SET approval_status = 'Rejected',
                admin_remarks = ?
            WHERE id = ?
        `, [admin_remarks || 'Rejected by administrator', id]);

        await logAction(adminId, 'UPDATE', 'Attendance', `Rejected manual attendance record #${id} for ${record.full_name}. Reason: ${admin_remarks || 'None'}`);

        return res.json({ success: true, message: `Rejected attendance log for ${record.full_name}.` });
    } catch (error) {
        console.error("Reject Attendance Error:", error);
        res.status(500).json({ message: "Failed to reject attendance log." });
    }
};

export const addManualLog = async (req: AuthRequest, res: Response) => {
    const authUserId = req.user?.id;
    if (!authUserId) return res.status(401).json({ message: "User not authenticated" });

    const isAdmin = req.user?.role?.toLowerCase() === 'admin';
    const targetUserId = isAdmin && (req.body.user_id || req.body.student_id)
        ? Number(req.body.user_id || req.body.student_id)
        : authUserId;

    const { date, clock_in, clock_out, status, admin_remarks } = req.body;

    try {
        const start = new Date(`${date} ${clock_in}`);
        const end = new Date(`${date} ${clock_out}`);
        
        const diffInMs = end.getTime() - start.getTime();
        const rawHours = parseFloat((diffInMs / (1000 * 60 * 60)).toFixed(2));

        if (isNaN(rawHours) || rawHours < 0) {
            return res.status(400).json({ message: "Clock out time must be after clock in time." });
        }

        // Apply 1-hour lunch break deduction if raw shift >= 5.0 hours
        const totalHours = calculateCreditHours(rawHours);

        const sql = `
            INSERT INTO attendance (user_id, date, clock_in, clock_out, status, total_hours, is_active, approval_status, admin_remarks) 
            VALUES (?, ?, ?, ?, ?, ?, 0, 'Approved', ?)
        `;

        await db.execute(sql, [targetUserId, date, clock_in, clock_out, status || 'Present', totalHours, admin_remarks || null]);

        if (isAdmin) {
            await logAction(authUserId, 'CREATE', 'Attendance', `Added manual attendance log for intern #${targetUserId} on ${date} (${totalHours} hrs)`);
        }

        return res.json({ 
            success: true, 
            message: "Manual attendance logged successfully!",
            totalHours 
        });

    } catch (error) {
        console.error("Manual Log Error:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};

export const manualAttendanceLog = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;
    const { date, clock_in, clock_out, status } = req.body;

    try {
        const [existing]: any = await db.execute(
            'SELECT id FROM attendance WHERE user_id = ? AND date = ? LIMIT 1',
            [userId, date]
        );

        if (existing.length > 0) {
            return res.status(400).json({ 
                message: `Attendance record already exists for ${date}.` 
            });
        }

        const start = new Date(`${date} ${clock_in}`);
        const end = new Date(`${date} ${clock_out}`);
        const diffInMs = end.getTime() - start.getTime();
        const rawHours = Math.max(0, parseFloat((diffInMs / (1000 * 60 * 60)).toFixed(2)));
        const totalHours = calculateCreditHours(rawHours);

        await db.execute(`
            INSERT INTO attendance (user_id, date, clock_in, clock_out, status, total_hours, is_active, approval_status)
            VALUES (?, ?, ?, ?, ?, ?, 0, 'Approved')
        `, [userId, date, clock_in, clock_out, status, totalHours]);

        return res.json({ success: true, message: "Manual entry saved successfully." });
    } catch (error) {
        console.error("Manual Log Error:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};

export const bulkApproveAttendance = async (req: AuthRequest, res: Response) => {
    const { ids, status } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ message: "No attendance record IDs provided for bulk approval." });
    }

    const targetStatus = status || 'Present';
    try {
        const placeholders = ids.map(() => '?').join(',');
        await db.execute(
            `UPDATE attendance SET status = ?, approval_status = 'Approved' WHERE id IN (${placeholders})`,
            [targetStatus, ...ids]
        );

        await logAction(req.user?.id || 0, 'UPDATE', 'Attendance', `Bulk updated ${ids.length} attendance records to status: ${targetStatus}`);
        return res.json({ success: true, message: `Successfully updated ${ids.length} attendance records to "${targetStatus}".` });
    } catch (error) {
        console.error("Bulk Approve Error:", error);
        return res.status(500).json({ message: "Failed to update attendance status in bulk." });
    }
};