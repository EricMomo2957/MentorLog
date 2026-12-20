import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import db from '../config/db';
import { logAction } from '../utils/logger';
import pool from '../config/db';
import { invalidateServerSettingsCache } from '../utils/systemSettings';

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
 * 3. STUDENT DIRECTORY (FETCH ONLY STUDENTS)
 */
export const getAllStudents = async (req: Request, res: Response) => {
    try {
        const [rows]: any = await db.execute(
            'SELECT * FROM users WHERE role = "student" ORDER BY created_at DESC'
        );
        // Omit password hashes
        const cleanedRows = rows.map((user: any) => {
            delete user.password;
            return user;
        });
        res.status(200).json({ success: true, data: cleanedRows });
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
        emergency_contact_address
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
                 emergency_contact_address = COALESCE(?, emergency_contact_address)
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

        const [result]: any = await db.execute(
            `INSERT INTO users (
                first_name, middle_name, last_name, full_name, email, password,
                student_id, id_number, school_name, course, year_level, it_position,
                ojt_hours_required, phone, supervisor_name, role
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
                course || 'BS Information Technology',
                year_level || '4th Year',
                it_position || 'Software Engineer / Developer',
                Number(ojt_hours_required) || 600,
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