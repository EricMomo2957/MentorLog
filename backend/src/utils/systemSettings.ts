import db from '../config/db';

export interface ServerSystemSettings {
    shiftStart: string;
    shiftEnd: string;
    gracePeriod: number;
    requiredOjtHours: number;
    allowWeekendAttendance: boolean;
    timezone: string;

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
