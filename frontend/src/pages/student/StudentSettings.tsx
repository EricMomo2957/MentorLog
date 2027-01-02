import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { getAdminSettings, syncAdminSettingsFromServer } from '../admin/AdminSettings';
import { playPortalChime } from '../../utils/soundEffects';
import {
    User,
    Lock,
    Bell,
    Sliders,
    Save,
    RotateCcw,
    ShieldCheck,
    CheckCircle2,
    Search,
    X,
    Clock,
    Activity,
    Info,
    AlertCircle,
    Phone,
    Mail,
    BookOpen,
    Hash,
    Eye,
    EyeOff
} from 'lucide-react';

export interface StudentSettingsState {
    // Profile Details
    full_name: string;
    email: string;
    phone: string;
    student_id: string;
    course: string;
    year_level: string;

    // Security Details
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
    notifyDeviceLogin: boolean;

    // Notification Preferences
    emailAlertsTask: boolean;
    emailAlertsAnnouncement: boolean;
    shiftReminders: boolean;

    // App Preferences
    autoSaveDrafts: boolean;
    compactDashboard: boolean;
    soundEffects: boolean;
}

export const DEFAULT_STUDENT_SETTINGS: StudentSettingsState = {
    full_name: '',
    email: '',
    phone: '',
    student_id: '',
    course: '',
    year_level: '',

    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    notifyDeviceLogin: true,

    emailAlertsTask: true,
    emailAlertsAnnouncement: true,
    shiftReminders: true,

    autoSaveDrafts: true,
    compactDashboard: false,
    soundEffects: true
};

export const STUDENT_STORAGE_KEY = 'mentorlog_student_settings';

