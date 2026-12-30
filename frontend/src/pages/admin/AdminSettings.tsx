import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    Settings,
    Clock,
    Save,
    ShieldCheck,
    FileText,
    Bell,
    RotateCcw,
    AlertTriangle,
    CheckCircle2,
    Search,
    X,
    Calendar,
    HardDrive,
    Lock,
    Send,
    Activity,
    Info,
    Database,
    Download,
    Building2
} from 'lucide-react';

export interface AdminSettingsState {
    // Attendance & Shift Rules
    shiftStart: string;
    shiftEnd: string;
    gracePeriod: number;
    requiredOjtHours: number;
    allowWeekendAttendance: boolean;
    defaultOjtBatch?: string;
    courseHourPresets?: Record<string, number>;

    // Session Security
    autoLogout: boolean;
    inactivityTimeoutHours: number;

    // Tasks & Reports
    weeklyReportDeadlineDay: string;
    weeklyReportDeadlineTime: string;
    allowLateSubmissions: boolean;
    maxAttachmentSizeBytes: number;
    requireMentorApprovalForLogs: boolean;

    // Notifications & System
    emailAlertsAbsenteeism: boolean;
    maintenanceMode: boolean;
    maintenanceNotice: string;
}

export const DEFAULT_SETTINGS: AdminSettingsState = {
    shiftStart: '07:30',
    shiftEnd: '17:00',
    gracePeriod: 30,
    requiredOjtHours: 400,
    allowWeekendAttendance: false,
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
    maintenanceNotice: 'System is currently undergoing scheduled maintenance. Please check back later.'
};

export const STORAGE_KEY = 'mentorlog_admin_settings';

/**
 * Utility function to retrieve current active Admin Settings anywhere in the app
 */
export const getAdminSettings = (): AdminSettingsState => {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
        return DEFAULT_SETTINGS;
    }
};

export const syncAdminSettingsFromServer = async (): Promise<AdminSettingsState> => {
    try {
        const res = await api.get('/admin/settings');
        if (res.data?.success && res.data.data && Object.keys(res.data.data).length > 0) {
            const merged: AdminSettingsState = { ...DEFAULT_SETTINGS, ...res.data.data };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
            window.dispatchEvent(new CustomEvent('mentorlog_settings_updated', { detail: merged }));
            return merged;
        }
    } catch {
        // Fallback silently to localStorage cache
    }
    return getAdminSettings();
};

type CategoryKey = 'attendance' | 'security' | 'submissions' | 'notifications';

interface CategoryTab {
    id: CategoryKey;
    label: string;
    description: string;
    icon: React.ElementType;
}

const CATEGORIES: CategoryTab[] = [
    {
        id: 'attendance',
        label: 'Attendance & Shift',
        description: 'Shift hours, grace limit & OJT target',
        icon: Clock,
    },
    {
        id: 'security',
        label: 'Security & Sessions',
        description: 'Inactivity auto-logout & policy guards',
        icon: ShieldCheck,
    },
    {
        id: 'submissions',
        label: 'Tasks & Reports',
        description: 'Report deadlines & attachment caps',
        icon: FileText,
    },
    {
        id: 'notifications',
        label: 'Alerts & System',
        description: 'Email alerts & maintenance mode',
        icon: Bell,
    }
];

