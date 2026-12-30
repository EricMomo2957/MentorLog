import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import db from '../config/db';
import { logAction } from '../utils/logger';
import pool from '../config/db';
import { sendNotificationEmail } from '../utils/mailer';
import {
    invalidateServerSettingsCache,
    getAuthoritativeSystemSettings,
    resolveRequiredHoursForCourse,
    getCoordinatorAssignedCourse,
} from '../utils/systemSettings';
import {
    buildPhilippineHolidaysForYear,
    getHolidayDateMap,
    shouldCountAsMissedWeekday,
} from '../utils/holidays';

/**
 * 1. FETCH ALL USERS
 * GET: /api/admin/users/all
 */
export const getAllUsers = async (req: Request, res: Response) => {
    try {
        const [rows]: any = await db.execute(
            'SELECT id, full_name, email, phone, student_id, course, year_level, profile_pic, role, ojt_hours_required, is_active, created_at FROM users ORDER BY created_at DESC'
        );
        res.status(200).json({ success: true, data: rows });
    } catch (error) {
        console.error("Fetch All Users Error:", error);
        res.status(500).json({ success: false, message: "Error fetching all users" });
    }
};

/**
 * 2. DASHBOARD SUMMARY
 */
export const getStudentSummary = async (req: Request, res: Response) => {
    try {
        const query = `
            SELECT 
                u.id, 
                u.full_name, 
                u.email,
                u.phone,
                u.profile_pic,
                COALESCE(SUM(TIMESTAMPDIFF(HOUR, a.clock_in, a.clock_out)), 0) AS total_hours
            FROM users u
            LEFT JOIN attendance a ON u.id = a.user_id
            WHERE u.role = 'student'
            GROUP BY u.id, u.full_name, u.email, u.phone, u.profile_pic
        `;

        const [rows] = await db.execute(query);
        res.status(200).json({ success: true, data: rows });
    } catch (error) {
        console.error("Dashboard Summary Error:", error);
        res.status(500).json({ success: false, message: 'Error fetching dashboard summary' });
    }
};

/**
 * 3. STUDENT DIRECTORY (FETCH ONLY STUDENTS WITH RENDERED HOURS, ABSENCES, HOLIDAYS & COORDINATOR SCOPE)
 */
export const getAllStudents = async (req: Request, res: Response) => {
    try {
        const authUser = (req as any).user;
        const assignedCourse = await getCoordinatorAssignedCourse(authUser?.id);

        const [rawRows]: any = await db.execute(
            'SELECT * FROM users WHERE role = "student" ORDER BY created_at DESC'
        );

        const rows = assignedCourse
            ? (rawRows || []).filter(
                (u: any) => String(u.course || '').trim().toLowerCase() === assignedCourse.toLowerCase()
            )
            : (rawRows || []);

        // Fetch attendance aggregates & official holiday exclusions
        const [attRows]: any = await db.execute(
            `SELECT user_id, date, status, total_hours, approval_status
             FROM attendance`
        );

        const tz = 'Asia/Manila';
        const holidayMap = await getHolidayDateMap(tz);
        const holidayDates = new Set(holidayMap.keys());
        const formatYmdTz = (val: any): string => {
            if (!val) return '';
            if (typeof val === 'string') return val.split('T')[0];
            if (val instanceof Date) {
                try {
                    const parts = new Intl.DateTimeFormat('en-CA', {
                        timeZone: tz,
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

        const nowParts = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            hour12: false,
        }).formatToParts(new Date());
        const np: Record<string, string> = {};
        nowParts.forEach((pt) => { np[pt.type] = pt.value; });
        const todayStr = `${np.year}-${np.month}-${np.day}`;
        const currentHour = parseInt(np.hour || '0', 10) % 24;
        const currentMonthPrefix = todayStr.slice(0, 7);

        // Group attendance stats by student user_id
        const statsByUser = new Map<
            number,
            {
                renderedHours: number;
                loggedDates: Set<string>;
                explicitAbsentDates: Set<string>;
                lastLogDate: string | null;
            }
        >();

        (attRows || []).forEach((a: any) => {
            const uid = Number(a.user_id);
            if (!statsByUser.has(uid)) {
                statsByUser.set(uid, {
                    renderedHours: 0,
                    loggedDates: new Set(),
                    explicitAbsentDates: new Set(),
                    lastLogDate: null,
                });
            }
            const bucket = statsByUser.get(uid)!;
            const dStr = formatYmdTz(a.date);
            if (dStr) {
                bucket.loggedDates.add(dStr);
                if (!bucket.lastLogDate || dStr > bucket.lastLogDate) {
                    bucket.lastLogDate = dStr;
                }
            }
            if (!a.approval_status || a.approval_status === 'Approved') {
                bucket.renderedHours += Number(a.total_hours) || 0;
            }
            if (String(a.status || '').toLowerCase() === 'absent' && dStr) {
                bucket.explicitAbsentDates.add(dStr);
            }
        });

        const MONTH_NAMES = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December',
        ];

        const deriveSemester = (batch: string | null | undefined, monthIdx: number, yearNum: number): string => {
            if (batch && batch.trim()) return batch.trim();
            if (monthIdx >= 7 && monthIdx <= 11) return `1st Sem AY ${yearNum}-${yearNum + 1}`;
            if (monthIdx >= 0 && monthIdx <= 4) return `2nd Sem AY ${yearNum - 1}-${yearNum}`;
            return `Summer Term ${yearNum}`;
        };

        // Omit password hashes & attach schedule/hours/absence metadata
        const cleanedRows = (rows || []).map((user: any) => {
            delete user.password;
            const uid = Number(user.id);
            const bucket = statsByUser.get(uid);
            const createdYmd = user.created_at ? formatYmdTz(user.created_at) : todayStr;
            const [yStr, mStr] = createdYmd.split('-');
            const yearNum = parseInt(yStr, 10) || new Date().getFullYear();
            const monthIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || 1) - 1));
            const enrollmentMonth = MONTH_NAMES[monthIdx];
            const semesterLabel = deriveSemester(user.ojt_batch, monthIdx, yearNum);

            // Compute lifetime & current-month absences from account creation to today (weekdays only)
            let totalAbsences = 0;
            let thisMonthAbsences = 0;
            const startD = new Date(`${createdYmd}T12:00:00Z`);
            const endD = new Date(`${todayStr}T12:00:00Z`);
            const iter = new Date(startD);
            const loggedSet = bucket?.loggedDates || new Set<string>();
            const explicitAbsSet = bucket?.explicitAbsentDates || new Set<string>();

            while (iter <= endD) {
                const dow = iter.getUTCDay();
                const dStr = `${iter.getUTCFullYear()}-${String(iter.getUTCMonth() + 1).padStart(2, '0')}-${String(iter.getUTCDate()).padStart(2, '0')}`;
                const isMissed = shouldCountAsMissedWeekday(dStr, dow, todayStr, currentHour, loggedSet, holidayDates);
                const isExplicitAbsent = dow !== 0 && dow !== 6 && !holidayDates.has(dStr) && explicitAbsSet.has(dStr);
                if (isMissed || isExplicitAbsent) {
                    totalAbsences += 1;
                    if (dStr.startsWith(currentMonthPrefix)) {
                        thisMonthAbsences += 1;
                    }
                }
                iter.setUTCDate(iter.getUTCDate() + 1);
            }

            return {
                ...user,
                rendered_hours: parseFloat((bucket?.renderedHours || 0).toFixed(2)),
                total_absences: totalAbsences,
                this_month_absences: thisMonthAbsences,
                enrollment_date: createdYmd,
                enrollment_month: enrollmentMonth,
                enrollment_year: yearNum,
                semester: semesterLabel,
                last_log_date: bucket?.lastLogDate || null,
            };
        });

        res.status(200).json({ success: true, data: cleanedRows, coordinator_scope: assignedCourse });
    } catch (error) {
        console.error("Fetch Students Error:", error);
        res.status(500).json({ success: false, message: "Error fetching students" });
    }
};

/**
 * 4. UPDATE STUDENT
 */
export const updateStudent = async (req: Request, res: Response) => {
    const { id } = req.params;
    const { 
        full_name, 
        member_title,
        first_name,
        middle_name,
        last_name,
        id_number,
        student_id, 
        email,
        phone, 
        date_of_birth,
        age,
        gender,
        civil_status,
        address,
        school_name,
        course, 
        year_level,
        it_position,
        ojt_hours_required,
        supervisor_name,
        supervisor_designation,
        supervisor_email,
        supervisor_phone,
        supervisor_department,
        emergency_contact_name,
        emergency_contact_relationship,
        emergency_contact_phone,
        emergency_contact_address,
        ojt_batch,
        is_archived
    } = req.body;

    try {
        let computedFullName = full_name;
        if (!computedFullName && (first_name || last_name)) {
            computedFullName = `${first_name || ''} ${middle_name ? middle_name + ' ' : ''}${last_name || ''}`.trim();
        }

        await db.execute(
            `UPDATE users 
             SET full_name = COALESCE(?, full_name), 
                 member_title = COALESCE(?, member_title),
                 first_name = COALESCE(?, first_name),
                 middle_name = COALESCE(?, middle_name),
                 last_name = COALESCE(?, last_name),
                 id_number = COALESCE(?, id_number),
                 student_id = COALESCE(?, student_id),
                 email = COALESCE(?, email),
                 phone = COALESCE(?, phone),
                 date_of_birth = COALESCE(?, date_of_birth),
                 age = COALESCE(?, age),
                 gender = COALESCE(?, gender),
                 civil_status = COALESCE(?, civil_status),
                 address = COALESCE(?, address),
                 school_name = COALESCE(?, school_name),
                 course = COALESCE(?, course), 
                 year_level = COALESCE(?, year_level),
                 it_position = COALESCE(?, it_position),
                 ojt_hours_required = COALESCE(?, ojt_hours_required),
                 supervisor_name = COALESCE(?, supervisor_name),
                 supervisor_designation = COALESCE(?, supervisor_designation),
                 supervisor_email = COALESCE(?, supervisor_email),
                 supervisor_phone = COALESCE(?, supervisor_phone),
                 supervisor_department = COALESCE(?, supervisor_department),
                 emergency_contact_name = COALESCE(?, emergency_contact_name),
                 emergency_contact_relationship = COALESCE(?, emergency_contact_relationship),
                 emergency_contact_phone = COALESCE(?, emergency_contact_phone),
                 emergency_contact_address = COALESCE(?, emergency_contact_address),
                 ojt_batch = COALESCE(?, ojt_batch),
                 is_archived = COALESCE(?, is_archived)
             WHERE id = ? AND role = "student"`,
            [
                computedFullName || null,
                member_title || null,
                first_name || null,
                middle_name || null,
                last_name || null,
                id_number || student_id || null,
                student_id || id_number || null,
                email || null,
                phone || null,
                date_of_birth || null,
                age || null,
                gender || null,
                civil_status || null,
                address || null,
                school_name || null,
                course || null, 
                year_level || null,
                it_position || null,
                ojt_hours_required !== undefined ? ojt_hours_required : null,
                supervisor_name !== undefined ? supervisor_name : null,
                supervisor_designation !== undefined ? supervisor_designation : null,
                supervisor_email !== undefined ? supervisor_email : null,
                supervisor_phone !== undefined ? supervisor_phone : null,
                supervisor_department !== undefined ? supervisor_department : null,
                emergency_contact_name !== undefined ? emergency_contact_name : null,
                emergency_contact_relationship !== undefined ? emergency_contact_relationship : null,
                emergency_contact_phone !== undefined ? emergency_contact_phone : null,
                emergency_contact_address !== undefined ? emergency_contact_address : null,
                ojt_batch !== undefined ? ojt_batch : null,
                is_archived !== undefined ? Boolean(is_archived) : null,
                id
            ]
        );

        await logAction(
            (req as any).user?.id || 0, 
            'UPDATE', 
            'Student Management', 
            `Updated student record: ${computedFullName || id}`
        );

        res.status(200).json({ 
            success: true, 
            message: "Student updated successfully and logged." 
        });

    } catch (error) {
        console.error("Update Student Error:", error);
        res.status(500).json({ 
            success: false, 
            message: "Error updating student" 
        });
    }
};

/**
 * 5. DELETE STUDENT
 */
export const deleteStudent = async (req: Request, res: Response) => {
    const { id } = req.params;
    try {
        await db.execute('DELETE FROM users WHERE id = ? AND role = "student"', [id]);
        res.status(200).json({ success: true, message: "Student deleted successfully" });
    } catch (error) {
        console.error("Delete Student Error:", error);
        res.status(500).json({ success: false, message: "Error deleting student" });
    }
};

/**
 * 6. ADMIN MIDDLEWARE
 */
export const adminOnly = (req: any, res: any, next: any) => {
    const role = req.user?.role?.toLowerCase();

    if (req.user && (role === 'admin' || role === 'mentor')) {
        next(); 
    } else {
        return res.status(403).json({ message: "Access denied. Admins only." });
    }
};

/**
 * 7. UPDATE ADMIN PROFILE
 */
export const updateAdminProfile = async (req: Request, res: Response) => {
    const { id } = req.params;
    const { full_name, email, student_id } = req.body; 

    try {
        await db.execute(
            'UPDATE users SET full_name = ?, email = ?, student_id = ? WHERE id = ? AND role = "admin"',
            [full_name, email, student_id, id]
        );
        res.status(200).json({ success: true, message: "Admin profile updated successfully" });
    } catch (error) {
        console.error("Update Admin Error:", error);
        res.status(500).json({ success: false, message: "Error updating admin profile" });
    }
};

/**
 * 8. GET AUDIT LOGS
 */
export const getAuditLogs = async (req: Request, res: Response) => {
    try {
        const [rows] = await pool.query(`
            SELECT 
                al.*, 
                u.full_name as admin_name,
                u.profile_pic 
            FROM audit_logs al
            LEFT JOIN users u ON al.user_id = u.id 
            ORDER BY al.created_at DESC
        `);
        res.status(200).json(rows);
    } catch (error) {
        res.status(500).json({ message: "Error fetching logs" });
    }
};

/**
 * 9. CREATE STUDENT DIRECTLY (ADMIN)
 * POST: /api/admin/students
 */
export const createStudent = async (req: Request, res: Response) => {
    const {
        full_name,
        email,
        password,
        student_id,
        id_number,
        school_name,
        course,
        year_level,
        it_position,
        ojt_hours_required,
        ojt_batch,
        phone,
        supervisor_name,
    } = req.body;

    if (!full_name || !email || !password) {
        return res.status(400).json({
            success: false,
            message: 'Full name, email, and initial password are required.',
        });
    }

    try {
        const [existing]: any = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
        if (existing && existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'A user with this email address already exists.',
            });
        }

        const hashedPassword = await bcrypt.hash(String(password), 10);
        const parts = String(full_name).trim().split(/\s+/);
        const firstName = parts[0] || full_name;
        const lastName = parts.length > 1 ? parts[parts.length - 1] : '';
        const middleName = parts.length > 2 ? parts.slice(1, -1).join(' ') : null;
        const finalId = student_id || id_number || `INT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

        const serverSettings = await getAuthoritativeSystemSettings();
        const finalCourse = course || 'BS Information Technology';
        const resolvedHours =
            ojt_hours_required !== undefined && Number(ojt_hours_required) > 0
                ? Number(ojt_hours_required)
                : resolveRequiredHoursForCourse(finalCourse, serverSettings);
        const finalBatch = (ojt_batch && String(ojt_batch).trim()) || serverSettings.defaultOjtBatch;

        const [result]: any = await db.execute(
            `INSERT INTO users (
                first_name, middle_name, last_name, full_name, email, password,
                student_id, id_number, school_name, course, year_level, it_position,
                ojt_hours_required, ojt_batch, is_archived, phone, supervisor_name, role
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                firstName,
                middleName,
                lastName,
                full_name.trim(),
                email.trim().toLowerCase(),
                hashedPassword,
                finalId,
                finalId,
                school_name || null,
                finalCourse,
                year_level || '4th Year',
                it_position || 'Software Engineer / Developer',
                resolvedHours,
                finalBatch,
                false,
                phone || null,
                supervisor_name || null,
                'student',
            ]
        );

        await logAction(
            (req as any).user?.id,
            'CREATE',
            'Student Management',
            `Created OJT intern account: ${full_name} (${email})`
        );

        res.status(201).json({
            success: true,
            message: 'Student intern account created successfully.',
            id: result?.insertId,
        });
    } catch (error) {
        console.error('Create Student Error:', error);
        res.status(500).json({ success: false, message: 'Failed to create student account.' });
    }
};

/**
 * 10. GET / PUT SYSTEM SETTINGS (DB-SYNCED)
 */
export const getSystemSettings = async (_req: Request, res: Response) => {
    try {
        const [rows]: any = await db.execute(
            'SELECT setting_value, updated_at FROM system_settings WHERE setting_key = ?',
            ['admin_global_settings']
        );
        if (rows && rows.length > 0) {
            const parsed = JSON.parse(rows[0].setting_value);
            return res.status(200).json({ success: true, data: parsed, updated_at: rows[0].updated_at });
        }
        return res.status(200).json({ success: true, data: null });
    } catch (error) {
        console.error('Get System Settings Error:', error);
        return res.status(200).json({ success: true, data: null });
    }
};

export const updateSystemSettings = async (req: Request, res: Response) => {
    const settingsPayload = req.body;
    if (!settingsPayload || typeof settingsPayload !== 'object') {
        return res.status(400).json({ success: false, message: 'Invalid settings payload.' });
    }

    try {
        const serialized = JSON.stringify(settingsPayload);
        const [existing]: any = await db.execute(
            'SELECT setting_key FROM system_settings WHERE setting_key = ?',
            ['admin_global_settings']
        );

        if (existing && existing.length > 0) {
            await db.execute(
                'UPDATE system_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?',
                [serialized, 'admin_global_settings']
            );
        } else {
            await db.execute(
                'INSERT INTO system_settings (setting_key, setting_value) VALUES (?, ?)',
                ['admin_global_settings', serialized]
            );
        }

        invalidateServerSettingsCache();

        await logAction(
            (req as any).user?.id,
            'UPDATE',
            'System Settings',
            'Updated global MentorLog configuration settings'
        );

        res.status(200).json({ success: true, message: 'System settings saved to database.' });
    } catch (error) {
        console.error('Update System Settings Error:', error);
        res.status(500).json({ success: false, message: 'Failed to persist system settings.' });
    }
};

/**
 * 11. BULK CSV IMPORT STUDENTS (ADMIN)
 * POST: /api/admin/students/bulk-import
 */
export const bulkImportStudents = async (req: Request, res: Response) => {
    const { students, defaultBatch, defaultPassword } = req.body;
    if (!Array.isArray(students) || students.length === 0) {
        return res.status(400).json({ success: false, message: 'Please provide at least one student row to import.' });
    }

    try {
        const serverSettings = await getAuthoritativeSystemSettings();
        const fallbackBatch = (defaultBatch && String(defaultBatch).trim()) || serverSettings.defaultOjtBatch;
        const fallbackPassword = (defaultPassword && String(defaultPassword).trim()) || 'MentorLog2026!';
        const defaultHashed = await bcrypt.hash(fallbackPassword, 10);

        let createdCount = 0;
        let skippedCount = 0;
        const errors: string[] = [];

        for (let i = 0; i < students.length; i++) {
            const row = students[i] || {};
            const fullName = String(row.full_name || row.name || '').trim();
            const email = String(row.email || '').trim().toLowerCase();

            if (!fullName || !email || !email.includes('@')) {
                skippedCount++;
                errors.push(`Row ${i + 1}: Missing valid full_name or email.`);
                continue;
            }

            const [existing]: any = await db.execute('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
            if (existing && existing.length > 0) {
                skippedCount++;
                errors.push(`Row ${i + 1} (${email}): Email already registered.`);
                continue;
            }

            const course = String(row.course || 'BS Information Technology').trim();
            const explicitHours = Number(row.ojt_hours_required || row.required_hours || 0);
            const requiredHours =
                explicitHours > 0 ? explicitHours : resolveRequiredHoursForCourse(course, serverSettings);
            const batch = String(row.ojt_batch || row.batch || fallbackBatch).trim();
            const rowPass = row.password ? await bcrypt.hash(String(row.password), 10) : defaultHashed;

            const parts = fullName.split(/\s+/);
            const firstName = parts[0] || fullName;
            const lastName = parts.length > 1 ? parts[parts.length - 1] : '';
            const middleName = parts.length > 2 ? parts.slice(1, -1).join(' ') : null;
            const studentId =
                String(row.student_id || row.id_number || '').trim() ||
                `INT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

            await db.execute(
                `INSERT INTO users (
                    first_name, middle_name, last_name, full_name, email, password,
                    student_id, id_number, school_name, course, year_level, it_position,
                    ojt_hours_required, ojt_batch, is_archived, phone, supervisor_name, supervisor_email, role
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    firstName,
                    middleName,
                    lastName,
                    fullName,
                    email,
                    rowPass,
                    studentId,
                    studentId,
                    row.school_name || null,
                    course,
                    row.year_level || '4th Year',
                    row.it_position || 'Software Engineer / Developer',
                    requiredHours,
                    batch,
                    false,
                    row.phone || null,
                    row.supervisor_name || null,
                    row.supervisor_email || null,
                    'student',
                ]
            );
            createdCount++;
        }

        await logAction(
            (req as any).user?.id,
            'CREATE',
            'Student Management',
            `Bulk imported ${createdCount} OJT interns (${skippedCount} skipped) into batch "${fallbackBatch}"`
        );

        res.status(200).json({
            success: true,
            createdCount,
            skippedCount,
            errors: errors.slice(0, 15),
            message: `Imported ${createdCount} intern${createdCount === 1 ? '' : 's'}${skippedCount > 0 ? ` (${skippedCount} skipped)` : ''}.`,
        });
    } catch (error) {
        console.error('Bulk Import Students Error:', error);
        res.status(500).json({ success: false, message: 'Failed to bulk import students.' });
    }
};

/**
 * 12. ARCHIVE / UNARCHIVE STUDENTS OR AN ENTIRE COHORT BATCH (ADMIN)
 * POST: /api/admin/students/archive
 */
export const archiveStudents = async (req: Request, res: Response) => {
    const { studentIds, batch, archived } = req.body;
    const isArchivedFlag = Boolean(archived);

    try {
        if (batch && String(batch).trim()) {
            await db.execute(
                `UPDATE users SET is_archived = ? WHERE LOWER(role) = 'student' AND ojt_batch = ?`,
                [isArchivedFlag, String(batch).trim()]
            );
            await logAction(
                (req as any).user?.id,
                'UPDATE',
                'Cohort Archive',
                `${isArchivedFlag ? 'Archived' : 'Restored'} cohort batch: ${batch}`
            );
            return res.json({
                success: true,
                message: `Batch "${batch}" has been ${isArchivedFlag ? 'archived' : 'restored to active'}.`,
            });
        }

        if (Array.isArray(studentIds) && studentIds.length > 0) {
            for (const sid of studentIds) {
                await db.execute(
                    `UPDATE users SET is_archived = ? WHERE id = ? AND LOWER(role) = 'student'`,
                    [isArchivedFlag, Number(sid)]
                );
            }
            await logAction(
                (req as any).user?.id,
                'UPDATE',
                'Cohort Archive',
                `${isArchivedFlag ? 'Archived' : 'Restored'} ${studentIds.length} intern(s)`
            );
            return res.json({
                success: true,
                message: `${studentIds.length} intern${studentIds.length > 1 ? 's' : ''} ${isArchivedFlag ? 'archived' : 'restored'}.`,
            });
        }

        return res.status(400).json({ success: false, message: 'Provide studentIds or a batch name.' });
    } catch (error) {
        console.error('Archive Students Error:', error);
        res.status(500).json({ success: false, message: 'Failed to update archive status.' });
    }
};

/**
 * 13. COMPLETE OJT CLEARANCE PACK DATA (STUDENT SELF OR ADMIN)
 * GET: /api/admin/clearance-pack/mine  OR  /api/admin/clearance-pack/:studentId
 */