export const getStudentSettings = (): StudentSettingsState => {
    try {
        const saved = localStorage.getItem(STUDENT_STORAGE_KEY);
        return saved ? { ...DEFAULT_STUDENT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_STUDENT_SETTINGS;
    } catch {
        return DEFAULT_STUDENT_SETTINGS;
    }
};

type CategoryKey = 'profile' | 'security' | 'notifications' | 'preferences';

interface CategoryTab {
    id: CategoryKey;
    label: string;
    description: string;
    icon: React.ElementType;
    activeTabBg: string;
    inactiveTabBg: string;
    iconBgActive: string;
    iconBgInactive: string;
    dotColor: string;
}

const CATEGORIES: CategoryTab[] = [
    {
        id: 'profile',
        label: 'Profile & Identity',
        description: 'Personal details, contact info & course track',
        icon: User,
        activeTabBg: 'bg-indigo-50/80 border-2 border-indigo-600 ring-2 ring-indigo-200/60 shadow-xs text-slate-900',
        inactiveTabBg: 'bg-white border-slate-200/90 hover:bg-slate-50 hover:border-indigo-300 text-slate-700',
        iconBgActive: 'bg-indigo-600 text-white',
        iconBgInactive: 'bg-indigo-50 text-indigo-700',
        dotColor: 'bg-indigo-600',
    },
    {
        id: 'security',
        label: 'Security & Credentials',
        description: 'Password updates & account protection',
        icon: Lock,
        activeTabBg: 'bg-emerald-50/80 border-2 border-emerald-600 ring-2 ring-emerald-200/60 shadow-xs text-slate-900',
        inactiveTabBg: 'bg-white border-slate-200/90 hover:bg-slate-50 hover:border-emerald-300 text-slate-700',
        iconBgActive: 'bg-emerald-600 text-white',
        iconBgInactive: 'bg-emerald-50 text-emerald-700',
        dotColor: 'bg-emerald-600',
    },
    {
        id: 'notifications',
        label: 'Alerts & Notifications',
        description: 'Task updates, announcements & shift alerts',
        icon: Bell,
        activeTabBg: 'bg-purple-50/80 border-2 border-purple-600 ring-2 ring-purple-200/60 shadow-xs text-slate-900',
        inactiveTabBg: 'bg-white border-slate-200/90 hover:bg-slate-50 hover:border-purple-300 text-slate-700',
        iconBgActive: 'bg-purple-600 text-white',
        iconBgInactive: 'bg-purple-50 text-purple-700',
        dotColor: 'bg-purple-600',
    },
    {
        id: 'preferences',
        label: 'Portal Preferences',
        description: 'Auto-save drafts, compact layout & sound FX',
        icon: Sliders,
        activeTabBg: 'bg-amber-50/80 border-2 border-amber-500 ring-2 ring-amber-200/60 shadow-xs text-slate-900',
        inactiveTabBg: 'bg-white border-slate-200/90 hover:bg-slate-50 hover:border-amber-300 text-slate-700',
        iconBgActive: 'bg-amber-500 text-white',
        iconBgInactive: 'bg-amber-50 text-amber-700',
        dotColor: 'bg-amber-500',
    }
];

const extractPreferences = (s: StudentSettingsState) => ({
    notifyDeviceLogin: s.notifyDeviceLogin,
    emailAlertsTask: s.emailAlertsTask,
    emailAlertsAnnouncement: s.emailAlertsAnnouncement,
    shiftReminders: s.shiftReminders,
    autoSaveDrafts: s.autoSaveDrafts,
    compactDashboard: s.compactDashboard,
    soundEffects: s.soundEffects,
});

const StudentSettings: React.FC = () => {
    const [settings, setSettings] = useState<StudentSettingsState>(getStudentSettings);
    const [savedSettings, setSavedSettings] = useState<StudentSettingsState>(settings);
    const [activeTab, setActiveTab] = useState<CategoryKey>('profile');
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);
    const [showResetModal, setShowResetModal] = useState(false);
    const [showPasswords, setShowPasswords] = useState({ current: false, next: false, confirm: false });
    const [adminTimeoutPolicy, setAdminTimeoutPolicy] = useState(() => {
        const adm = getAdminSettings();
        return { enabled: adm.autoLogout, hours: Math.max(1, Number(adm.inactivityTimeoutHours) || 12) };
    });

    const isDirty = JSON.stringify(settings) !== JSON.stringify(savedSettings);

    const normalizedSearch = searchQuery.trim().toLowerCase();
    const matchesSearch = (keywords: string) =>
        !normalizedSearch || keywords.toLowerCase().includes(normalizedSearch);

    const showProfileSection = normalizedSearch
        ? matchesSearch('profile identity full name email address phone student id course degree program year level batch academic')
        : activeTab === 'profile';
    const showSecuritySection = normalizedSearch
        ? matchesSearch('security credentials password update current new confirm session protection new login alert device timeout')
        : activeTab === 'security';
    const showNotificationsSection = normalizedSearch
        ? matchesSearch('alerts notifications email task assignment admin announcement shift attendance reminders')
        : activeTab === 'notifications';
    const showPreferencesSection = normalizedSearch
        ? matchesSearch('portal preferences experience ui auto-save submission drafts high-density compact view dashboard audio feedback chimes sound')
        : activeTab === 'preferences';
    const hasSearchResults =
        showProfileSection || showSecuritySection || showNotificationsSection || showPreferencesSection;

    const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
        setToastMessage({ text, type });
        setTimeout(() => setToastMessage(null), 3500);
    };

    // Fetch user profile + server-persisted preferences on load
    useEffect(() => {
        syncAdminSettingsFromServer().then((adm) => {
            setAdminTimeoutPolicy({
                enabled: adm.autoLogout,
                hours: Math.max(1, Number(adm.inactivityTimeoutHours) || 12),
            });
        });

        const fetchUserData = async () => {
            try {
                const res = await api.get('/auth/profile');
                const data = res.data;
                const userData = data.user || data;

                if (userData) {
                    const serverPrefs =
                        userData.student_preferences && typeof userData.student_preferences === 'object'
                            ? userData.student_preferences
                            : {};

                    const loadedProfile: Partial<StudentSettingsState> = {
                        full_name: userData.full_name || '',
                        email: userData.email || '',
                        phone: userData.phone || '',
                        student_id: userData.student_id || '',
                        course: userData.course || '',
                        year_level: userData.year_level || '',
                        ...serverPrefs,
                    };

                    setSettings(prev => {
                        const merged = { ...prev, ...loadedProfile };
                        setSavedSettings(merged);
                        localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(merged));
                        window.dispatchEvent(new CustomEvent('student_settings_updated', { detail: merged }));
                        return merged;
                    });
                }
            } catch (err) {
                console.error("Failed to load profile", err);
            }
        };
        fetchUserData();
    }, []);

    const handleSave = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();

        if (settings.newPassword) {
            if (settings.newPassword.trim().length < 6) {
                showToast('New password must be at least 6 characters long.', 'error');
                return;
            }
            if (!settings.currentPassword) {
                showToast('Please enter your current password to set a new password.', 'error');
                return;
            }
            if (settings.newPassword !== settings.confirmPassword) {
                showToast('New password and confirmation password do not match.', 'error');
                return;
            }
        }

        setLoading(true);

        try {
            const response = await api.put('/auth/profile', {
                full_name: settings.full_name,
                phone: settings.phone,
                student_id: settings.student_id,
                course: settings.course,
                year_level: settings.year_level,
                student_preferences: extractPreferences(settings),
                current_password: settings.currentPassword || undefined,
                new_password: settings.newPassword || undefined,
            });

            if (response.data?.success) {
                const cleanSettings = {
                    ...settings,
                    currentPassword: '',
                    newPassword: '',
                    confirmPassword: ''
                };
                
                setSettings(cleanSettings);
                setSavedSettings(cleanSettings);
                localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(cleanSettings));

                // Broadcast events for UI components to re-render
                window.dispatchEvent(new Event('profileUpdated'));
                window.dispatchEvent(new CustomEvent('student_settings_updated', { detail: cleanSettings }));

                playPortalChime('success');
                showToast('Student settings and profile saved to your account!');
            } else {
                showToast(response.data?.message || 'Failed to update profile.', 'error');
            }
        } catch (err: any) {
            showToast(err.response?.data?.message || 'Failed to save settings. Network error.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleReset = async () => {
        // Preserve loaded profile identity; reset ONLY preference toggles to defaults
        const resetState: StudentSettingsState = {
            ...settings,
            notifyDeviceLogin: DEFAULT_STUDENT_SETTINGS.notifyDeviceLogin,
            emailAlertsTask: DEFAULT_STUDENT_SETTINGS.emailAlertsTask,
            emailAlertsAnnouncement: DEFAULT_STUDENT_SETTINGS.emailAlertsAnnouncement,
            shiftReminders: DEFAULT_STUDENT_SETTINGS.shiftReminders,
            autoSaveDrafts: DEFAULT_STUDENT_SETTINGS.autoSaveDrafts,
            compactDashboard: DEFAULT_STUDENT_SETTINGS.compactDashboard,
            soundEffects: DEFAULT_STUDENT_SETTINGS.soundEffects,
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
        };
        setSettings(resetState);
        setSavedSettings(resetState);
        localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(resetState));
        window.dispatchEvent(new CustomEvent('student_settings_updated', { detail: resetState }));
        setShowResetModal(false);

        try {
            await api.put('/auth/profile', {
                student_preferences: extractPreferences(resetState),
            });
            showToast('Reset preferences to defaults while keeping your profile intact.', 'info');
        } catch {
            showToast('Preferences reset locally; click Save Settings when back online.', 'info');
        }
    };

    const handleToggle = async (key: keyof StudentSettingsState) => {
        const nextVal = !settings[key];
        const updated = { ...settings, [key]: nextVal };
        setSettings(updated);
        setSavedSettings((prev) => ({ ...prev, [key]: nextVal }));
        localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('student_settings_updated', { detail: updated }));

        if (key === 'soundEffects' && nextVal) {
            playPortalChime('success', true);
        }
        if (key === 'autoSaveDrafts' && !nextVal) {
            localStorage.removeItem('mentorlog_draft_submission');
            localStorage.removeItem('mentorlog_draft_request');
            localStorage.removeItem('mentorlog_draft_journal');
        }

        try {
            await api.put('/auth/profile', {
                student_preferences: extractPreferences(updated),
            });
            showToast('Preference saved to your account.', 'info');
        } catch {
            showToast('Saved locally — will sync when server reconnects.', 'info');
        }
    };

    // Switch Control Component matching AdminSettings
    const SwitchControl = ({
        checked,
        onChange,
        label,
        desc,
        colorClass = 'bg-[#0F766E]',
        borderColor = 'border-slate-200'
    }: {
        checked: boolean;
        onChange: () => void;
        label: string;
        desc: string;
        colorClass?: string;
        borderColor?: string;
    }) => (
        <div className={`flex items-center justify-between p-4 bg-white border ${borderColor} rounded-xl hover:shadow-xs transition-all`}>
            <div className="space-y-0.5 pr-4">
                <p className="text-xs font-bold text-slate-800">{label}</p>
                <p className="text-[11px] text-slate-500">{desc}</p>
            </div>
            <button
                type="button"
                onClick={onChange}
                className={`w-11 h-6 rounded-full relative transition-colors duration-200 flex-shrink-0 cursor-pointer focus:outline-none ${
                    checked ? colorClass : 'bg-slate-200'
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
            <div className="ml-page-enter exec-header-bar flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <User className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Student Configuration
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
                            Manage your profile identity, contact information, password security, and portal notification preferences.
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
                        onClick={(e) => handleSave(e)}
                        disabled={loading}
                        className={`px-4 py-2 rounded-full font-semibold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white ${
                            isDirty ? 'ring-2 ring-teal-300' : ''
                        } ${loading ? 'opacity-50 cursor-wait' : ''}`}
                    >
                        <Save className="w-3.5 h-3.5" />
                        <span>{loading ? 'Saving...' : 'Save Settings'}</span>
                    </button>
                </div>
            </div>

            {/* Settings Search & Category Container */}
            <div className="bg-white p-6 md:p-7 rounded-2xl border border-slate-200/85 shadow-xs space-y-6">
                <div className="hidden">
                </div>

                {/* Integrated Search Input & Quick Status Summary Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-slate-100">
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

                    {/* Live Student Status Badges */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 text-slate-700 rounded-lg font-medium">
                            <Activity className="w-3.5 h-3.5 text-[#0F766E]" />
                            Account Status: <strong className="text-emerald-600">Active Intern</strong>
                        </span>
                        {settings.student_id && (
                            <span className="flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-700 rounded-lg font-medium font-mono">
                                <Hash className="w-3.5 h-3.5 text-slate-500" />
                                {settings.student_id}
                            </span>
                        )}
                        {settings.course && (
                            <span className="flex items-center gap-1 px-3 py-1 bg-slate-100 text-slate-700 rounded-lg font-medium">
                                <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                                {settings.course}
                            </span>
                        )}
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
                            ? 'border-teal-200 bg-teal-50 text-[#0F766E]'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                >
                    {toastMessage.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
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
                                className={`p-4.5 rounded-2xl border text-left transition-all cursor-pointer shadow-xs flex flex-col justify-between space-y-3 ${
                                    isActive
                                        ? cat.activeTabBg
                                        : `${cat.inactiveTabBg}`
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <div className={`p-2 rounded-xl transition-colors ${isActive ? cat.iconBgActive : cat.iconBgInactive}`}>
                                        <IconComponent className="w-4 h-4" />
                                    </div>
                                    {isActive && <span className={`w-2.5 h-2.5 rounded-full ${cat.dotColor}`} />}
                                </div>
                                <div>
                                    <p className="text-xs font-extrabold tracking-tight">{cat.label}</p>
                                    <p className="text-[11px] opacity-80 mt-0.5 leading-snug">{cat.description}</p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Main Section Content - Distinct Themed Grid Boxes */}
            <div className="space-y-6">
                {!hasSearchResults && (
                    <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center space-y-2.5 shadow-xs">
                        <Search className="w-7 h-7 text-slate-300 mx-auto" />
                        <p className="text-sm font-bold text-slate-800">No settings matched &ldquo;{searchQuery}&rdquo;</p>
                        <p className="text-xs text-slate-500">Try searching for password, alerts, compact view, drafts, or chimes.</p>
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="mt-1 px-4 py-1.5 rounded-full bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold cursor-pointer transition-colors"
                        >
                            Clear Search
                        </button>
                    </div>
                )}

                {/* 1. PROFILE & IDENTITY */}
                {showProfileSection && (
                    <div className="bg-white border border-slate-200/90 border-l-4 border-l-indigo-600 rounded-3xl p-6 md:p-8 shadow-xs space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-xs">
                                <User className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">Profile & Identity Details</h3>
                                <p className="text-xs text-slate-500">Update your account name, contact details, and academic track information.</p>
                            </div>
                        </div>

                        {/* Informative Status Banner for Profile */}
                        <div className="flex items-center gap-2 p-3.5 bg-indigo-50/70 border border-indigo-200/80 rounded-xl text-xs text-indigo-900 shadow-2xs">
                            <Info className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                            <span>
                                <strong>Academic Record Verification:</strong> Your Email Address and Student ID are linked to your official OJT internship records. Contact your mentor for structural changes.
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Personal Details */}
                            <div className="space-y-4 bg-white p-5 rounded-2xl border border-indigo-100/90 shadow-2xs">
                                <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                                    <User className="w-4 h-4 text-indigo-600" />
                                    <span>Personal Information</span>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-700">Full Name</label>
                                    <input
                                        type="text"
                                        value={settings.full_name}
                                        onChange={(e) => setSettings({ ...settings, full_name: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:bg-white focus:border-indigo-600 outline-none transition-all"
                                        placeholder="Enter your full name"
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-700">Email Address (Read-only)</label>
                                    <div className="relative">
                                        <Mail className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="email"
                                            value={settings.email}
                                            disabled
                                            className="w-full bg-slate-100 border border-slate-200 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-400 cursor-not-allowed font-mono"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-700">Phone Number</label>
                                    <div className="relative">
                                        <Phone className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="text"
                                            value={settings.phone}
                                            onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                                            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-800 focus:bg-white focus:border-indigo-600 outline-none transition-all"
                                            placeholder="+63 900 000 0000"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Academic & OJT Track Information */}
                            <div className="space-y-4 bg-white p-5 rounded-2xl border border-indigo-100/90 shadow-2xs">
                                <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                                    <BookOpen className="w-4 h-4 text-indigo-600" />
                                    <span>Academic & Internship Details</span>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-700">Student ID Number</label>
                                    <div className="relative">
                                        <Hash className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="text"
                                            value={settings.student_id}
                                            onChange={(e) => setSettings({ ...settings, student_id: e.target.value })}
                                            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-800 focus:bg-white focus:border-indigo-600 outline-none font-mono transition-all"
                                            placeholder="e.g. 2024-00123"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-700">Course / Degree Program</label>
                                    <input
                                        type="text"
                                        value={settings.course}
                                        onChange={(e) => setSettings({ ...settings, course: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:bg-white focus:border-indigo-600 outline-none transition-all"
                                        placeholder="e.g. BS Information Technology"
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-700">Year Level / Batch</label>
                                    <input
                                        type="text"
                                        value={settings.year_level}
                                        onChange={(e) => setSettings({ ...settings, year_level: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:bg-white focus:border-indigo-600 outline-none transition-all"
                                        placeholder="e.g. 4th Year - Senior"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. SECURITY & CREDENTIALS */}
                {showSecuritySection && (
                    <div className="bg-white border border-slate-200/90 border-l-4 border-l-emerald-600 rounded-3xl p-6 md:p-8 shadow-xs space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                            <div className="p-2.5 rounded-xl bg-emerald-600 text-white shadow-xs">
                                <ShieldCheck className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">Security & Account Credentials</h3>
                                <p className="text-xs text-slate-500">Update account password and manage device login notifications.</p>
                            </div>
                        </div>

                        {/* Informative Security Message */}
                        <div className="flex items-center gap-2 p-3.5 bg-emerald-50/70 border border-emerald-200/80 rounded-xl text-xs text-emerald-900 shadow-2xs">
                            <Info className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                            <span>
                                <strong>Password Guidelines:</strong> Enter your current password to authorize password changes. Use a strong password containing letters and numbers.
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Password Change Box */}
                            <div className="space-y-4 bg-white p-5 rounded-2xl border border-emerald-100/90 shadow-2xs">
                                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                                    <Lock className="w-4 h-4 text-emerald-600" />
                                    <span>Update Password</span>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-700">Current Password</label>
                                    <div className="relative">
                                        <input
                                            type={showPasswords.current ? 'text' : 'password'}
                                            value={settings.currentPassword || ''}
                                            onChange={(e) => setSettings({ ...settings, currentPassword: e.target.value })}
                                            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-3.5 pr-9 py-2 text-xs text-slate-800 focus:bg-white focus:border-emerald-600 outline-none transition-all"
                                            placeholder="••••••••"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPasswords((p) => ({ ...p, current: !p.current }))}
                                            aria-label={showPasswords.current ? 'Hide current password' : 'Show current password'}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            {showPasswords.current ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-700">New Password (min. 6 characters)</label>
                                    <div className="relative">
                                        <input
                                            type={showPasswords.next ? 'text' : 'password'}
                                            value={settings.newPassword || ''}
                                            onChange={(e) => setSettings({ ...settings, newPassword: e.target.value })}
                                            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-3.5 pr-9 py-2 text-xs text-slate-800 focus:bg-white focus:border-emerald-600 outline-none transition-all"
                                            placeholder="••••••••"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPasswords((p) => ({ ...p, next: !p.next }))}
                                            aria-label={showPasswords.next ? 'Hide new password' : 'Show new password'}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            {showPasswords.next ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[11px] font-bold text-slate-700">Confirm New Password</label>
                                    <div className="relative">
                                        <input
                                            type={showPasswords.confirm ? 'text' : 'password'}
                                            value={settings.confirmPassword || ''}
                                            onChange={(e) => setSettings({ ...settings, confirmPassword: e.target.value })}
                                            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-3.5 pr-9 py-2 text-xs text-slate-800 focus:bg-white focus:border-emerald-600 outline-none transition-all"
                                            placeholder="••••••••"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPasswords((p) => ({ ...p, confirm: !p.confirm }))}
                                            aria-label={showPasswords.confirm ? 'Hide confirmation password' : 'Show confirmation password'}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            {showPasswords.confirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Session & Device Controls */}
                            <div className="space-y-4 bg-white p-5 rounded-2xl border border-emerald-100/90 shadow-2xs">
                                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                    <span>Session Protection</span>
                                </div>

                                <SwitchControl
                                    checked={settings.notifyDeviceLogin}
                                    onChange={() => handleToggle('notifyDeviceLogin')}
                                    label="New Login Alert"
                                    desc="Receive security notification alerts when a new device accesses your account."
                                    colorClass="bg-emerald-600"
                                    borderColor="border-emerald-100"
                                />

                                <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl space-y-1">
                                    <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                                        <Clock className="w-3.5 h-3.5 text-emerald-600" />
                                        Session Security Timeout
                                    </p>
                                    <p className="text-[11px] text-emerald-700">
                                        {adminTimeoutPolicy.enabled
                                            ? `Inactive portal sessions automatically terminate after ${adminTimeoutPolicy.hours} hour${adminTimeoutPolicy.hours === 1 ? '' : 's'} (per administrator security policy).`
                                            : 'Automatic inactivity logout is currently disabled by your administrator.'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 3. ALERTS & NOTIFICATIONS */}
                {showNotificationsSection && (
                    <div className="bg-white border border-slate-200/90 border-l-4 border-l-purple-600 rounded-3xl p-6 md:p-8 shadow-xs space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                            <div className="p-2.5 rounded-xl bg-purple-600 text-white shadow-xs">
                                <Bell className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">Alerts & Notification Preferences</h3>
                                <p className="text-xs text-slate-500">Customize how and when you receive portal alerts, announcements, and task updates.</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <SwitchControl
                                checked={settings.emailAlertsTask}
                                onChange={() => handleToggle('emailAlertsTask')}
                                label="Task Assignment Notifications"
                                desc="Receive email alerts whenever mentors assign new OJT tasks or update task statuses."
                                colorClass="bg-purple-600"
                                borderColor="border-purple-100"
                            />

                            <SwitchControl
                                checked={settings.emailAlertsAnnouncement}
                                onChange={() => handleToggle('emailAlertsAnnouncement')}
                                label="Admin Announcement Alerts"
                                desc="Receive instant email updates for official announcements posted by administrative staff."
                                colorClass="bg-purple-600"
                                borderColor="border-purple-100"
                            />

                            <SwitchControl
                                checked={settings.shiftReminders}
                                onChange={() => handleToggle('shiftReminders')}
                                label="Shift & Attendance Reminders"
                                desc="Receive timely notifications prior to shift duty start times and daily time record submissions."
                                colorClass="bg-purple-600"
                                borderColor="border-purple-100"
                            />
                        </div>
                    </div>
                )}

                {/* 4. PORTAL PREFERENCES */}
                {showPreferencesSection && (
                    <div className="bg-white border border-slate-200/90 border-l-4 border-l-amber-500 rounded-3xl p-6 md:p-8 shadow-xs space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                            <div className="p-2.5 rounded-xl bg-amber-500 text-white shadow-xs">
                                <Sliders className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">Portal Experience & UI Preferences</h3>
                                <p className="text-xs text-slate-500">Personalize your student dashboard view and automatic draft behaviors.</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <SwitchControl
                                checked={settings.autoSaveDrafts}
                                onChange={() => handleToggle('autoSaveDrafts')}
                                label="Auto-Save Submission Drafts"
                                desc="Automatically preserve document submission notes and request drafts while typing."
                                colorClass="bg-amber-500"
                                borderColor="border-amber-100"
                            />

                            <SwitchControl
                                checked={settings.compactDashboard}
                                onChange={() => handleToggle('compactDashboard')}
                                label="High-Density Compact View"
                                desc="Use compact card dimensions on the student dashboard for faster navigation."
                                colorClass="bg-amber-500"
                                borderColor="border-amber-100"
                            />

                            <SwitchControl
                                checked={settings.soundEffects}
                                onChange={() => handleToggle('soundEffects')}
                                label="Audio Feedback & Chimes"
                                desc="Play subtle chime sounds upon successful clock-in, clock-out, and task submissions."
                                colorClass="bg-amber-500"
                                borderColor="border-amber-100"
                            />
                        </div>
                    </div>
                )}

            </div>

            {/* Reset Confirmation Modal */}
            {showResetModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 text-center">
                        <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-2">
                            <RotateCcw className="w-6 h-6" />
                        </div>

                        <div>
                            <h3 className="text-lg font-bold text-slate-900">Reset Student Preferences?</h3>
                            <p className="text-xs text-slate-500 mt-1">
                                Are you sure you want to revert all notification alerts, UI preferences, and security settings back to default parameters?
                            </p>
                        </div>

                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowResetModal(false)}
                                className="w-1/2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleReset}
                                className="w-1/2 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all"
                            >
                                Reset Defaults
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentSettings;