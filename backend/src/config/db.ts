import mysql from 'mysql2/promise';
import { Pool as PgPool, QueryResult } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// Determine if we should use PostgreSQL (via DATABASE_URL or DB_TYPE=postgres)
const databaseUrl = process.env.DATABASE_URL || '';
const isPostgres = databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://') || process.env.DB_TYPE === 'postgres';

let pgPool: PgPool | null = null;
let mysqlPool: mysql.Pool | null = null;

if (isPostgres) {
    console.log("🐘 Initializing PostgreSQL Connection Pool (Neon/Cloud)...");
    pgPool = new PgPool({
        connectionString: databaseUrl,
        ssl: databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
        max: 10,
        idleTimeoutMillis: 20000,
        connectionTimeoutMillis: 30000,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10000
    });

    pgPool.on('error', (err) => {
        console.warn('⚠️ PostgreSQL idle client disconnected (pool will reconnect automatically):', err.message);
    });
} else {
    console.log("🐬 Initializing MySQL Connection Pool (XAMPP/Local)...");
    mysqlPool = mysql.createPool({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'mentorlog_db',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    });
}

/**
 * Normalizes SQL queries and parameter placeholders between MySQL and PostgreSQL
 */
function normalizeQueryForPostgres(sql: string): { normalizedSql: string; isInsert: boolean } {
    let paramIndex = 1;
    let inSingleQuote = false;
    let inDoubleQuote = false;
    let normalizedSql = '';
    const isInsert = /^\s*insert\s+into/i.test(sql);

    for (let i = 0; i < sql.length; i++) {
        const char = sql[i];
        const prevChar = i > 0 ? sql[i - 1] : '';

        if (char === "'" && prevChar !== '\\') {
            inSingleQuote = !inSingleQuote;
            normalizedSql += char;
        } else if (char === '"' && !inSingleQuote) {
            // Convert MySQL double quotes around string literals to single quotes
            normalizedSql += "'";
            inDoubleQuote = !inDoubleQuote;
        } else if (char === '?' && !inSingleQuote && !inDoubleQuote) {
            normalizedSql += `$${paramIndex++}`;
        } else {
            normalizedSql += char;
        }
    }

    // Convert MySQL-specific functions
    normalizedSql = normalizedSql.replace(/TIMESTAMPDIFF\(HOUR,\s*([a-zA-Z0-9_.]+),\s*([a-zA-Z0-9_.]+)\)/gi, 'EXTRACT(EPOCH FROM ($2 - $1))/3600');
    normalizedSql = normalizedSql.replace(/CURDATE\(\)/gi, 'CURRENT_DATE');
    normalizedSql = normalizedSql.replace(/NOW\(\)/gi, 'CURRENT_TIMESTAMP');
    normalizedSql = normalizedSql.replace(/DATE_ADD\(([^,]+),\s*INTERVAL\s+(\d+)\s+DAY\)/gi, "($1 + INTERVAL '$2 days')");

    // Normalize boolean comparisons for PostgreSQL
    normalizedSql = normalizedSql.replace(/\bis_active\s*=\s*1\b/gi, 'is_active = true');
    normalizedSql = normalizedSql.replace(/\bis_active\s*=\s*0\b/gi, 'is_active = false');
    normalizedSql = normalizedSql.replace(/\bis_read\s*=\s*1\b/gi, 'is_read = true');
    normalizedSql = normalizedSql.replace(/\bis_read\s*=\s*0\b/gi, 'is_read = false');
    normalizedSql = normalizedSql.replace(/\bis_used\s*=\s*1\b/gi, 'is_used = true');
    normalizedSql = normalizedSql.replace(/\bis_used\s*=\s*0\b/gi, 'is_used = false');
    normalizedSql = normalizedSql.replace(/\bis_used\s*=\s*FALSE\b/gi, 'is_used = false');
    normalizedSql = normalizedSql.replace(/\bis_used\s*=\s*TRUE\b/gi, 'is_used = true');

    // For INSERT statements, append RETURNING id if not already returning
    if (isInsert && !/returning\s+/i.test(normalizedSql)) {
        normalizedSql = normalizedSql.trim().replace(/;$/, '') + ' RETURNING id';
    }

    return { normalizedSql, isInsert };
}

/**
 * Detects transient Neon/network socket drops or cold-start timeouts safe to retry
 */
function isTransientPgError(err: any): boolean {
    if (!err) return false;
    const msg = String(err.message || '') + ' ' + String(err.cause?.message || '');
    const code = String(err.code || err.cause?.code || '');
    return (
        msg.includes('Connection terminated') ||
        msg.includes('connection timeout') ||
        msg.includes('getaddrinfo') ||
        msg.includes('EAI_AGAIN') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('EPIPE') ||
        code === '57P01' || // admin_shutdown (Neon auto-suspend)
        code === '08006' || // connection_failure
        code === '08003' || // connection_does_not_exist
        code === 'EAI_AGAIN' || // temporary DNS resolution hiccup
        code === 'ENOTFOUND' ||
        code === 'ECONNRESET' ||
        code === 'ETIMEDOUT'
    );
}

/**
 * Universal Database Adapter Interface
 */
class UniversalDbPool {
    async query<T = any>(sql: string, params: any[] = []): Promise<[T, any]> {
        if (isPostgres && pgPool) {
            const { normalizedSql, isInsert } = normalizeQueryForPostgres(sql);
            const flatParams = Array.isArray(params) ? params : [];

            let result!: QueryResult;
            const maxAttempts = 3;
            for (let attempt = 1; attempt <= maxAttempts; attempt++) {
                try {
                    result = await pgPool.query(normalizedSql, flatParams);
                    break;
                } catch (err: any) {
                    if (attempt < maxAttempts && isTransientPgError(err)) {
                        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
                        continue;
                    }
                    throw err;
                }
            }

            if (isInsert) {
                const insertId = result.rows[0]?.id || (result.rowCount ? 1 : 0);
                const mockResult: any = {
                    insertId,
                    affectedRows: result.rowCount,
                    rows: result.rows
                };
                return [mockResult as T, result.fields];
            }

            if (/^\s*(update|delete)\s+/i.test(sql)) {
                const mockResult: any = {
                    affectedRows: result.rowCount,
                    rows: result.rows
                };
                return [mockResult as T, result.fields];
            }

            return [result.rows as T, result.fields];
        } else if (mysqlPool) {
            return await mysqlPool.query(sql, params) as any;
        }
        throw new Error("No database pool initialized.");
    }

    async execute<T = any>(sql: string, params: any[] = []): Promise<[T, any]> {
        return this.query<T>(sql, params);
    }
}

const pool = new UniversalDbPool();

