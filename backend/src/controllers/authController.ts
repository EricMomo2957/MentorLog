import { Request, Response } from 'express';
import pool from '../config/db';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { logAction } from '../utils/logger';
import { sendOTPEmail } from '../utils/mailer';
import { createNotification, notifyAdmins } from './notificationController';
import { getAuthoritativeSystemSettings, resolveRequiredHoursForCourse } from '../utils/systemSettings';
import { parseStudentPreferences, sanitizeStudentPreferences } from '../utils/studentPreferences';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'mentorlog_super_secret_jwt_key_2026';

const normalizeEmail = (raw: unknown): string => String(raw || '').trim().toLowerCase();

const isOtpExpired = (record: any): boolean => {
    if (record?.expires_at) {
        const expMs = new Date(record.expires_at).getTime();
        if (!Number.isNaN(expMs)) {
            return Date.now() > expMs;
        }
    }
    if (record?.created_at) {
        const createdMs = new Date(record.created_at).getTime();
        if (!Number.isNaN(createdMs)) {
            return Date.now() - createdMs > 10 * 60 * 1000;
        }
    }
    return false;
};

export const login = async (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');

    if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required.' });
    }

    try {
        const [rows]: any = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [email]);
        
        if (!rows || rows.length === 0) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const user = rows[0];

        if (user.is_active === false || user.is_active === 0) {
            return res.status(403).json({
                message: 'Your account has been disabled by an administrator. Please contact your OJT Coordinator.'
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const token = jwt.sign(
            { 
                id: user.id, 
                role: user.role, 
                full_name: user.full_name
            }, 
            JWT_SECRET, 
            { expiresIn: '7d' } 
        );

        await logAction(user.id, 'LOGIN', 'Authentication', `${user.full_name} (${user.role}) logged in`);

        const parsedPrefs = parseStudentPreferences(user.student_preferences);
        if (parsedPrefs.notifyDeviceLogin) {
            const rawUa = String(req.headers['user-agent'] || 'Web Browser');
            const deviceHint = /mobile|android|iphone|ipad/i.test(rawUa) ? 'Mobile Device' : 'Desktop Browser';
            const loginStamp = new Date().toLocaleString('en-US', {
                timeZone: 'Asia/Manila',
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
            });
            createNotification(
                user.id,
                'New Sign-In Detected',
                `Your MentorLog account signed in via ${deviceHint} on ${loginStamp} (PH Time). If this wasn't you, update your password in Settings immediately.`,
                'info'
            ).catch(() => {});
        }

        res.status(200).json({ 
            success: true,
            token, 
            user: { 
                id: user.id, 
                role: user.role, 
                name: user.full_name,
                full_name: user.full_name,
                profile_pic: user.profile_pic || null,
                student_preferences: parsedPrefs
            } 
        });

    } catch (error) {
        console.error("Login Error:", error);
        res.status(500).json({ message: 'Login failed' });
    }
};

export const sendRegistrationOTP = async (req: Request, res: Response) => {
    const { 
        full_name, 
        member_title,
        first_name,
        middle_name,
        last_name,
        id_number,
        phone,
        date_of_birth,
        age,
        gender,
        civil_status,
        address,
        school_name,
        student_id,
        course,
        year_level,
        it_position,
        password, 
        role, 
        adminCode 
    } = req.body;
    const email = normalizeEmail(req.body?.email);

    try {
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ message: 'A valid email address is required.' });
        }

        if (!password || String(password).length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
        }

        const [existingUser]: any = await pool.query('SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [email]);
        if (existingUser.length > 0) {
            return res.status(400).json({ message: 'An account with this email already exists.' });
        }

        if (role === 'admin') {
            if (!adminCode) {
                return res.status(400).json({ message: "Admin Reference Code is required." });
            }

            const [rows]: any = await pool.query(
                'SELECT * FROM admin_codes WHERE code = ? AND is_used = FALSE',
                [String(adminCode).trim()]
            );

            if (rows.length === 0) {
                return res.status(400).json({ message: "Invalid or already used Admin Code." });
            }
        }

        const hashedPassword = await bcrypt.hash(String(password), 10);

        let computedFullName = full_name;
        if (!computedFullName && (first_name || last_name)) {
            computedFullName = `${first_name || ''} ${middle_name ? middle_name + ' ' : ''}${last_name || ''}`.trim();
        }

        const payload = {
            member_title,
            first_name,
            middle_name,
            last_name,
            id_number,
            full_name: computedFullName || email,
            email,
            phone,
            date_of_birth,
            age,
            gender,
            civil_status,
            address,
            school_name,
            student_id: student_id || id_number,
            course,
            year_level,
            it_position,
            hashedPassword,
            role: role === 'admin' ? 'admin' : 'student',
            adminCode: role === 'admin' ? String(adminCode).trim() : null
        };

        // Generate 6-digit OTP (10-minute expiry stored in ISO UTC)
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        // Delete any prior OTPs for this email
        await pool.query('DELETE FROM email_verifications WHERE LOWER(email) = LOWER(?)', [email]);

        // Save new OTP
        await pool.query(
            'INSERT INTO email_verifications (email, otp_code, payload, expires_at) VALUES (?, ?, ?, ?)',
            [email, otpCode, JSON.stringify(payload), expiresAt]
        );

        // Send OTP email and verify delivery succeeded
        const emailSent = await sendOTPEmail(email, otpCode, computedFullName || email);
        if (!emailSent) {
            return res.status(503).json({
                success: false,
                message: 'Could not send verification email right now. Please check your email address or ask your OJT Coordinator to verify SMTP email settings.'
            });
        }

        res.status(200).json({ 
            success: true, 
            message: 'Verification code sent to your email. Please check your inbox, spam, or all mail folder.',
            devOtp: process.env.NODE_ENV !== 'production' ? otpCode : undefined
        });

    } catch (error) {
        console.error("Send OTP Error:", error);
        res.status(500).json({ message: 'Error sending verification code.' });
    }
};

export const verifyRegistrationOTP = async (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);
    const otpCode = String(req.body?.otpCode || '').trim();

    try {
        if (!email || !otpCode) {
            return res.status(400).json({ message: 'Email and 6-digit code are required.' });
        }

        const [records]: any = await pool.query(
            'SELECT * FROM email_verifications WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1',
            [email]
        );

        if (records.length === 0) {
            return res.status(400).json({ message: 'No verification request found for this email.' });
        }

        const record = records[0];
        const payload = JSON.parse(record.payload);

        if (payload.reset) {
            return res.status(400).json({ message: 'Invalid registration verification session. Please restart registration.' });
        }

        if (record.otp_code !== otpCode) {
            return res.status(400).json({ message: 'Incorrect 6-digit verification code. Please try again.' });
        }

        if (isOtpExpired(record)) {
            return res.status(400).json({ message: 'Verification code has expired. Please click Resend Code.' });
        }

        // Prevent duplicate registration race condition
        const [dupCheck]: any = await pool.query('SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [email]);
        if (dupCheck.length > 0) {
            await pool.query('DELETE FROM email_verifications WHERE LOWER(email) = LOWER(?)', [email]);
            return res.status(400).json({ message: 'This email is already registered. Please sign in.' });
        }

        const serverSettings = await getAuthoritativeSystemSettings();
        const requiredHours = resolveRequiredHoursForCourse(payload.course, serverSettings);
        const defaultBatch = serverSettings.defaultOjtBatch || '2nd Sem AY 2025-2026';

        // Perform user creation in database with per-course required hours & active semester batch
        const [result]: any = await pool.query(
            `INSERT INTO users (
                member_title, first_name, middle_name, last_name, id_number,
                full_name, email, phone, date_of_birth, age, gender, civil_status,
                address, school_name, student_id, course, year_level, it_position,
                ojt_hours_required, ojt_batch, is_active, is_archived, password, role
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, FALSE, ?, ?)`,
            [
                payload.member_title || null,
                payload.first_name || null,
                payload.middle_name || null,
                payload.last_name || null,
                payload.id_number || payload.student_id || null,
                payload.full_name || email,
                email,
                payload.phone || null,
                payload.date_of_birth || null,
                payload.age || null,
                payload.gender || null,
                payload.civil_status || null,
                payload.address || null,
                payload.school_name || null,
                payload.student_id || payload.id_number || null,
                payload.course || null,
                payload.year_level || null,
                payload.it_position || null,
                requiredHours,
                defaultBatch,
                payload.hashedPassword,
                payload.role || 'student'
            ]
        );

        if (payload.role === 'admin' && payload.adminCode) {
            await pool.query(
                'UPDATE admin_codes SET is_used = TRUE WHERE code = ?', 
                [payload.adminCode]
            );
        }

        // Log audit trail
        await logAction(
            result.insertId || null, 
            'CREATE', 
            'Authentication', 
            `New account verified and registered: ${payload.full_name || email} (${payload.role || 'student'})`
        );

        // Notify admins about new student registration
        if ((payload.role || 'student') === 'student') {
            await notifyAdmins(
                'New Intern Registered',
                `${payload.full_name || email} (${payload.course || 'OJT Intern'}) just registered and verified their account.`,
                'info'
            );
        }

        // Delete used verification record
        await pool.query('DELETE FROM email_verifications WHERE LOWER(email) = LOWER(?)', [email]);

        res.status(201).json({ 
            success: true, 
            message: 'Email verified successfully! Your account is now active.' 
        });

    } catch (error) {
        console.error("Verify OTP Error:", error);
        res.status(500).json({ message: 'Error verifying code and creating account.' });
    }
};

export const resendRegistrationOTP = async (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);

    try {
        if (!email) {
            return res.status(400).json({ message: 'Email address is required.' });
        }

        const [records]: any = await pool.query(
            'SELECT * FROM email_verifications WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1',
            [email]
        );

        if (records.length === 0) {
            return res.status(400).json({ message: 'No registration session found for this email.' });
        }

        const record = records[0];
        const payload = JSON.parse(record.payload);

        const newOtpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const newExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

        await pool.query(
            'UPDATE email_verifications SET otp_code = ?, expires_at = ?, created_at = CURRENT_TIMESTAMP WHERE id = ?',
            [newOtpCode, newExpiresAt, record.id]
        );

        const emailSent = await sendOTPEmail(email, newOtpCode, payload.full_name || email);
        if (!emailSent) {
            return res.status(503).json({
                success: false,
                message: 'Could not resend verification email right now. Please contact your OJT Coordinator.'
            });
        }

        res.status(200).json({ 
            success: true, 
            message: 'A new 6-digit code has been sent to your email.',
            devOtp: process.env.NODE_ENV !== 'production' ? newOtpCode : undefined
        });

    } catch (error) {
        console.error("Resend OTP Error:", error);
        res.status(500).json({ message: 'Error resending verification code.' });
    }
};

export const register = async (req: Request, res: Response) => {
    const { 
        full_name, 
        member_title,
        first_name,
        middle_name,
        last_name,
        id_number,
        phone,
        date_of_birth,
        age,
        gender,
        civil_status,
        address,
        school_name,
        student_id,
        course,
        year_level,
        it_position,
        password, 
        role, 
        adminCode 
    } = req.body;
    const email = normalizeEmail(req.body?.email);

    try {
        if (!email || !password || String(password).length < 6) {
            return res.status(400).json({ message: 'Valid email and password (min 6 characters) are required.' });
        }

        const [existingUser]: any = await pool.query('SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [email]);
        if (existingUser.length > 0) {
            return res.status(400).json({ message: 'User already exists' });
        }

        if (role === 'admin') {
            if (!adminCode) {
                return res.status(400).json({ message: "Admin Reference Code is required." });
            }

            const [rows]: any = await pool.query(
                'SELECT * FROM admin_codes WHERE code = ? AND is_used = FALSE',
                [String(adminCode).trim()]
            );

            if (rows.length === 0) {
                return res.status(400).json({ message: "Invalid or already used Admin Code." });
            }
        }

        const hashedPassword = await bcrypt.hash(String(password), 10);

        let computedFullName = full_name;
        if (!computedFullName && (first_name || last_name)) {
            computedFullName = `${first_name || ''} ${middle_name ? middle_name + ' ' : ''}${last_name || ''}`.trim();
        }

        const finalStudentId = student_id || id_number || null;
        const finalIdNumber = id_number || student_id || null;
        const serverSettings = await getAuthoritativeSystemSettings();
        const requiredHours = resolveRequiredHoursForCourse(course, serverSettings);
        const defaultBatch = serverSettings.defaultOjtBatch || '2nd Sem AY 2025-2026';

        const [result]: any = await pool.query(
            `INSERT INTO users (
                member_title, first_name, middle_name, last_name, id_number,
                full_name, email, phone, date_of_birth, age, gender, civil_status,
                address, school_name, student_id, course, year_level, it_position,
                ojt_hours_required, ojt_batch, is_active, is_archived, password, role
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, FALSE, ?, ?)`,
            [
                member_title || null,
                first_name || null,
                middle_name || null,
                last_name || null,
                finalIdNumber,
                computedFullName || email,
                email,
                phone || null,
                date_of_birth || null,
                age || null,
                gender || null,
                civil_status || null,
                address || null,
                school_name || null,
                finalStudentId,
                course || null,
                year_level || null,
                it_position || null,
                requiredHours,
                defaultBatch,
                hashedPassword,
                role === 'admin' ? 'admin' : 'student'
            ]
        );

        if (role === 'admin' && adminCode) {
            await pool.query(
                'UPDATE admin_codes SET is_used = TRUE WHERE code = ?', 
                [String(adminCode).trim()]
            );
        }

        await logAction(result.insertId || null, 'CREATE', 'Authentication', `New account registered: ${computedFullName || email} (${role || 'student'})`);

        if ((role || 'student') === 'student') {
            await notifyAdmins(
                'New Intern Registered',
                `${computedFullName || email} (${course || 'OJT Intern'}) created a new MentorLog account.`,
                'info'
            );
        }

        res.status(201).json({ success: true, message: 'User registered successfully' });
    } catch (error) {
        console.error("Registration Error:", error);
        res.status(500).json({ message: 'Error registering user' });
    }
};

export const sendPasswordResetOTP = async (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);

    try {
        if (!email) {
            return res.status(400).json({ message: 'Email address is required.' });
        }

        const [users]: any = await pool.query('SELECT id, full_name, is_active FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [email]);
        if (users.length === 0) {
            return res.status(404).json({ message: 'No registered user account found with this email.' });
        }

        const user = users[0];

        // Generate 6-digit OTP with PostgreSQL & MySQL safe JS timestamp (10 mins)
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        // Delete any prior OTPs for this email
        await pool.query('DELETE FROM email_verifications WHERE LOWER(email) = LOWER(?)', [email]);

        // Insert new reset OTP
        await pool.query(
            'INSERT INTO email_verifications (email, otp_code, payload, expires_at) VALUES (?, ?, ?, ?)',
            [email, otpCode, JSON.stringify({ reset: true, userId: user.id }), expiresAt]
        );

        // Send OTP email and verify delivery
        const emailSent = await sendOTPEmail(email, otpCode, user.full_name || email);
        if (!emailSent) {
            return res.status(503).json({
                success: false,
                message: 'Could not send reset code email right now. Please use "Request Admin Password Reset" below instead.'
            });
        }

        res.status(200).json({ 
            success: true, 
            message: 'A 6-digit password reset code has been sent to your email.',
            devOtp: process.env.NODE_ENV !== 'production' ? otpCode : undefined
        });

    } catch (error) {
        console.error("Send Reset OTP Error:", error);
        res.status(500).json({ message: 'Error sending password reset verification code.' });
    }
};

export const verifyPasswordResetOTP = async (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);
    const otpCode = String(req.body?.otpCode || '').trim();

    try {
        if (!email || !otpCode) {
            return res.status(400).json({ message: 'Email and 6-digit code are required.' });
        }

        const [records]: any = await pool.query(
            'SELECT * FROM email_verifications WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1',
            [email]
        );

        if (records.length === 0) {
            return res.status(400).json({ message: 'No password reset request found for this email.' });
        }

        const record = records[0];
        const payload = JSON.parse(record.payload || '{}');

        if (!payload.reset) {
            return res.status(400).json({ message: 'No active password reset session found for this email.' });
        }

        if (record.otp_code !== otpCode) {
            return res.status(400).json({ message: 'Incorrect 6-digit code. Please check your email and try again.' });
        }

        if (isOtpExpired(record)) {
            return res.status(400).json({ message: 'Verification code has expired. Please request a new code.' });
        }

        res.status(200).json({ 
            success: true, 
            message: 'Verification code confirmed. You may now set your new password.' 
        });

    } catch (error) {
        console.error("Verify Reset OTP Error:", error);
        res.status(500).json({ message: 'Error verifying reset code.' });
    }
};

export const resetPasswordWithOTP = async (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);
    const otpCode = String(req.body?.otpCode || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    try {
        if (!email || !otpCode || !newPassword) {
            return res.status(400).json({ message: 'Email, verification code, and new password are required.' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ message: 'New password must be at least 6 characters.' });
        }

        const [records]: any = await pool.query(
            'SELECT * FROM email_verifications WHERE LOWER(email) = LOWER(?) ORDER BY id DESC LIMIT 1',
            [email]
        );

        if (records.length === 0) {
            return res.status(400).json({ message: 'No active password reset session found for this email.' });
        }

        const record = records[0];
        const payload = JSON.parse(record.payload || '{}');

        if (!payload.reset || record.otp_code !== otpCode) {
            return res.status(400).json({ message: 'Invalid verification code.' });
        }

        if (isOtpExpired(record)) {
            return res.status(400).json({ message: 'Verification code has expired. Please request a new reset code.' });
        }

        const [users]: any = await pool.query('SELECT id, full_name FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [email]);
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const user = users[0];
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password in database
        await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, user.id]);

        // Delete used verification OTP
        await pool.query('DELETE FROM email_verifications WHERE LOWER(email) = LOWER(?)', [email]);

        // Log audit action
        await logAction(
            user.id, 
            'UPDATE', 
            'Password Security', 
            `Password reset successfully via email OTP verification for ${user.full_name || email}`
        );

        res.status(200).json({ 
            success: true, 
            message: 'Your password has been updated successfully! You can now log in with your new password.' 
        });

    } catch (error) {
        console.error("Reset Password With OTP Error:", error);
        res.status(500).json({ message: 'Error resetting password.' });
    }
};

export const forgotPassword = async (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);

    try {
        if (!email) {
            return res.status(400).json({ message: 'Email address is required.' });
        }

        const [users]: any = await pool.query('SELECT id, full_name FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [email]);

        if (users.length === 0) {
            return res.status(404).json({ message: 'No account found with this email.' });
        }

        const student = users[0];

        const [existingTicket]: any = await pool.query(
            "SELECT id FROM password_resets WHERE LOWER(email) = LOWER(?) AND status = 'pending' LIMIT 1",
            [email]
        );
        if (existingTicket && existingTicket.length > 0) {
            return res.status(200).json({
                success: true,
                message: 'A password reset request is already pending for this account. An administrator will assist you shortly.'
            });
        }

        await pool.query(
            'INSERT INTO password_resets (full_name, email, status) VALUES (?, ?, ?)',
            [student.full_name, email, 'pending']
        );

        await notifyAdmins(
            'Password Reset Ticket',
            `${student.full_name} (${email}) requested manual admin password recovery.`,
            'warning'
        );

        await logAction(student.id, 'CREATE', 'Password Security', `Filed password reset recovery ticket for ${email}`);

        res.status(200).json({ 
            success: true, 
            message: 'Recovery ticket sent! An administrator will reset your account access shortly.' 
        });

    } catch (error) {
        console.error("Forgot Password Error:", error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

interface AuthRequest extends Request {
    user?: {
        id: number;
        role: string;
        full_name?: string;
    };
    file?: any;
}

export const getProfile = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id || req.query.user_id;

    if (!userId) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    try {
        const [rows]: any = await pool.query(
            'SELECT * FROM users WHERE id = ?',
            [userId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const user = rows[0];
        delete user.password;
        user.student_preferences = parseStudentPreferences(user.student_preferences);
        res.status(200).json({
            success: true,
            user,
            ...user
        });
    } catch (error) {
        console.error("Get Profile Error:", error);
        res.status(500).json({ success: false, message: 'Error fetching profile' });
    }
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id || req.body.user_id || req.body.id;
    const { 
        full_name, 
        member_title,
        first_name,
        middle_name,
        last_name,
        id_number,
        email, 
        phone, 
        date_of_birth,
        age,
        gender,
        civil_status,
        address,
        school_name,
        student_id, 
        course, 
        year_level, 
        it_position,
        supervisor_name,
        supervisor_designation,
        supervisor_email,
        supervisor_phone,
        supervisor_department,
        emergency_contact_name,
        emergency_contact_relationship,
        emergency_contact_phone,
        emergency_contact_address,
        student_preferences,
        current_password, 
        new_password 
    } = req.body;

    if (!userId) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    try {
        let profilePicUrl = undefined;
        if (req.file) {
            profilePicUrl = `/uploads/profiles/${req.file.filename}`;
        }

        if (new_password !== undefined && String(new_password).trim() !== '') {
            const trimmedNew = String(new_password).trim();
            if (trimmedNew.length < 6) {
                return res.status(400).json({ success: false, message: 'New password must be at least 6 characters long.' });
            }
            if (!current_password || String(current_password).trim() === '') {
                return res.status(400).json({ success: false, message: 'Current password is required to set a new password.' });
            }
            const [rows]: any = await pool.query('SELECT password FROM users WHERE id = ?', [userId]);
            if (!rows || rows.length === 0) {
                return res.status(404).json({ success: false, message: 'User not found.' });
            }
            const isMatch = await bcrypt.compare(String(current_password), rows[0].password);
            if (!isMatch) {
                return res.status(400).json({ success: false, message: 'Incorrect current password.' });
            }
            const hashedPassword = await bcrypt.hash(trimmedNew, 10);
            await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);
        }

        const serializedPreferences =
            student_preferences !== undefined
                ? JSON.stringify(sanitizeStudentPreferences(student_preferences))
                : null;

        let computedFullName = full_name;
        if (!computedFullName && (first_name || last_name)) {
            computedFullName = `${first_name || ''} ${middle_name ? middle_name + ' ' : ''}${last_name || ''}`.trim();
        }

        await pool.query(
            `UPDATE users 
             SET full_name = COALESCE(?, full_name), 
                 member_title = COALESCE(?, member_title),
                 first_name = COALESCE(?, first_name),
                 middle_name = COALESCE(?, middle_name),
                 last_name = COALESCE(?, last_name),
                 id_number = COALESCE(?, id_number),
                 email = COALESCE(?, email), 
                 phone = COALESCE(?, phone), 
                 date_of_birth = COALESCE(?, date_of_birth),
                 age = COALESCE(?, age),
                 gender = COALESCE(?, gender),
                 civil_status = COALESCE(?, civil_status),
                 address = COALESCE(?, address),
                 school_name = COALESCE(?, school_name),
                 student_id = COALESCE(?, student_id), 
                 course = COALESCE(?, course), 
                 year_level = COALESCE(?, year_level),
                 it_position = COALESCE(?, it_position),
                 supervisor_name = COALESCE(?, supervisor_name),
                 supervisor_designation = COALESCE(?, supervisor_designation),
                 supervisor_email = COALESCE(?, supervisor_email),
                 supervisor_phone = COALESCE(?, supervisor_phone),
                 supervisor_department = COALESCE(?, supervisor_department),
                 emergency_contact_name = COALESCE(?, emergency_contact_name),
                 emergency_contact_relationship = COALESCE(?, emergency_contact_relationship),
                 emergency_contact_phone = COALESCE(?, emergency_contact_phone),
                 emergency_contact_address = COALESCE(?, emergency_contact_address),
                 profile_pic = COALESCE(?, profile_pic),
                 student_preferences = COALESCE(?, student_preferences)
             WHERE id = ?`,
            [
                computedFullName !== undefined ? computedFullName : null, 
                member_title !== undefined ? member_title : null,
                first_name !== undefined ? first_name : null,
                middle_name !== undefined ? middle_name : null,
                last_name !== undefined ? last_name : null,
                id_number !== undefined ? id_number : null,
                email !== undefined ? email : null, 
                phone !== undefined ? phone : null, 
                date_of_birth !== undefined ? date_of_birth : null,
                age !== undefined ? age : null,
                gender !== undefined ? gender : null,
                civil_status !== undefined ? civil_status : null,
                address !== undefined ? address : null,
                school_name !== undefined ? school_name : null,
                student_id !== undefined ? student_id : null, 
                course !== undefined ? course : null, 
                year_level !== undefined ? year_level : null, 
                it_position !== undefined ? it_position : null,
                supervisor_name !== undefined ? supervisor_name : null,
                supervisor_designation !== undefined ? supervisor_designation : null,
                supervisor_email !== undefined ? supervisor_email : null,
                supervisor_phone !== undefined ? supervisor_phone : null,
                supervisor_department !== undefined ? supervisor_department : null,
                emergency_contact_name !== undefined ? emergency_contact_name : null,
                emergency_contact_relationship !== undefined ? emergency_contact_relationship : null,
                emergency_contact_phone !== undefined ? emergency_contact_phone : null,
                emergency_contact_address !== undefined ? emergency_contact_address : null,
                profilePicUrl !== undefined ? profilePicUrl : null, 
                serializedPreferences,
                userId
            ]
        );

        await logAction(userId, 'UPDATE', 'User Profile', `Updated profile credentials`);

        res.status(200).json({ 
            success: true, 
            message: 'Profile updated successfully',
            profile_pic: profilePicUrl
        });
    } catch (error) {
        console.error("Update Profile Error:", error);
        res.status(500).json({ success: false, message: 'Error updating profile' });
    }
};

export const changePassword = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;
    const { current_password, new_password } = req.body;

    if (!userId) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    if (!current_password || !new_password || String(new_password).trim().length < 6) {
        return res.status(400).json({ success: false, message: 'Current password and a new password (min 6 characters) are required.' });
    }

    try {
        const [users]: any = await pool.query('SELECT id, password FROM users WHERE id = ?', [userId]);
        if (!users || users.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }

        const isMatch = await bcrypt.compare(current_password, users[0].password);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
        }

        const hashed = await bcrypt.hash(String(new_password).trim(), 10);
        await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashed, userId]);
        await logAction(userId, 'UPDATE', 'Security', 'Changed account password');

        res.status(200).json({ success: true, message: 'Password updated successfully.' });
    } catch (error) {
        console.error('Change Password Error:', error);
        res.status(500).json({ success: false, message: 'Failed to update password.' });
    }
};

export const logout = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;
    const role = req.user?.role || 'student';
    const fullName = req.user?.full_name || 'User';

    try {
        if (userId) {
            await logAction(userId, 'LOGOUT', 'Authentication', `${fullName} (${role}) logged out`);
        }
        res.status(200).json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
        console.error('Logout Log Error:', error);
        res.status(200).json({ success: true, message: 'Logged out' });
    }
};

export const getMyLoginHistory = async (req: AuthRequest, res: Response) => {
    const userId = req.user?.id;

    if (!userId) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    try {
        const [rows]: any = await pool.query(
            `SELECT id, user_id, action, module, details, created_at
             FROM audit_logs
             WHERE user_id = ? AND action IN ('LOGIN', 'LOGOUT')
             ORDER BY created_at DESC
             LIMIT 50`,
            [userId]
        );
        res.status(200).json({ success: true, data: rows || [] });
    } catch (error) {
        console.error('Get Login History Error:', error);
        res.status(500).json({ success: false, message: 'Error fetching login history' });
    }
};

export const getPublicStats = async (_req: Request, res: Response) => {
    try {
        const [studentsCount]: any = await pool.query("SELECT COUNT(*) as count FROM users WHERE role = 'student'");
        const [tasksCount]: any = await pool.query("SELECT COUNT(*) as count FROM tasks");
        const [attendanceCount]: any = await pool.query("SELECT COUNT(*) as count FROM attendance");
        const [totalHours]: any = await pool.query("SELECT COALESCE(SUM(total_hours), 0) as total FROM attendance");
        const [avgRatingRes]: any = await pool.query("SELECT COALESCE(AVG(rating), 4.9) as avgRating, COUNT(*) as count FROM feedbacks");
        const [recentFeedbacks]: any = await pool.query("SELECT student_name, category, content, rating, created_at FROM feedbacks ORDER BY id DESC LIMIT 6");

        const activeInterns = studentsCount[0]?.count || 0;
        const journalLogs = tasksCount[0]?.count || 0;
        const verifiedLogs = attendanceCount[0]?.count || 0;
        const renderedHours = Math.round(Number(totalHours[0]?.total || 0));
        const avgRating = Number(avgRatingRes[0]?.avgRating || 4.9).toFixed(1);
        const totalReviews = avgRatingRes[0]?.count || 0;

        res.status(200).json({
            success: true,
            stats: {
                activeInterns: activeInterns > 0 ? `${activeInterns}+` : '0',
                dtrAccuracy: verifiedLogs > 0 ? '99.8%' : '100%',
                journalLogs: journalLogs > 0 ? `${journalLogs}+` : '0',
                hoursRendered: renderedHours > 0 ? `${renderedHours}h+` : '0h',
                avgRating: `${avgRating}`,
                totalReviews
            },
            feedbacks: recentFeedbacks
        });
    } catch (error) {
        console.error("Get Public Stats Error:", error);
        res.status(500).json({ success: false, message: 'Error fetching stats' });
    }
};