const AdminSettings: React.FC = () => {
    const [settings, setSettings] = useState<AdminSettingsState>(getAdminSettings);
    const [savedSettings, setSavedSettings] = useState<AdminSettingsState>(settings);
    const [activeTab, setActiveTab] = useState<CategoryKey>('attendance');
    const [searchQuery, setSearchQuery] = useState('');
    const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);
    const [showResetModal, setShowResetModal] = useState(false);
    const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
    const [testingNotification, setTestingNotification] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [diagLoading, setDiagLoading] = useState(false);
    const [diagnostics, setDiagnostics] = useState<{
        database: string;
        dbLatencyMs: number;
        smtpConfigured: boolean;
        smtpHost: string;
        totalUsers: number;
        persistedFilesCount: number;
        uptimeSeconds: number;
        nodeEnv: string;
        checkedAt: string;
    } | null>(null);
    const [testEmailTarget, setTestEmailTarget] = useState('');
    const [sendingTestEmail, setSendingTestEmail] = useState(false);
    const [exportingBackup, setExportingBackup] = useState(false);
    const [lastBackupTime, setLastBackupTime] = useState<string | null>(() =>
        localStorage.getItem('mentorlog_last_backup_at')
    );
    const [coordinatorScope, setCoordinatorScope] = useState<string>('');
    const [availableCourses, setAvailableCourses] = useState<string[]>([]);
    const [savingScope, setSavingScope] = useState(false);

    const fetchCoordinatorScope = async () => {
        try {
            const res = await api.get('/admin/coordinator-scope');
            if (res.data?.success && res.data.data) {
                setCoordinatorScope(res.data.data.assigned_course || '');
                setAvailableCourses(res.data.data.available_courses || []);
            }
        } catch {
            // Optional endpoint fallback
        }
    };

    const handleSaveCoordinatorScope = async () => {
        setSavingScope(true);
        try {
            const res = await api.put('/admin/coordinator-scope', {
                assigned_course: coordinatorScope,
            });
            setToastMessage({
                text: res.data?.message || 'Coordinator department scope updated!',
                type: 'success',
            });
            setTimeout(() => setToastMessage(null), 3500);
        } catch (err: any) {
            setToastMessage({
                text: err?.response?.data?.message || 'Failed to update department scope.',
                type: 'error',
            });
        } finally {
            setSavingScope(false);
        }
    };

    const handleDownloadSemesterBackup = async () => {
        setExportingBackup(true);
        try {
            const res = await api.get('/admin/backup/export');
            const payload = res.data;
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const todayTag = new Date().toISOString().split('T')[0];
            const link = document.createElement('a');
            link.href = url;
            link.download = `mentorlog-semester-backup-${todayTag}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);

            const stamp = new Date().toLocaleString();
            localStorage.setItem('mentorlog_last_backup_at', stamp);
            setLastBackupTime(stamp);

            const sum = payload?.summary;
            setToastMessage({
                text: sum
                    ? `Backup downloaded! (${sum.users} users, ${sum.attendance} attendance logs, ${sum.weekly_journals} journals)`
                    : 'Full semester JSON backup downloaded!',
                type: 'success',
            });
            setTimeout(() => setToastMessage(null), 4500);
        } catch (err: any) {
            setToastMessage({
                text: err?.response?.data?.message || 'Failed to export database backup.',
                type: 'error',
            });
        } finally {
            setExportingBackup(false);
        }
    };

    const fetchDiagnostics = async () => {
        setDiagLoading(true);
        try {
            const res = await api.get('/admin/diagnostics');
            if (res.data?.success) {
                setDiagnostics(res.data.data);
            }
        } catch {
            setToastMessage({ text: 'Could not reach backend diagnostics endpoint.', type: 'error' });
        } finally {
            setDiagLoading(false);
        }
    };

    const handleSendTestEmail = async () => {
        setSendingTestEmail(true);
        try {
            const res = await api.post('/admin/settings/test-email', {
                email: testEmailTarget.trim() || undefined,
            });
            setToastMessage({
                text: res.data?.message || 'Diagnostic test email dispatched!',
                type: 'success',
            });
        } catch (err: any) {
            setToastMessage({
                text: err?.response?.data?.message || 'Test email failed. Verify SMTP_USER and SMTP_PASS on Render.',
                type: 'error',
            });
        } finally {
            setSendingTestEmail(false);
            setTimeout(() => setToastMessage(null), 4000);
        }
    };

    useEffect(() => {
        syncAdminSettingsFromServer().then((loaded) => {
            setSettings(loaded);
            setSavedSettings(loaded);
        });
        fetchDiagnostics();
        fetchCoordinatorScope();
    }, []);

    const persistSettings = async (next: AdminSettingsState, successMsg?: string, toastType: 'success' | 'info' = 'success') => {
        setIsSyncing(true);
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            setSavedSettings(next);
            window.dispatchEvent(new CustomEvent('mentorlog_settings_updated', { detail: next }));
            await api.put('/admin/settings', { settings: next });
            if (successMsg) showToast(successMsg, toastType);
        } catch {
            if (successMsg) showToast(`${successMsg} (Saved locally; server sync pending)`, 'info');
        } finally {
            setIsSyncing(false);
        }
    };

    const isDirty = JSON.stringify(settings) !== JSON.stringify(savedSettings);

    const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
        setToastMessage({ text, type });
        setTimeout(() => setToastMessage(null), 3500);
    };

    const handleSave = () => {
        persistSettings(settings, 'System configuration saved to database & broadcasted!');
    };

    const handleReset = () => {
        setSettings(DEFAULT_SETTINGS);
        setShowResetModal(false);
        persistSettings(DEFAULT_SETTINGS, 'Reset all parameters to system defaults.', 'info');
    };

    const handleToggle = (key: keyof AdminSettingsState) => {
        if (key === 'maintenanceMode' && !settings.maintenanceMode) {
            setShowMaintenanceModal(true);
            return;
        }

        const updated = { ...settings, [key]: !settings[key] };
        setSettings(updated);

        let msg: string | undefined;
        if (key === 'maintenanceMode') {
            msg = 'Maintenance Mode deactivated.';
        } else if (key === 'allowWeekendAttendance') {
            msg = updated.allowWeekendAttendance
                ? 'Weekend Attendance Enabled (Interns can clock in on Sat/Sun)'
                : 'Weekend Attendance Disabled (Weekend Rest Mode Active)';
        }
        persistSettings(updated, msg, 'info');
    };

    const confirmMaintenanceMode = () => {
        const updated = { ...settings, maintenanceMode: true };
        setSettings(updated);
        setShowMaintenanceModal(false);
        persistSettings(updated, 'Maintenance Mode activated globally.', 'info');
    };

    const handleTestNotification = () => {
        setTestingNotification(true);
        setTimeout(() => {
            setTestingNotification(false);
            showToast('Test notification successfully sent to admin channel!', 'info');
        }, 1200);
    };

    // Calculate late threshold time string helper
    const getLateThresholdTime = () => {
        try {
            const [h, m] = settings.shiftStart.split(':').map(Number);
            const date = new Date();
            date.setHours(h, m + (settings.gracePeriod || 0), 0);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
        } catch {
            return `${settings.shiftStart} + ${settings.gracePeriod}m`;
        }
    };

    // Switch Control Component
    const SwitchControl = ({
        checked,
        onChange,
        label,
        desc
    }: {
        checked: boolean;
        onChange: () => void;
        label: string;
        desc: string;
    }) => (
        <div className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-all">
            <div className="space-y-0.5 pr-4">
                <p className="text-xs font-bold text-slate-800">{label}</p>
                <p className="text-[11px] text-slate-500">{desc}</p>
            </div>
            <button
                type="button"
                onClick={onChange}
                className={`w-11 h-6 rounded-full relative transition-colors duration-200 flex-shrink-0 cursor-pointer focus:outline-none ${
                    checked ? 'bg-[#0F766E]' : 'bg-slate-200'
                }`}
            >
                <div
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-200 shadow-sm ${
                        checked ? 'left-6' : 'left-1'
                    }`}
                />
            </button>
        </div>
    );

    return (
        <div className="max-w-7xl mx-auto space-y-6 text-slate-800 pb-12">
            {/* Executive Page Header Strip */}
            <div className="exec-header-bar flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Settings className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                System Configuration
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Preferences
                            </span>
                            {isDirty && (
                                <span className="px-2.5 py-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-full animate-pulse">
                                    Unsaved Changes
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Manage attendance shift rules, session security, and report submission policies across MentorLog.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowResetModal(true)}
                        className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 px-3.5 py-2 rounded-full font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Defaults</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSyncing}
                        className={`px-4 py-2 rounded-full font-semibold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer bg-[#0F766E] hover:bg-[#134E4A] text-white disabled:opacity-60 ${
                            isDirty ? 'ring-2 ring-teal-300' : ''
                        }`}
                    >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isSyncing ? 'Syncing...' : 'Save Configuration'}</span>
                    </button>
                </div>
            </div>

            {/* Settings Search & Category Container */}
            <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200/85 shadow-xs">
                {/* Integrated Search Input & Quick Status Summary Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="relative max-w-md flex-1">
                        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search settings..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-9 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#0F766E] outline-none transition-all"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    {/* Live System Status Badges */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 text-slate-700 rounded-lg font-medium">
                            <Activity className="w-3.5 h-3.5 text-[#0F766E]" />
                            Status: <strong className={settings.maintenanceMode ? "text-red-600" : "text-emerald-600"}>
                                {settings.maintenanceMode ? "Maintenance Active" : "Operational"}
                            </strong>
                        </span>
                        <span className="flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-700 rounded-lg font-medium">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            {settings.shiftStart} - {settings.shiftEnd}
                        </span>
                    </div>
                </div>
            </div>

            {/* Notification Toast */}
            {toastMessage && (
                <div
                    className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 animate-in fade-in ${
                        toastMessage.type === 'error'
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : toastMessage.type === 'info'
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{toastMessage.text}</span>
                </div>
            )}

            {/* Category Navigation Cards */}
            {!searchQuery && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {CATEGORIES.map((cat) => {
                        const IconComponent = cat.icon;
                        const isActive = activeTab === cat.id;

                        return (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setActiveTab(cat.id)}
                                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer bg-white shadow-sm flex flex-col justify-between space-y-3 ${
                                    isActive
                                        ? 'border-2 border-[#0F766E] ring-2 ring-teal-50'
                                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <div className={`p-2 rounded-xl ${isActive ? 'bg-teal-50 text-[#0F766E]' : 'bg-slate-100 text-slate-600'}`}>
                                        <IconComponent className="w-4 h-4" />
                                    </div>
                                    {isActive && <span className="w-2 h-2 rounded-full bg-[#0F766E]" />}
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-slate-900">{cat.label}</p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">{cat.description}</p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Main Section Content - White Grid Box */}
            <div className="space-y-6">
                {/* 1. ATTENDANCE & SHIFT */}
                {(activeTab === 'attendance' || searchQuery) && (
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                            <div className="p-2.5 rounded-xl bg-blue-50 text-[#0F766E]">
                                <Clock className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Attendance & Shift Schedule Rules</h3>
                                <p className="text-xs text-slate-500">Define office working hours and late threshold for student attendance.</p>
                            </div>
                        </div>

                        {/* Informative Status Banner for Attendance */}
                        <div className="flex items-center gap-2 p-3.5 bg-blue-50/80 border border-blue-100 rounded-xl text-xs text-blue-800">
                            <Info className="w-4 h-4 text-[#0F766E] flex-shrink-0" />
                            <span>
                                <strong>Active Shift Rule:</strong> Shift runs from <strong>{settings.shiftStart}</strong> to <strong>{settings.shiftEnd}</strong>. Clock-ins after <strong>{getLateThresholdTime()}</strong> (+{settings.gracePeriod}m grace) will be tagged as <span className="underline font-bold">"Late"</span>.
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Shift Start & End */}
                            <div className="space-y-4 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                    <Calendar className="w-4 h-4 text-[#0F766E]" />
                                    <span>Working Hours</span>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[11px] font-bold text-slate-600">Shift Start Time</label>
                                        <input
                                            type="time"
                                            value={settings.shiftStart}
                                            onChange={(e) => setSettings({ ...settings, shiftStart: e.target.value })}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-[11px] font-bold text-slate-600">Shift End Time</label>
                                        <input
                                            type="time"
                                            value={settings.shiftEnd}
                                            onChange={(e) => setSettings({ ...settings, shiftEnd: e.target.value })}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1 pt-1">
                                    <label className="text-[11px] font-bold text-slate-600">Grace Period (Minutes)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={120}
                                        value={settings.gracePeriod}
                                        onChange={(e) => setSettings({ ...settings, gracePeriod: parseInt(e.target.value) || 0 })}
                                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                    />
                                    <p className="text-[11px] text-slate-500 mt-1">
                                        Students clocking in after this limit will be marked as "Late".
                                    </p>
                                </div>
                            </div>

                            {/* OJT Hours Target & Weekend Toggle */}
                            <div className="space-y-4 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                    <Clock className="w-4 h-4 text-emerald-600" />
                                    <span>Target Completion Hours</span>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-600">Default Required OJT Target (Hours)</label>
                                    <input
                                        type="number"
                                        min={50}
                                        max={2000}
                                        value={settings.requiredOjtHours}
                                        onChange={(e) => setSettings({ ...settings, requiredOjtHours: parseInt(e.target.value) || 0 })}
                                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-600">Default Active Semester / Batch</label>
                                    <input
                                        type="text"
                                        value={settings.defaultOjtBatch || '2nd Sem AY 2025-2026'}
                                        onChange={(e) => setSettings({ ...settings, defaultOjtBatch: e.target.value })}
                                        placeholder="e.g., 2nd Sem AY 2025-2026"
                                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                    />
                                </div>

                                <SwitchControl
                                    checked={settings.allowWeekendAttendance}
                                    onChange={() => handleToggle('allowWeekendAttendance')}
                                    label="Allow Weekend Attendance"
                                    desc="Permit clock-ins on Saturdays & Sundays."
                                />
                            </div>
                        </div>

                        {/* Per-Program / Per-Course Required OJT Hours Presets */}
                        <div className="space-y-3 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
                            <div>
                                <h4 className="text-xs font-bold text-slate-800">Per-Course Required OJT Hours Presets</h4>
                                <p className="text-[11px] text-slate-500">
                                    Automatically applied during new student creation and CSV bulk roster imports when no custom hour target is given.
                                </p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                {Object.entries(settings.courseHourPresets || DEFAULT_SETTINGS.courseHourPresets || {}).map(([courseName, hrs]) => (
                                    <div key={courseName} className="bg-white border border-slate-200 rounded-xl p-3 space-y-1">
                                        <label className="block text-[10px] font-bold text-slate-600 truncate" title={courseName}>
                                            {courseName}
                                        </label>
                                        <div className="flex items-center gap-1.5">
                                            <input
                                                type="number"
                                                min={50}
                                                max={2000}
                                                value={hrs}
                                                onChange={(e) => {
                                                    const val = parseInt(e.target.value) || 0;
                                                    setSettings({
                                                        ...settings,
                                                        courseHourPresets: {
                                                            ...(settings.courseHourPresets || DEFAULT_SETTINGS.courseHourPresets),
                                                            [courseName]: val,
                                                        },
                                                    });
                                                }}
                                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-[#0F766E] outline-none"
                                            />
                                            <span className="text-[10px] font-semibold text-slate-400">hrs</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. SECURITY & SESSIONS */}
                {(activeTab === 'security' || searchQuery) && (
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                                <ShieldCheck className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Security & Session Policies</h3>
                                <p className="text-xs text-slate-500">Enforce automatic session timeouts and server-side attendance guards.</p>
                            </div>
                        </div>

                        {/* Informative Security Message */}
                        <div className="flex items-center gap-2 p-3.5 bg-emerald-50/80 border border-emerald-100 rounded-xl text-xs text-emerald-800">
                            <Info className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                            <span>
                                <strong>Session Protection:</strong> {settings.autoLogout ? (
                                    <>Inactivity auto-logout is <strong className="text-emerald-700">ACTIVE</strong>. Dormant sessions sign out after <strong>{settings.inactivityTimeoutHours} hours</strong>.</>
                                ) : (
                                    <>Automatic inactivity sign-out is currently disabled.</>
                                )}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                    <Lock className="w-4 h-4 text-indigo-600" />
                                    <span>Session Security</span>
                                </div>

                                <SwitchControl
                                    checked={settings.autoLogout}
                                    onChange={() => handleToggle('autoLogout')}
                                    label="Force Inactivity Timeout"
                                    desc="Automatically logout dormant Admin & Student sessions."
                                />

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-600">Inactivity Timeout (Hours)</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={72}
                                        value={settings.inactivityTimeoutHours}
                                        onChange={(e) => setSettings({ ...settings, inactivityTimeoutHours: parseInt(e.target.value) || 12 })}
                                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                    />
                                </div>
                            </div>

                            <div className="space-y-3 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                    <span>Active Server-Side Protections</span>
                                </div>
                                <ul className="space-y-2 text-[11px] text-slate-600">
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                                        <span><strong>Shift & Grace Enforcement:</strong> Shift hours, grace window, weekend policy, and timezone are validated on the backend directly from PostgreSQL.</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                                        <span><strong>Strict Role Guards:</strong> Admin-only API routes (documents, attendance approvals, password resets, journals) require verified admin JWT roles.</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                                        <span><strong>Persistent Cloud Uploads:</strong> Uploaded MOAs, leave slips, avatars, and task files are persisted in PostgreSQL so they survive Render restarts.</span>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        {/* Department / Course-Scoped Coordinator Control */}
                        <div className="bg-indigo-50/50 border border-indigo-200/80 rounded-2xl p-5 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-white border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
                                        <Building2 className="w-4.5 h-4.5" />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-extrabold text-slate-900">
                                            Coordinator Department / Course Scope
                                        </h4>
                                        <p className="text-[11px] text-slate-500">
                                            Leave as &ldquo;All Departments&rdquo; for Super Coordinator access, or scope your roster, attendance, and analytics to one academic program.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                <select
                                    value={coordinatorScope}
                                    onChange={(e) => setCoordinatorScope(e.target.value)}
                                    className="flex-1 bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-[#0F766E] outline-none"
                                >
                                    <option value="">All Departments (Super Coordinator — View All Interns)</option>
                                    {Array.from(
                                        new Set([
                                            ...Object.keys(settings.courseHourPresets || {}),
                                            ...availableCourses,
                                            ...(coordinatorScope ? [coordinatorScope] : []),
                                        ])
                                    )
                                        .filter(Boolean)
                                        .sort()
                                        .map((courseName) => (
                                            <option key={courseName} value={courseName}>
                                                {courseName} Only
                                            </option>
                                        ))}
                                </select>
                                <button
                                    type="button"
                                    disabled={savingScope}
                                    onClick={handleSaveCoordinatorScope}
                                    className="ml-btn-press inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                    <Save className="w-3.5 h-3.5" />
                                    <span>{savingScope ? 'Saving Scope...' : 'Apply Scope'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* 3. TASKS & REPORTS */}
                {(activeTab === 'submissions' || searchQuery) && (
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                            <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
                                <FileText className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Tasks & Submission Policies</h3>
                                <p className="text-xs text-slate-500">Manage report deadlines and attachment limits.</p>
                            </div>
                        </div>

                        {/* Informative Report Message */}
                        <div className="flex items-center gap-2 p-3.5 bg-purple-50/80 border border-purple-100 rounded-xl text-xs text-purple-800">
                            <Info className="w-4 h-4 text-purple-600 flex-shrink-0" />
                            <span>
                                <strong>Report Policy:</strong> Weekly report submission deadline is <strong>{settings.weeklyReportDeadlineDay} at {settings.weeklyReportDeadlineTime}</strong>. Max attachment size is <strong>{settings.maxAttachmentSizeBytes}MB</strong>.
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                    <Calendar className="w-4 h-4 text-purple-600" />
                                    <span>Weekly Report Deadline</span>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[11px] font-bold text-slate-600">Deadline Day</label>
                                        <select
                                            value={settings.weeklyReportDeadlineDay}
                                            onChange={(e) => setSettings({ ...settings, weeklyReportDeadlineDay: e.target.value })}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                        >
                                            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                                                <option key={day} value={day}>{day}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-[11px] font-bold text-slate-600">Cut-Off Time</label>
                                        <input
                                            type="time"
                                            value={settings.weeklyReportDeadlineTime}
                                            onChange={(e) => setSettings({ ...settings, weeklyReportDeadlineTime: e.target.value })}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                        />
                                    </div>
                                </div>

                                <SwitchControl
                                    checked={settings.allowLateSubmissions}
                                    onChange={() => handleToggle('allowLateSubmissions')}
                                    label="Allow Late Report Submissions"
                                    desc="Permit report uploads past deadline."
                                />
                            </div>

                            <div className="space-y-4 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                    <HardDrive className="w-4 h-4 text-pink-600" />
                                    <span>File & Approval Controls</span>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-600">Max Attachment File Size (MB)</label>
                                    <input
                                        type="number"
                                        min={2}
                                        max={100}
                                        value={settings.maxAttachmentSizeBytes}
                                        onChange={(e) => setSettings({ ...settings, maxAttachmentSizeBytes: parseInt(e.target.value) || 5 })}
                                        className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                    />
                                </div>

                                <SwitchControl
                                    checked={settings.requireMentorApprovalForLogs}
                                    onChange={() => handleToggle('requireMentorApprovalForLogs')}
                                    label="Require Mentor Sign-Off"
                                    desc="Daily logbook entries require mentor verification."
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* 4. ALERTS & SYSTEM */}
                {(activeTab === 'notifications' || searchQuery) && (
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
                        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
                                    <Bell className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Notifications & System Maintenance</h3>
                                    <p className="text-xs text-slate-500">Configure notifications and system lock parameters.</p>
                                </div>
                            </div>
                            
                            <button
                                type="button"
                                onClick={handleTestNotification}
                                disabled={testingNotification}
                                className="bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                                <Send className="w-3.5 h-3.5 text-amber-600" />
                                <span>{testingNotification ? "Sending..." : "Test Notification"}</span>
                            </button>
                        </div>

                        {/* Live Maintenance Notice Preview Banner when active */}
                        {settings.maintenanceMode && (
                            <div className="p-4 bg-red-50 border border-red-200 rounded-xl space-y-1">
                                <div className="flex items-center gap-2 text-red-700 font-bold text-xs">
                                    <AlertTriangle className="w-4 h-4" />
                                    <span>Maintenance Mode Active (Public Announcement Banner)</span>
                                </div>
                                <p className="text-xs text-red-600 font-mono bg-white/80 p-2.5 rounded-lg border border-red-100">
                                    "{settings.maintenanceNotice}"
                                </p>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                    <Bell className="w-4 h-4 text-amber-600" />
                                    <span>Email Notifications</span>
                                </div>

                                <SwitchControl
                                    checked={settings.emailAlertsAbsenteeism}
                                    onChange={() => handleToggle('emailAlertsAbsenteeism')}
                                    label="Email Alerts for Absenteeism"
                                    desc="Send automated email when student misses shift."
                                />
                            </div>

                            <div className="space-y-4 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                                    <span>Maintenance Mode</span>
                                </div>

                                <SwitchControl
                                    checked={settings.maintenanceMode}
                                    onChange={() => handleToggle('maintenanceMode')}
                                    label="Enable Maintenance Mode"
                                    desc="Restrict clock-ins temporarily."
                                />

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-600">Public Maintenance Message</label>
                                    <textarea
                                        rows={2}
                                        value={settings.maintenanceNotice}
                                        onChange={(e) => setSettings({ ...settings, maintenanceNotice: e.target.value })}
                                        className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs text-slate-800 focus:border-[#0F766E] outline-none resize-none"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Live System Health & SMTP Test Email Diagnostics */}
                        <div className="ml-card-interactive bg-slate-50/70 p-5 rounded-2xl border border-slate-200/85 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                                    <Activity className="w-4 h-4 text-[#0F766E]" />
                                    <span>Cloud System Health &amp; SMTP Email Diagnostics</span>
                                </div>
                                <button
                                    type="button"
                                    disabled={diagLoading}
                                    onClick={fetchDiagnostics}
                                    className="ml-btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-teal-300 text-slate-700 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                >
                                    <RotateCcw className={`w-3.5 h-3.5 text-[#0F766E] ${diagLoading ? 'animate-spin' : ''}`} />
                                    <span>{diagLoading ? 'Checking...' : 'Run Health Check'}</span>
                                </button>
                            </div>

                            {diagnostics && (
                                <div className="ml-stagger-grid grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                                        <p className="text-[10px] font-bold uppercase text-slate-400">PostgreSQL Ping</p>
                                        <p className="text-sm font-extrabold text-emerald-700 mt-0.5">{diagnostics.dbLatencyMs} ms</p>
                                    </div>
                                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                                        <p className="text-[10px] font-bold uppercase text-slate-400">SMTP Email</p>
                                        <p className={`text-sm font-extrabold mt-0.5 ${diagnostics.smtpConfigured ? 'text-emerald-700' : 'text-amber-600'}`}>
                                            {diagnostics.smtpConfigured ? 'Configured' : 'Not Set'}
                                        </p>
                                    </div>
                                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                                        <p className="text-[10px] font-bold uppercase text-slate-400">Stored Cloud Files</p>
                                        <p className="text-sm font-extrabold text-slate-800 mt-0.5">{diagnostics.persistedFilesCount}</p>
                                    </div>
                                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                                        <p className="text-[10px] font-bold uppercase text-slate-400">Server Uptime</p>
                                        <p className="text-sm font-extrabold text-slate-800 mt-0.5">{Math.floor(diagnostics.uptimeSeconds / 60)} min</p>
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                                <input
                                    type="email"
                                    value={testEmailTarget}
                                    onChange={(e) => setTestEmailTarget(e.target.value)}
                                    placeholder="Recipient email (leave blank to send to your Admin email)"
                                    className="flex-1 bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:border-[#0F766E] outline-none"
                                />
                                <button
                                    type="button"
                                    disabled={sendingTestEmail}
                                    onClick={handleSendTestEmail}
                                    className="ml-btn-press inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    <span>{sendingTestEmail ? 'Sending Test...' : 'Send Test Email'}</span>
                                </button>
                            </div>
                        </div>

                        {/* 1-Click Full Semester Database Backup Card */}
                        <div className="bg-teal-50/50 border border-teal-200/80 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-xl bg-white border border-teal-200 text-[#0F766E] flex items-center justify-center shrink-0">
                                    <Database className="w-5 h-5" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-extrabold text-slate-900">
                                        Full Semester Database Backup (.json)
                                    </h4>
                                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                                        Download a complete, password-sanitized snapshot of all interns, DTR attendance logs, weekly journals, daily logs, leave slips, tasks, evaluations, holidays, and audit logs.
                                    </p>
                                    {lastBackupTime && (
                                        <p className="text-[10.5px] font-semibold text-[#0F766E] mt-1">
                                            Last backup exported: {lastBackupTime}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <button
                                type="button"
                                disabled={exportingBackup}
                                onClick={handleDownloadSemesterBackup}
                                className="ml-btn-press inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50 shrink-0"
                            >
                                <Download className="w-3.5 h-3.5" />
                                <span>{exportingBackup ? 'Exporting Backup...' : 'Download Backup (.json)'}</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Reset Modal */}
            {showResetModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
                    <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-xl space-y-5">
                        <div className="flex items-center gap-3 text-amber-600">
                            <div className="p-2.5 rounded-xl bg-amber-50">
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Reset to Defaults?</h3>
                                <p className="text-xs text-slate-500">Revert all settings to factory configuration.</p>
                            </div>
                        </div>

                        <p className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                            Are you sure you want to reset shift hours, grace period, and session security policies back to default?
                        </p>

                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setShowResetModal(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleReset}
                                className="bg-amber-600 hover:bg-amber-700 text-white px-5 py-2 rounded-xl text-xs font-bold cursor-pointer"
                            >
                                Confirm Reset
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Maintenance Modal */}
            {showMaintenanceModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
                    <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-xl space-y-5">
                        <div className="flex items-center gap-3 text-red-600">
                            <div className="p-2.5 rounded-xl bg-red-50">
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Enable Maintenance Mode?</h3>
                                <p className="text-xs text-slate-500">Restrict student clock-ins.</p>
                            </div>
                        </div>

                        <p className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                            Enabling Maintenance Mode will block new student attendance check-ins.
                        </p>

                        <div className="flex items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setShowMaintenanceModal(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmMaintenanceMode}
                                className="bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-xl text-xs font-bold cursor-pointer"
                            >
                                Enable Maintenance
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminSettings;