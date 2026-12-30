import db from '../config/db';

export interface ServerSystemSettings {
    shiftStart: string;
    shiftEnd: string;
    gracePeriod: number;
    requiredOjtHours: number;
    allowWeekendAttendance: boolean;
    timezone: string;
    defaultOjtBatch: string;
    courseHourPresets: Record<string, number>;

    autoLogout: boolean;
    inactivityTimeoutHours: number;

    weeklyReportDeadlineDay: string;
    weeklyReportDeadlineTime: string;
    allowLateSubmissions: boolean;
    maxAttachmentSizeBytes: number;
    requireMentorApprovalForLogs: boolean;

    emailAlertsAbsenteeism: boolean;
    maintenanceMode: boolean;
    maintenanceNotice: string;
}

export const DEFAULT_SERVER_SETTINGS: ServerSystemSettings = {
    shiftStart: '07:30',
    shiftEnd: '17:00',
    gracePeriod: 30,
    requiredOjtHours: 400,
    allowWeekendAttendance: false,
    timezone: 'Asia/Manila',
    defaultOjtBatch: '2nd Sem AY 2025-2026',
    courseHourPresets: {
        'BS Information Technology': 486,
        'BS Computer Science': 486,
        'BS Information Systems': 486,
        'BS Criminology': 540,
        'BS Hospitality Management': 600,
        'BS Tourism Management': 600,
        'BS Business Administration': 400,
        'BS Accountancy': 400,
    },

    autoLogout: true,
    inactivityTimeoutHours: 12,

    weeklyReportDeadlineDay: 'Friday',
    weeklyReportDeadlineTime: '23:59',
    allowLateSubmissions: true,
    maxAttachmentSizeBytes: 10,
    requireMentorApprovalForLogs: true,

    emailAlertsAbsenteeism: true,
    maintenanceMode: false,
    maintenanceNotice: 'System is currently undergoing scheduled maintenance. Please check back later.',
};

let cachedSettings: ServerSystemSettings | null = null;
let cacheExpiresAt = 0;

export const invalidateServerSettingsCache = () => {
    cachedSettings = null;
    cacheExpiresAt = 0;
};

/**
 * Loads authoritative global Admin settings directly from PostgreSQL/MySQL `system_settings`.
 * Never trusts client-supplied shift rules or grace periods.
 */
export const getAuthoritativeSystemSettings = async (): Promise<ServerSystemSettings> => {
    const now = Date.now();
    if (cachedSettings && now < cacheExpiresAt) {
        return cachedSettings;
    }

    try {
        const [rows]: any = await db.execute(
            'SELECT setting_value FROM system_settings WHERE setting_key = ? LIMIT 1',
            ['admin_global_settings']
        );
        if (rows && rows.length > 0 && rows[0].setting_value) {
            const parsed = JSON.parse(rows[0].setting_value);
            const resolved: ServerSystemSettings = {
                ...DEFAULT_SERVER_SETTINGS,
                ...parsed,
                gracePeriod: Number.isFinite(Number(parsed.gracePeriod))
                    ? Number(parsed.gracePeriod)
                    : DEFAULT_SERVER_SETTINGS.gracePeriod,
                requiredOjtHours: Number.isFinite(Number(parsed.requiredOjtHours))
                    ? Number(parsed.requiredOjtHours)
                    : DEFAULT_SERVER_SETTINGS.requiredOjtHours,
                inactivityTimeoutHours: Number.isFinite(Number(parsed.inactivityTimeoutHours))
                    ? Number(parsed.inactivityTimeoutHours)
                    : DEFAULT_SERVER_SETTINGS.inactivityTimeoutHours,
                timezone: typeof parsed.timezone === 'string' && parsed.timezone.trim()
                    ? parsed.timezone.trim()
                    : DEFAULT_SERVER_SETTINGS.timezone,
                defaultOjtBatch: typeof parsed.defaultOjtBatch === 'string' && parsed.defaultOjtBatch.trim()
                    ? parsed.defaultOjtBatch.trim()
                    : DEFAULT_SERVER_SETTINGS.defaultOjtBatch,
                courseHourPresets:
                    parsed.courseHourPresets && typeof parsed.courseHourPresets === 'object'
                        ? { ...DEFAULT_SERVER_SETTINGS.courseHourPresets, ...parsed.courseHourPresets }
                        : DEFAULT_SERVER_SETTINGS.courseHourPresets,
            };
            cachedSettings = resolved;
            cacheExpiresAt = now + 15_000; // 15-second cache, invalidated immediately on update
            return resolved;
        }
    } catch (err) {
        console.warn('Fallback to default server settings:', err);
    }

    return DEFAULT_SERVER_SETTINGS;
};

/**
 * Resolves the optional Department/Course scope assigned to an Admin coordinator.
 * Returns null when the coordinator is unscoped (sees all departments).
 */
export const getCoordinatorAssignedCourse = async (adminId?: number | null): Promise<string | null> => {
    if (!adminId) return null;
    try {
        const [rows]: any = await db.execute(
            'SELECT assigned_course FROM users WHERE id = ? LIMIT 1',
            [adminId]
        );
        const val = rows && rows[0]?.assigned_course;
        if (typeof val === 'string' && val.trim().length > 0) {
            return val.trim();
        }
    } catch {
        // Ignore when column/DB unavailable
    }
    return null;
};

/**
 * Resolves required OJT hours from Admin's course presets when no explicit override is supplied.
 */
export const resolveRequiredHoursForCourse = (
    course?: string | null,
    settings: ServerSystemSettings = DEFAULT_SERVER_SETTINGS
): number => {
    if (!course) return settings.requiredOjtHours || 400;
    const normalized = course.trim().toLowerCase();
    for (const [presetCourse, hrs] of Object.entries(settings.courseHourPresets || {})) {
        if (presetCourse.trim().toLowerCase() === normalized) {
            return Number(hrs) || settings.requiredOjtHours || 400;
        }
    }
    return settings.requiredOjtHours || 400;
};
