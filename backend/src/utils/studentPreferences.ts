export interface StudentPreferences {
    notifyDeviceLogin: boolean;
    emailAlertsTask: boolean;
    emailAlertsAnnouncement: boolean;
    shiftReminders: boolean;
    autoSaveDrafts: boolean;
    compactDashboard: boolean;
    soundEffects: boolean;
}

export const DEFAULT_STUDENT_PREFERENCES: StudentPreferences = {
    notifyDeviceLogin: true,
    emailAlertsTask: true,
    emailAlertsAnnouncement: true,
    shiftReminders: true,
    autoSaveDrafts: true,
    compactDashboard: false,
    soundEffects: true,
};

export const sanitizeStudentPreferences = (input: unknown): StudentPreferences => {
    let parsed: Record<string, unknown> = {};
    if (typeof input === 'string' && input.trim()) {
        try {
            const obj = JSON.parse(input);
            if (obj && typeof obj === 'object') {
                parsed = obj as Record<string, unknown>;
            }
        } catch {
            parsed = {};
        }
    } else if (input && typeof input === 'object') {
        parsed = input as Record<string, unknown>;
    }

    const pickBool = (key: keyof StudentPreferences): boolean => {
        const val = parsed[key];
        return typeof val === 'boolean' ? val : DEFAULT_STUDENT_PREFERENCES[key];
    };

    return {
        notifyDeviceLogin: pickBool('notifyDeviceLogin'),
        emailAlertsTask: pickBool('emailAlertsTask'),
        emailAlertsAnnouncement: pickBool('emailAlertsAnnouncement'),
        shiftReminders: pickBool('shiftReminders'),
        autoSaveDrafts: pickBool('autoSaveDrafts'),
        compactDashboard: pickBool('compactDashboard'),
        soundEffects: pickBool('soundEffects'),
    };
};

export const parseStudentPreferences = (raw?: string | Record<string, unknown> | null): StudentPreferences => {
    if (!raw) return { ...DEFAULT_STUDENT_PREFERENCES };
    return sanitizeStudentPreferences(raw);
};