export const getClearancePackData = async (req: Request, res: Response) => {
    try {
        const authUser = (req as any).user;
        const paramId = req.params.studentId;
        const targetStudentId =
            paramId && paramId !== 'mine' && authUser?.role === 'admin'
                ? Number(paramId)
                : Number(authUser?.id);

        if (!targetStudentId) {
            return res.status(400).json({ success: false, message: 'Invalid student target.' });
        }

        const [uRows]: any = await db.execute('SELECT * FROM users WHERE id = ? LIMIT 1', [targetStudentId]);
        if (!uRows || uRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Student not found.' });
        }
        const student = { ...uRows[0] };
        delete student.password;

        const [attendanceRows]: any = await db.execute(
            `SELECT id, date, clock_in, clock_out, status, total_hours, approval_status
             FROM attendance WHERE user_id = ? ORDER BY date ASC`,
            [targetStudentId]
        );

        const [journalRows]: any = await db.execute(
            `SELECT id, week_number, start_date, end_date, total_hours_rendered, tasks_completed,
                    skills_acquired, challenges_and_solutions, status, mentor_feedback, mentor_rating, reviewed_at
             FROM weekly_journals WHERE student_id = ? ORDER BY week_number ASC`,
            [targetStudentId]
        );

        const [evalRows]: any = await db.execute(
            `SELECT * FROM evaluations WHERE student_id = ? ORDER BY created_at DESC`,
            [targetStudentId]
        );

        const [docRows]: any = await db.execute(
            `SELECT id, document_type, status, original_name, submitted_at
             FROM document_submissions WHERE student_id = ? ORDER BY submitted_at DESC`,
            [targetStudentId]
        );

        const [signoffRows]: any = await db.execute(
            `SELECT id, supervisor_name, signed_by_name, signed_designation, signature_data, remarks, evaluation_rating, status, signed_at
             FROM supervisor_signoff_links WHERE student_id = ? AND status = 'Signed' ORDER BY signed_at DESC LIMIT 3`,
            [targetStudentId]
        );

        const approvedLogs = (attendanceRows || []).filter(
            (a: any) => !a.approval_status || a.approval_status === 'Approved'
        );
        const totalHours = approvedLogs.reduce((sum: number, l: any) => sum + (Number(l.total_hours) || 0), 0);

        res.json({
            success: true,
            data: {
                student,
                totalHours: Number(totalHours.toFixed(2)),
                requiredHours: Number(student.ojt_hours_required) || 400,
                attendance: attendanceRows || [],
                journals: journalRows || [],
                evaluations: evalRows || [],
                documents: docRows || [],
                supervisorSignOffs: signoffRows || [],
                generatedAt: new Date().toISOString(),
            },
        });
    } catch (error) {
        console.error('Get Clearance Pack Error:', error);
        res.status(500).json({ success: false, message: 'Failed to compile OJT clearance pack.' });
    }
};

/**
 * 14. LIVE SYSTEM DIAGNOSTICS (ADMIN)
 * GET: /api/admin/diagnostics
 */
export const getSystemDiagnostics = async (_req: Request, res: Response) => {
    const started = Date.now();
    try {
        const [userCountRows]: any = await db.execute('SELECT COUNT(*) as total FROM users');
        const [fileCountRows]: any = await db.execute('SELECT COUNT(*) as total FROM stored_files');
        const dbLatencyMs = Date.now() - started;

        res.json({
            success: true,
            data: {
                database: 'CONNECTED',
                dbLatencyMs,
                smtpConfigured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
                smtpHost: process.env.SMTP_HOST || 'smtp.gmail.com',
                totalUsers: Number(userCountRows?.[0]?.total || 0),
                persistedFilesCount: Number(fileCountRows?.[0]?.total || 0),
                uptimeSeconds: Math.floor(process.uptime()),
                nodeEnv: process.env.NODE_ENV || 'development',
                checkedAt: new Date().toISOString(),
            },
        });
    } catch (error) {
        console.error('Diagnostics Error:', error);
        res.status(500).json({ success: false, message: 'Failed to collect system diagnostics.' });
    }
};

/**
 * 15. SEND TEST EMAIL DIAGNOSTIC (ADMIN)
 * POST: /api/admin/settings/test-email
 */
export const sendTestEmailDiagnostics = async (req: Request, res: Response) => {
    try {
        const authUser = (req as any).user;
        let targetEmail = String(req.body?.email || '').trim().toLowerCase();

        if (!targetEmail && authUser?.id) {
            const [rows]: any = await db.execute('SELECT email FROM users WHERE id = ? LIMIT 1', [authUser.id]);
            targetEmail = rows?.[0]?.email || '';
        }

        if (!targetEmail || !targetEmail.includes('@')) {
            return res.status(400).json({ success: false, message: 'Please provide a valid recipient email address.' });
        }

        const sent = await sendNotificationEmail({
            to: targetEmail,
            recipientName: authUser?.full_name || 'MentorLog Administrator',
            subject: 'MentorLog SMTP Diagnostic Test Email',
            heading: 'Email Delivery Verified!',
            bodyHtml: `<p>Your MentorLog backend SMTP configuration is working properly.</p><p><strong>Tested at:</strong> ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Manila' })} (Asia/Manila)</p>`,
        });

        if (!sent) {
            return res.status(503).json({
                success: false,
                message: 'Test email failed. Please check SMTP_USER and SMTP_PASS in your Render Environment Variables.',
            });
        }

        return res.json({
            success: true,
            message: `Test email sent successfully to ${targetEmail}!`,
        });
    } catch (error) {
        console.error('Test Email Error:', error);
        return res.status(500).json({ success: false, message: 'Failed to dispatch test email.' });
    }
};

/**
 * 16. HOLIDAYS & CLASS/TYPHOON SUSPENSIONS (NO-ABSENCE DAYS)
 * GET: /api/admin/holidays
 */
export const getHolidays = async (_req: Request, res: Response) => {
    try {
        const [rows]: any = await db.execute(
            'SELECT id, holiday_date, title, category, created_at FROM ojt_holidays ORDER BY holiday_date ASC'
        );
        const normalized = (rows || []).map((r: any) => ({
            ...r,
            holiday_date:
                typeof r.holiday_date === 'string'
                    ? r.holiday_date.split('T')[0]
                    : r.holiday_date instanceof Date
                        ? `${r.holiday_date.getFullYear()}-${String(r.holiday_date.getMonth() + 1).padStart(2, '0')}-${String(r.holiday_date.getDate()).padStart(2, '0')}`
                        : String(r.holiday_date || '').split('T')[0],
        }));
        return res.json({ success: true, data: normalized });
    } catch (error) {
        console.error('Get Holidays Error:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch holidays.' });
    }
};

/**
 * POST: /api/admin/holidays
 */
export const addHoliday = async (req: Request, res: Response) => {
    try {
        const adminId = (req as any).user?.id || 0;
        const holidayDate = String(req.body?.holiday_date || '').trim().slice(0, 10);
        const title = String(req.body?.title || '').trim();
        const category = String(req.body?.category || 'Public Holiday').trim();

        if (!/^\d{4}-\d{2}-\d{2}$/.test(holidayDate) || !title) {
            return res.status(400).json({ success: false, message: 'Valid date (YYYY-MM-DD) and title are required.' });
        }

        await db.execute(
            `INSERT INTO ojt_holidays (holiday_date, title, category, created_by)
             VALUES (?, ?, ?, ?)
             ON CONFLICT (holiday_date) DO UPDATE SET title = EXCLUDED.title, category = EXCLUDED.category`,
            [holidayDate, title, category, adminId]
        );

        await logAction(adminId, 'CREATE', 'Holidays', `Marked ${holidayDate} as ${category}: ${title} (excluded from absences)`);
        return res.status(201).json({ success: true, message: `Marked ${holidayDate} as ${category} (${title}).` });
    } catch (error) {
        console.error('Add Holiday Error:', error);
        return res.status(500).json({ success: false, message: 'Failed to save holiday / suspension date.' });
    }
};

/**
 * POST: /api/admin/holidays/seed-ph
 * 1-click populate Philippine Regular & Special Non-Working Holidays for the selected year.
 */
export const seedPhilippineHolidays = async (req: Request, res: Response) => {
    try {
        const adminId = (req as any).user?.id || 0;
        const year = Number(req.body?.year) || new Date().getFullYear();
        const list = buildPhilippineHolidaysForYear(year);

        for (const h of list) {
            await db.execute(
                `INSERT INTO ojt_holidays (holiday_date, title, category, created_by)
                 VALUES (?, ?, ?, ?)
                 ON CONFLICT (holiday_date) DO NOTHING`,
                [h.holiday_date, h.title, h.category, adminId]
            );
        }

        await logAction(adminId, 'CREATE', 'Holidays', `Loaded ${list.length} Philippine public holidays for ${year}`);
        return res.json({
            success: true,
            message: `Loaded ${list.length} Philippine holidays for ${year}! Interns will not be marked absent on these dates.`,
            count: list.length,
        });
    } catch (error) {
        console.error('Seed PH Holidays Error:', error);
        return res.status(500).json({ success: false, message: 'Failed to load Philippine holidays.' });
    }
};

/**
 * DELETE: /api/admin/holidays/:id
 */
export const deleteHoliday = async (req: Request, res: Response) => {
    try {
        const adminId = (req as any).user?.id || 0;
        const { id } = req.params;
        await db.execute('DELETE FROM ojt_holidays WHERE id = ?', [id]);
        await logAction(adminId, 'DELETE', 'Holidays', `Removed holiday/suspension entry #${id}`);
        return res.json({ success: true, message: 'Holiday/suspension removed.' });
    } catch (error) {
        console.error('Delete Holiday Error:', error);
        return res.status(500).json({ success: false, message: 'Failed to delete holiday.' });
    }
};

/**
 * 17. 1-CLICK FULL SEMESTER DATABASE BACKUP EXPORT (JSON)
 * GET: /api/admin/backup/export
 */
export const exportFullDatabaseBackup = async (req: Request, res: Response) => {
    try {
        const adminId = (req as any).user?.id || 0;
        const adminName = (req as any).user?.full_name || 'Administrator';

        const safeSelect = async (sql: string): Promise<any[]> => {
            try {
                const [rows]: any = await db.execute(sql);
                return rows || [];
            } catch {
                return [];
            }
        };

        const [
            rawUsers,
            attendance,
            weeklyJournals,
            dailyWorkLogs,
            leaveRequests,
            tasks,
            documentSubmissions,
            evaluations,
            serviceRequests,
            announcements,
            events,
            holidays,
            systemSettings,
            auditLogs,
        ] = await Promise.all([
            safeSelect('SELECT * FROM users ORDER BY id ASC'),
            safeSelect('SELECT * FROM attendance ORDER BY date DESC, id DESC'),
            safeSelect('SELECT * FROM weekly_journals ORDER BY id DESC'),
            safeSelect('SELECT * FROM daily_work_logs ORDER BY log_date DESC, id DESC'),
            safeSelect('SELECT * FROM leave_requests ORDER BY leave_date DESC, id DESC'),
            safeSelect('SELECT * FROM tasks ORDER BY id DESC'),
            safeSelect('SELECT * FROM document_submissions ORDER BY id DESC'),
            safeSelect('SELECT * FROM evaluations ORDER BY id DESC'),
            safeSelect('SELECT * FROM service_requests ORDER BY id DESC'),
            safeSelect('SELECT * FROM announcements ORDER BY id DESC'),
            safeSelect('SELECT * FROM events ORDER BY id DESC'),
            safeSelect('SELECT * FROM ojt_holidays ORDER BY holiday_date ASC'),
            safeSelect('SELECT * FROM system_settings'),
            safeSelect('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 1000'),
        ]);

        // Strip password hashes from backup for security
        const users = rawUsers.map((u: any) => {
            const copy = { ...u };
            delete copy.password;
            return copy;
        });

        const backupPayload = {
            platform: 'MentorLog OJT Management Portal',
            version: '1.0',
            exported_at: new Date().toISOString(),
            exported_by: adminName,
            summary: {
                users: users.length,
                attendance: attendance.length,
                weekly_journals: weeklyJournals.length,
                daily_work_logs: dailyWorkLogs.length,
                leave_requests: leaveRequests.length,
                tasks: tasks.length,
                document_submissions: documentSubmissions.length,
                evaluations: evaluations.length,
                service_requests: serviceRequests.length,
                announcements: announcements.length,
                events: events.length,
                ojt_holidays: holidays.length,
                audit_logs: auditLogs.length,
            },
            tables: {
                users,
                attendance,
                weekly_journals: weeklyJournals,
                daily_work_logs: dailyWorkLogs,
                leave_requests: leaveRequests,
                tasks,
                document_submissions: documentSubmissions,
                evaluations,
                service_requests: serviceRequests,
                announcements,
                events,
                ojt_holidays: holidays,
                system_settings: systemSettings,
                audit_logs: auditLogs,
            },
        };

        await logAction(adminId, 'EXPORT', 'Backup', `Exported full semester JSON backup (${users.length} users, ${attendance.length} attendance logs)`);

        const todayTag = new Date().toISOString().split('T')[0];
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="mentorlog-semester-backup-${todayTag}.json"`);
        return res.status(200).json(backupPayload);
    } catch (error) {
        console.error('Export Backup Error:', error);
        return res.status(500).json({ success: false, message: 'Failed to export semester backup.' });
    }
};

/**
 * 18. DEPARTMENT / COURSE-SCOPED COORDINATOR PREFERENCE
 * GET / PUT: /api/admin/coordinator-scope
 */
export const getCoordinatorScope = async (req: Request, res: Response) => {
    try {
        const adminId = (req as any).user?.id;
        const assignedCourse = await getCoordinatorAssignedCourse(adminId);
        const [courseRows]: any = await db.execute(
            `SELECT DISTINCT course FROM users WHERE role = 'student' AND course IS NOT NULL AND TRIM(course) <> '' ORDER BY course ASC`
        );
        const courses = (courseRows || []).map((r: any) => String(r.course).trim()).filter(Boolean);
        return res.json({
            success: true,
            data: {
                assigned_course: assignedCourse || '',
                available_courses: courses,
            },
        });
    } catch (error) {
        console.error('Get Coordinator Scope Error:', error);
        return res.status(500).json({ success: false, message: 'Failed to load coordinator scope.' });
    }
};

export const updateCoordinatorScope = async (req: Request, res: Response) => {
    try {
        const adminId = (req as any).user?.id;
        if (!adminId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const raw = typeof req.body?.assigned_course === 'string' ? req.body.assigned_course.trim() : '';
        const nextScope = raw.length > 0 ? raw : null;

        await db.execute(
            'UPDATE users SET assigned_course = ? WHERE id = ?',
            [nextScope, adminId]
        );

        await logAction(
            adminId,
            'UPDATE',
            'Coordinator Scope',
            nextScope ? `Scoped admin dashboard to department/course: ${nextScope}` : 'Reset admin dashboard scope to All Departments'
        );

        return res.json({
            success: true,
            assigned_course: nextScope || '',
            message: nextScope
                ? `Coordinator view scoped to "${nextScope}" interns.`
                : 'Coordinator view set to All Departments (Super Coordinator).',
        });
    } catch (error) {
        console.error('Update Coordinator Scope Error:', error);
        return res.status(500).json({ success: false, message: 'Failed to update coordinator department scope.' });
    }
};