export const runSchemaMigrations = async (): Promise<void> => {
    try {
        if (isPostgres && pgPool) {
            // PostgreSQL column additions & tables
            await pgPool.query(`
                ALTER TABLE attendance ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) DEFAULT 'Approved';
                ALTER TABLE attendance ADD COLUMN IF NOT EXISTS admin_remarks TEXT DEFAULT NULL;
                ALTER TABLE attendance ADD COLUMN IF NOT EXISTS break_start VARCHAR(60) DEFAULT NULL;
                ALTER TABLE attendance ADD COLUMN IF NOT EXISTS break_minutes INT DEFAULT 0;
                ALTER TABLE attendance ADD COLUMN IF NOT EXISTS on_break BOOLEAN DEFAULT FALSE;
                ALTER TABLE tasks ADD COLUMN IF NOT EXISTS proof_link VARCHAR(500) DEFAULT NULL;
                ALTER TABLE tasks ADD COLUMN IF NOT EXISTS proof_file_url VARCHAR(500) DEFAULT NULL;
                ALTER TABLE tasks ADD COLUMN IF NOT EXISTS submission_notes TEXT DEFAULT NULL;
                ALTER TABLE tasks ADD COLUMN IF NOT EXISTS verified_by_mentor BOOLEAN DEFAULT FALSE;
                ALTER TABLE tasks ADD COLUMN IF NOT EXISTS recurrence VARCHAR(20) DEFAULT 'none';
                ALTER TABLE tasks ADD COLUMN IF NOT EXISTS last_completed_date VARCHAR(20) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS supervisor_signature TEXT DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS supervisor_name VARCHAR(255) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS supervisor_designation VARCHAR(255) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS supervisor_email VARCHAR(255) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS supervisor_phone VARCHAR(50) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS supervisor_department VARCHAR(255) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact_name VARCHAR(255) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact_relationship VARCHAR(100) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact_phone VARCHAR(50) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact_address TEXT DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS ojt_batch VARCHAR(100) DEFAULT '2nd Sem AY 2025-2026';
                ALTER TABLE users ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS assigned_course VARCHAR(255) DEFAULT NULL;
                ALTER TABLE users ADD COLUMN IF NOT EXISTS student_preferences TEXT DEFAULT NULL;
                ALTER TABLE document_submissions ADD COLUMN IF NOT EXISTS feedback TEXT DEFAULT NULL;
                ALTER TABLE document_submissions ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT NULL;
                ALTER TABLE document_submissions ADD COLUMN IF NOT EXISTS original_name VARCHAR(255) DEFAULT NULL;
                ALTER TABLE announcements ADD COLUMN IF NOT EXISTS audience VARCHAR(30) DEFAULT 'public';

                CREATE TABLE IF NOT EXISTS weekly_journals (
                    id SERIAL PRIMARY KEY,
                    student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    week_number INT NOT NULL,
                    start_date DATE NOT NULL,
                    end_date DATE NOT NULL,
                    total_hours_rendered NUMERIC(5,2) DEFAULT 0.00,
                    tasks_completed TEXT NOT NULL,
                    skills_acquired TEXT DEFAULT NULL,
                    challenges_and_solutions TEXT DEFAULT NULL,
                    plan_next_week TEXT DEFAULT NULL,
                    attachment_url VARCHAR(500) DEFAULT NULL,
                    status VARCHAR(30) DEFAULT 'Submitted',
                    mentor_feedback TEXT DEFAULT NULL,
                    mentor_rating INT DEFAULT NULL,
                    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    reviewed_at TIMESTAMP DEFAULT NULL
                );

                CREATE TABLE IF NOT EXISTS system_settings (
                    setting_key VARCHAR(100) PRIMARY KEY,
                    setting_value TEXT NOT NULL,
                    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS daily_work_logs (
                    id SERIAL PRIMARY KEY,
                    student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
                    summary TEXT NOT NULL,
                    mood VARCHAR(30) DEFAULT 'Productive',
                    blockers TEXT DEFAULT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS leave_requests (
                    id SERIAL PRIMARY KEY,
                    student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    leave_date DATE NOT NULL,
                    leave_type VARCHAR(50) NOT NULL DEFAULT 'Sick Leave',
                    reason TEXT NOT NULL,
                    attachment_url VARCHAR(500) DEFAULT NULL,
                    status VARCHAR(20) NOT NULL DEFAULT 'Pending',
                    admin_remarks TEXT DEFAULT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    reviewed_at TIMESTAMP DEFAULT NULL
                );

                CREATE TABLE IF NOT EXISTS stored_files (
                    id SERIAL PRIMARY KEY,
                    storage_key VARCHAR(255) UNIQUE NOT NULL,
                    original_name VARCHAR(255) DEFAULT NULL,
                    mime_type VARCHAR(150) NOT NULL,
                    size_bytes INT DEFAULT 0,
                    data_base64 TEXT NOT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS supervisor_signoff_links (
                    id SERIAL PRIMARY KEY,
                    token VARCHAR(128) UNIQUE NOT NULL,
                    student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    created_by INT DEFAULT NULL,
                    supervisor_name VARCHAR(255) DEFAULT NULL,
                    supervisor_email VARCHAR(255) DEFAULT NULL,
                    scope VARCHAR(50) NOT NULL DEFAULT 'all',
                    status VARCHAR(30) NOT NULL DEFAULT 'Pending',
                    signed_by_name VARCHAR(255) DEFAULT NULL,
                    signed_designation VARCHAR(255) DEFAULT NULL,
                    signature_data TEXT DEFAULT NULL,
                    remarks TEXT DEFAULT NULL,
                    evaluation_rating INT DEFAULT NULL,
                    expires_at TIMESTAMP NOT NULL,
                    signed_at TIMESTAMP DEFAULT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS email_verifications (
                    id SERIAL PRIMARY KEY,
                    email VARCHAR(255) NOT NULL,
                    otp_code VARCHAR(10) NOT NULL,
                    payload TEXT NOT NULL,
                    expires_at TIMESTAMP NOT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS password_resets (
                    id SERIAL PRIMARY KEY,
                    full_name VARCHAR(255) NOT NULL,
                    email VARCHAR(255) NOT NULL,
                    status VARCHAR(30) NOT NULL DEFAULT 'pending',
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS site_pageviews (
                    id SERIAL PRIMARY KEY,
                    path VARCHAR(160) NOT NULL,
                    referrer VARCHAR(160) NOT NULL DEFAULT 'direct',
                    viewport VARCHAR(20) NOT NULL DEFAULT 'desktop',
                    view_date DATE NOT NULL DEFAULT CURRENT_DATE,
                    views INT NOT NULL DEFAULT 1,
                    UNIQUE (path, view_date, viewport)
                );

                CREATE TABLE IF NOT EXISTS ojt_holidays (
                    id SERIAL PRIMARY KEY,
                    holiday_date DATE UNIQUE NOT NULL,
                    title VARCHAR(255) NOT NULL,
                    category VARCHAR(60) NOT NULL DEFAULT 'Public Holiday',
                    created_by INT DEFAULT NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                CREATE INDEX IF NOT EXISTS idx_site_pageviews_date ON site_pageviews (view_date);
                CREATE INDEX IF NOT EXISTS idx_ojt_holidays_date ON ojt_holidays (holiday_date);

                CREATE INDEX IF NOT EXISTS idx_attendance_user_date ON attendance (user_id, date);
                CREATE INDEX IF NOT EXISTS idx_daily_work_logs_student_date ON daily_work_logs (student_id, log_date);
                CREATE INDEX IF NOT EXISTS idx_leave_requests_student_date ON leave_requests (student_id, leave_date);
                CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications (user_id, is_read);
                CREATE INDEX IF NOT EXISTS idx_weekly_journals_student_week ON weekly_journals (student_id, week_number);
                CREATE INDEX IF NOT EXISTS idx_supervisor_signoff_student_status ON supervisor_signoff_links (student_id, status);
                CREATE INDEX IF NOT EXISTS idx_email_verifications_email ON email_verifications (email);
            `);
        } else if (mysqlPool) {
            // MySQL column additions (safe alter with try/catch)
            const safeAdd = async (table: string, colDef: string) => {
                try {
                    await mysqlPool!.query(`ALTER TABLE ${table} ADD COLUMN ${colDef}`);
                } catch (e: any) {
                    if (e.errno !== 1060 && !e.message?.includes('Duplicate column')) {
                        // ignore
                    }
                }
            };
            await safeAdd('attendance', 'approval_status VARCHAR(20) DEFAULT "Approved"');
            await safeAdd('attendance', 'admin_remarks TEXT DEFAULT NULL');
            await safeAdd('attendance', 'break_start VARCHAR(60) DEFAULT NULL');
            await safeAdd('attendance', 'break_minutes INT DEFAULT 0');
            await safeAdd('attendance', 'on_break TINYINT(1) DEFAULT 0');
            await safeAdd('tasks', 'proof_link VARCHAR(500) DEFAULT NULL');
            await safeAdd('tasks', 'proof_file_url VARCHAR(500) DEFAULT NULL');
            await safeAdd('tasks', 'submission_notes TEXT DEFAULT NULL');
            await safeAdd('tasks', 'verified_by_mentor TINYINT(1) DEFAULT 0');
            await safeAdd('users', 'supervisor_signature TEXT DEFAULT NULL');
            await safeAdd('users', 'supervisor_name VARCHAR(255) DEFAULT NULL');
            await safeAdd('users', 'supervisor_designation VARCHAR(255) DEFAULT NULL');
            await safeAdd('users', 'supervisor_email VARCHAR(255) DEFAULT NULL');
            await safeAdd('users', 'supervisor_phone VARCHAR(50) DEFAULT NULL');
            await safeAdd('users', 'supervisor_department VARCHAR(255) DEFAULT NULL');
            await safeAdd('users', 'emergency_contact_name VARCHAR(255) DEFAULT NULL');
            await safeAdd('users', 'emergency_contact_relationship VARCHAR(100) DEFAULT NULL');
            await safeAdd('users', 'emergency_contact_phone VARCHAR(50) DEFAULT NULL');
            await safeAdd('users', 'emergency_contact_address TEXT DEFAULT NULL');
            await safeAdd('users', 'ojt_batch VARCHAR(100) DEFAULT "2nd Sem AY 2025-2026"');
            await safeAdd('users', 'is_archived TINYINT(1) DEFAULT 0');
            await safeAdd('users', 'student_preferences TEXT DEFAULT NULL');
            await safeAdd('document_submissions', 'feedback TEXT DEFAULT NULL');
            await safeAdd('document_submissions', 'notes TEXT DEFAULT NULL');
            await safeAdd('document_submissions', 'original_name VARCHAR(255) DEFAULT NULL');

            try {
                await mysqlPool!.query(`
                    CREATE TABLE IF NOT EXISTS weekly_journals (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        student_id INT NOT NULL,
                        week_number INT NOT NULL,
                        start_date DATE NOT NULL,
                        end_date DATE NOT NULL,
                        total_hours_rendered DECIMAL(5,2) DEFAULT 0.00,
                        tasks_completed TEXT NOT NULL,
                        skills_acquired TEXT DEFAULT NULL,
                        challenges_and_solutions TEXT DEFAULT NULL,
                        plan_next_week TEXT DEFAULT NULL,
                        attachment_url VARCHAR(500) DEFAULT NULL,
                        status ENUM('Draft', 'Submitted', 'Approved', 'Needs Revision') DEFAULT 'Submitted',
                        mentor_feedback TEXT DEFAULT NULL,
                        mentor_rating INT DEFAULT NULL,
                        submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        reviewed_at TIMESTAMP NULL DEFAULT NULL,
                        INDEX (student_id),
                        CONSTRAINT fk_weekly_journals_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
                `);
                await mysqlPool!.query(`
                    CREATE TABLE IF NOT EXISTS system_settings (
                        setting_key VARCHAR(100) PRIMARY KEY,
                        setting_value TEXT NOT NULL,
                        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
                `);
                await mysqlPool!.query(`
                    CREATE TABLE IF NOT EXISTS daily_work_logs (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        student_id INT NOT NULL,
                        log_date DATE NOT NULL,
                        summary TEXT NOT NULL,
                        mood VARCHAR(30) DEFAULT 'Productive',
                        blockers TEXT DEFAULT NULL,
                        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                        INDEX (student_id, log_date),
                        CONSTRAINT fk_daily_logs_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
                `);
                await mysqlPool!.query(`
                    CREATE TABLE IF NOT EXISTS leave_requests (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        student_id INT NOT NULL,
                        leave_date DATE NOT NULL,
                        leave_type VARCHAR(50) NOT NULL DEFAULT 'Sick Leave',
                        reason TEXT NOT NULL,
                        attachment_url VARCHAR(500) DEFAULT NULL,
                        status VARCHAR(20) NOT NULL DEFAULT 'Pending',
                        admin_remarks TEXT DEFAULT NULL,
                        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        reviewed_at TIMESTAMP NULL DEFAULT NULL,
                        INDEX (student_id, leave_date),
                        CONSTRAINT fk_leave_requests_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
                `);
                await mysqlPool!.query(`
                    CREATE TABLE IF NOT EXISTS stored_files (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        storage_key VARCHAR(255) UNIQUE NOT NULL,
                        original_name VARCHAR(255) DEFAULT NULL,
                        mime_type VARCHAR(150) NOT NULL,
                        size_bytes INT DEFAULT 0,
                        data_base64 LONGTEXT NOT NULL,
                        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
                `);
                await mysqlPool!.query(`
                    CREATE TABLE IF NOT EXISTS supervisor_signoff_links (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        token VARCHAR(128) UNIQUE NOT NULL,
                        student_id INT NOT NULL,
                        created_by INT DEFAULT NULL,
                        supervisor_name VARCHAR(255) DEFAULT NULL,
                        supervisor_email VARCHAR(255) DEFAULT NULL,
                        scope VARCHAR(50) NOT NULL DEFAULT 'all',
                        status VARCHAR(30) NOT NULL DEFAULT 'Pending',
                        signed_by_name VARCHAR(255) DEFAULT NULL,
                        signed_designation VARCHAR(255) DEFAULT NULL,
                        signature_data LONGTEXT DEFAULT NULL,
                        remarks TEXT DEFAULT NULL,
                        evaluation_rating INT DEFAULT NULL,
                        expires_at TIMESTAMP NOT NULL,
                        signed_at TIMESTAMP NULL DEFAULT NULL,
                        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        INDEX (student_id),
                        CONSTRAINT fk_supervisor_signoff_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
                `);
                await mysqlPool!.query(`
                    CREATE TABLE IF NOT EXISTS email_verifications (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        email VARCHAR(255) NOT NULL,
                        otp_code VARCHAR(10) NOT NULL,
                        payload LONGTEXT NOT NULL,
                        expires_at TIMESTAMP NOT NULL,
                        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        INDEX (email)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
                `);
                await mysqlPool!.query(`
                    CREATE TABLE IF NOT EXISTS password_resets (
                        id INT AUTO_INCREMENT PRIMARY KEY,
                        full_name VARCHAR(255) NOT NULL,
                        email VARCHAR(255) NOT NULL,
                        status VARCHAR(30) NOT NULL DEFAULT 'pending',
                        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        INDEX (email)
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
                `);
            } catch (err) {
                // table creation ignore if exists
            }
        }
    } catch (err) {
        console.warn('Database schema auto-check notice:', err);
    }
};

/**
 * Health check ping to verify Database connection
 */
export const checkDbConnection = async (): Promise<boolean> => {
    try {
        if (isPostgres && pgPool) {
            const res = await pgPool.query('SELECT 1');
            await runSchemaMigrations();
            return !!res;
        } else if (mysqlPool) {
            await mysqlPool.query('SELECT 1');
            await runSchemaMigrations();
            return true;
        }
        return false;
    } catch (err) {
        console.error(`❌ ${isPostgres ? 'PostgreSQL' : 'MySQL'} Connection Ping Failed:`, err);
        return false;
    }
};

export default pool;