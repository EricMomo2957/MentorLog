import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import logoPhoto from '../../assets/mentorlogOption.png';
import api from '../../services/api';
import { NotificationDropdown } from '../../components/NotificationDropdown';
import {
    LayoutDashboard, CheckSquare, Calendar, MessageSquare,
    Inbox, Megaphone, User, HelpCircle, FileText, Settings, LogOut, Search, AlertTriangle,
    PanelLeftClose, PanelLeftOpen, Award, ChevronRight, BookOpen, X, Menu, GraduationCap,
    Sun, Moon, Globe, Keyboard
} from 'lucide-react';
import { getAdminSettings, syncAdminSettingsFromServer } from '../admin/AdminSettings';
import { getStudentSettings, STUDENT_STORAGE_KEY } from './StudentSettings';
import { getAssetUrl } from '../../utils/assetUrl';
import { ThemeToggle, useTheme } from '../../components/ui/ThemeToggle';
import { openKeyboardShortcutsModal } from '../../components/ui/KeyboardShortcutsModal';
import { LiveShiftStatusPill } from '../../components/ui/LiveShiftStatusPill';
import { useInactivityLogout } from '../../utils/useInactivityLogout';

interface NavItem {
    path: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
    title: string;
    items: NavItem[];
}

const getFullPicUrl = (path?: string) => getAssetUrl(path);

const StudentLayout = ({ children }: { children: React.ReactNode }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { isDark, toggleTheme } = useTheme();
    useInactivityLogout();

    const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
    const [userName, setUserName] = useState<string>(localStorage.getItem('userName') || 'Student Intern');
    const [userPic, setUserPic] = useState<string | undefined>(undefined);
    const [userCourse, setUserCourse] = useState<string | undefined>(undefined);
    const [userEmail, setUserEmail] = useState<string | undefined>(undefined);

    const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
    const [quickQuery, setQuickQuery] = useState('');
    const [activeCmdIdx, setActiveCmdIdx] = useState(0);
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const [badgeCounts, setBadgeCounts] = useState<Record<string, number>>({});
    const [compactDashboard, setCompactDashboard] = useState<boolean>(() => getStudentSettings().compactDashboard);

    const fetchStudentBadges = useCallback(async () => {
        try {
            const [taskRes, annRes] = await Promise.allSettled([
                api.get('/tasks/my-tasks'),
                api.get('/announcements/all'),
            ]);
            const counts: Record<string, number> = {};
            if (taskRes.status === 'fulfilled') {
                const list = Array.isArray(taskRes.value.data) ? taskRes.value.data : taskRes.value.data?.data || [];
                counts['/tasks'] = list.filter((t: any) => t.status !== 'Completed').length;
            }
            if (annRes.status === 'fulfilled') {
                const list = Array.isArray(annRes.value.data) ? annRes.value.data : annRes.value.data?.data || [];
                const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
                counts['/announcements'] = list.filter((a: any) => a.created_at && new Date(a.created_at).getTime() >= weekAgo).length;
            }
            setBadgeCounts(counts);
        } catch {
            // Non-blocking
        }
    }, []);

    useEffect(() => {
        setIsMobileOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        fetchStudentBadges();
    }, [fetchStudentBadges, location.pathname]);

    useEffect(() => {
        setActiveCmdIdx(0);
    }, [quickQuery, isQuickSearchOpen]);

    const fetchUserProfile = useCallback(async () => {
        try {
            const res = await api.get('/auth/profile');
            const userData = res.data?.user || res.data;
            if (userData) {
                if (userData.full_name) {
                    setUserName(userData.full_name);
                    localStorage.setItem('userName', userData.full_name);
                }
                if (userData.profile_pic) setUserPic(userData.profile_pic);
                if (userData.course) setUserCourse(userData.course);
                if (userData.email) setUserEmail(userData.email);
                if (userData.student_preferences && typeof userData.student_preferences === 'object') {
                    const merged = { ...getStudentSettings(), ...userData.student_preferences };
                    localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(merged));
                    setCompactDashboard(Boolean(merged.compactDashboard));
                }
            }
        } catch (err) {
            console.error('Layout Profile Fetch Error:', err);
        }
    }, []);

    const [adminSettings, setAdminSettings] = useState(getAdminSettings);

    useEffect(() => {
        fetchUserProfile();
        syncAdminSettingsFromServer().then((loaded) => setAdminSettings(loaded));

        const handleProfileUpdate = () => fetchUserProfile();
        const handleSettingsUpdate = (e?: Event) => {
            if (e && (e as CustomEvent).detail) {
                setAdminSettings((e as CustomEvent).detail);
            } else {
                setAdminSettings(getAdminSettings());
            }
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setIsQuickSearchOpen((prev) => !prev);
            } else if (e.key === 'Escape') {
                setIsQuickSearchOpen(false);
                setIsMobileOpen(false);
            }
        };

        const handleStudentSettingsUpdate = (e?: Event) => {
            if (e && (e as CustomEvent).detail) {
                setCompactDashboard(Boolean((e as CustomEvent).detail.compactDashboard));
            } else {
                setCompactDashboard(getStudentSettings().compactDashboard);
            }
        };

        window.addEventListener('profileUpdated', handleProfileUpdate);
        window.addEventListener('mentorlog_settings_updated', handleSettingsUpdate);
        window.addEventListener('student_settings_updated', handleStudentSettingsUpdate);
        window.addEventListener('storage', handleSettingsUpdate);
        window.addEventListener('storage', handleStudentSettingsUpdate);
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('profileUpdated', handleProfileUpdate);
            window.removeEventListener('mentorlog_settings_updated', handleSettingsUpdate);
            window.removeEventListener('student_settings_updated', handleStudentSettingsUpdate);
            window.removeEventListener('storage', handleSettingsUpdate);
            window.removeEventListener('storage', handleStudentSettingsUpdate);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [fetchUserProfile]);

    const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
        return localStorage.getItem('mentorlog_student_sidenav_collapsed') === 'true';
    });

    const toggleSidebar = () => {
        setIsCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem('mentorlog_student_sidenav_collapsed', String(next));
            return next;
        });
    };

    const confirmLogout = async () => {
        try {
            await api.post('/auth/logout');
        } catch {
            // Proceed with local logout even if network call fails
        }
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('userName');
        localStorage.removeItem('userId');
        localStorage.removeItem('user');
        localStorage.removeItem('id');
        navigate('/');
    };

    const navGroups: NavGroup[] = [
        {
            title: 'OVERVIEW',
            items: [
                { path: '/student-dashboard', label: 'Dashboard', icon: LayoutDashboard },
                { path: '/tasks', label: 'My Tasks', icon: CheckSquare },
                { path: '/weekly-journal', label: 'Weekly Journal', icon: BookOpen },
                { path: '/campus-events', label: 'Events & Schedule', icon: Calendar },
            ],
        },
        {
            title: 'RESOURCES',
            items: [
                { path: '/submissions', label: 'Submissions', icon: FileText },
                { path: '/my-evaluations', label: 'My Evaluations', icon: Award },
                { path: '/student-request', label: 'Request Paper', icon: Inbox },
                { path: '/announcements', label: 'Announcements', icon: Megaphone },
            ],
        },
        {
            title: 'SUPPORT & ACCOUNT',
            items: [
                { path: '/StudentAsk', label: 'Ask a Question', icon: HelpCircle },
                { path: '/submit-feedback', label: 'Student Feedback', icon: MessageSquare },
                { path: '/student-profile', label: 'My Profile', icon: User },
                { path: '/settings', label: 'Settings', icon: Settings },
            ],
        },
    ];

    const allNavItems = navGroups.flatMap((g) =>
        g.items.map((item) => ({
            ...item,
            section: g.title.charAt(0) + g.title.slice(1).toLowerCase(),
        }))
    );

    const filteredQuickLinks: Array<{
        key: string;
        path: string;
        label: string;
        section: string;
        icon: React.ComponentType<{ className?: string }>;
        isAction?: boolean;
        onSelect?: () => void;
    }> = [
        ...allNavItems
            .filter(
                (item) =>
                    item.label.toLowerCase().includes(quickQuery.toLowerCase()) ||
                    item.section.toLowerCase().includes(quickQuery.toLowerCase())
            )
            .map((item) => ({ ...item, key: `nav-${item.path}` })),
        ...[
            {
                key: 'action-theme',
                path: '',
                label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
                section: 'Quick Action',
                icon: isDark ? Sun : Moon,
                isAction: true,
                onSelect: () => toggleTheme(),
            },
            {
                key: 'action-public-news',
                path: '/public-announcements',
                label: 'Open Public Announcements',
                section: 'Quick Action',
                icon: Globe,
                isAction: true,
            },
            {
                key: 'action-shortcuts',
                path: '',
                label: 'Keyboard Shortcuts (?)',
                section: 'Quick Action',
                icon: Keyboard,
                isAction: true,
                onSelect: () => openKeyboardShortcutsModal(),
            },
        ].filter(
            (act) =>
                !quickQuery.trim() ||
                act.label.toLowerCase().includes(quickQuery.toLowerCase()) ||
                'theme dark light mode public announcements keyboard shortcuts help'.includes(quickQuery.toLowerCase())
        ),
    ];

    const picUrl = userPic ? getFullPicUrl(userPic) : null;

    return (
        <div className="flex min-h-screen bg-[#F6F8FB] text-slate-800 font-sans selection:bg-teal-500/20">
            <a href="#main-content" className="skip-link">
                Skip to main content
            </a>
            {/* --- MOBILE SLIDE-OVER DRAWER --- */}
            {isMobileOpen && (
                <div
                    className="fixed inset-0 z-60 lg:hidden flex bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
                    onClick={() => setIsMobileOpen(false)}
                >
                    <aside
                        className="w-[270px] max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 shrink-0">
                            <Link to="/student-dashboard" className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center shrink-0">
                                    <img src={logoPhoto} alt="MentorLog" className="w-5 h-5 object-contain" />
                                </div>
                                <div>
                                    <span className="text-[16px] font-black tracking-tight text-[#0F766E] leading-none block">
                                        MENTORLOG
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                                        Student Portal
                                    </span>
                                </div>
                            </Link>
                            <button
                                type="button"
                                onClick={() => setIsMobileOpen(false)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 no-scrollbar">
                            {navGroups.map((group) => (
                                <div key={group.title} className="space-y-0.5">
                                    <h3 className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-[0.08em] mb-1.5">
                                        {group.title}
                                    </h3>
                                    {group.items.map((link) => {
                                        const isActive = location.pathname === link.path;
                                        const IconComponent = link.icon;
                                        return (
                                            <Link
                                                key={link.path}
                                                to={link.path}
                                                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all ${
                                                    isActive
                                                        ? 'bg-[#0F766E] text-white font-semibold shadow-sm shadow-teal-900/15'
                                                        : 'text-slate-600 font-medium hover:bg-teal-50/60 hover:text-[#134E4A]'
                                                }`}
                                            >
                                                <IconComponent
                                                    className={`w-[17px] h-[17px] shrink-0 ${
                                                        isActive ? 'text-teal-50' : 'text-slate-400'
                                                    }`}
                                                />
                                                <span className="truncate flex-1">{link.label}</span>
                                                {(badgeCounts[link.path] || 0) > 0 && (
                                                    <span
                                                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                                                            isActive
                                                                ? 'bg-white/20 text-white'
                                                                : 'bg-teal-50 text-[#0F766E] border border-teal-200'
                                                        }`}
                                                    >
                                                        {badgeCounts[link.path]}
                                                    </span>
                                                )}
                                            </Link>
                                        );
                                    })}
                                </div>
                            ))}
                        </nav>

                        <div className="p-3 border-t border-slate-100 space-y-2 shrink-0 bg-white">
                            <Link
                                to="/student-profile"
                                className="p-2.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 flex items-center gap-2.5"
                            >
                                {picUrl ? (
                                    <img src={picUrl} alt={userName} className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0" />
                                ) : (
                                    <div className="w-9 h-9 rounded-full bg-[#0F766E] text-white font-bold text-xs flex items-center justify-center shrink-0">
                                        {userName.charAt(0).toUpperCase()}
                                    </div>
                                )}
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold text-slate-900 truncate leading-tight">{userName}</p>
                                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                        {userEmail || userCourse || 'OJT Student Intern'}
                                    </p>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            </Link>
                            <button
                                onClick={() => {
                                    setIsMobileOpen(false);
                                    setIsLogoutModalOpen(true);
                                }}
                                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100/90 hover:bg-rose-50 hover:text-rose-600 transition-all cursor-pointer"
                            >
                                <span>Log out</span>
                                <LogOut className="w-3.5 h-3.5 shrink-0" />
                            </button>
                        </div>
                    </aside>
                </div>
            )}

            {/* --- CRISP WHITE DORA-STYLE DESKTOP SIDEBAR --- */}
            <aside
                className={`hidden lg:flex bg-white text-slate-600 flex-col sticky top-0 h-screen z-50 shrink-0 border-r border-slate-200/80 transition-all duration-300 ${
                    isCollapsed ? 'w-[76px]' : 'w-[252px]'
                }`}
            >
                {/* Brand Header */}
                <div
                    className={`h-16 flex items-center border-b border-slate-100 shrink-0 ${
                        isCollapsed ? 'px-3 justify-center gap-1' : 'px-5 justify-between'
                    }`}
                >
                    {!isCollapsed ? (
                        <Link to="/student-dashboard" className="flex items-center gap-2.5 overflow-hidden">
                            <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center shrink-0">
                                <img src={logoPhoto} alt="MentorLog" className="w-5 h-5 object-contain" />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[16px] font-black tracking-tight text-[#0F766E] leading-none block truncate">
                                    MENTORLOG
                                </span>
                                <span className="text-[10px] text-slate-400 font-medium block mt-0.5 truncate">
                                    Student Portal
                                </span>
                            </div>
                        </Link>
                    ) : (
                        <Link
                            to="/student-dashboard"
                            className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center shrink-0"
                            title="MentorLog Student Portal"
                        >
                            <img src={logoPhoto} alt="MentorLog" className="w-5 h-5 object-contain" />
                        </Link>
                    )}

                    <button
                        onClick={toggleSidebar}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                        title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
                    >
                        {isCollapsed ? (
                            <PanelLeftOpen className="w-4 h-4" />
                        ) : (
                            <PanelLeftClose className="w-4 h-4" />
                        )}
                    </button>
                </div>

                {/* Navigation Menu */}
                <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 no-scrollbar">
                    {navGroups.map((group) => (
                        <div key={group.title} className="space-y-0.5">
                            {!isCollapsed ? (
                                <h3 className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-[0.08em] mb-1.5">
                                    {group.title}
                                </h3>
                            ) : (
                                <div className="h-px bg-slate-100 my-2 mx-2" />
                            )}
                            {group.items.map((link) => {
                                const isActive = location.pathname === link.path;
                                const IconComponent = link.icon;
                                return (
                                    <Link
                                        key={link.path}
                                        to={link.path}
                                        title={isCollapsed ? link.label : undefined}
                                        className={`flex items-center gap-3 ${
                                            isCollapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
                                        } rounded-xl text-[13px] transition-all group ${
                                            isActive
                                                ? 'bg-[#0F766E] text-white font-semibold shadow-sm shadow-teal-900/15'
                                                : 'text-slate-600 font-medium hover:bg-teal-50/60 hover:text-[#134E4A]'
                                        }`}
                                    >
                                        <IconComponent
                                            className={`w-[17px] h-[17px] transition-colors shrink-0 ${
                                                isActive
                                                    ? 'text-teal-50'
                                                    : 'text-slate-400 group-hover:text-[#0F766E]'
                                            }`}
                                        />
                                        {!isCollapsed && <span className="truncate flex-1">{link.label}</span>}
                                        {!isCollapsed && (badgeCounts[link.path] || 0) > 0 && (
                                            <span
                                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                                                    isActive
                                                        ? 'bg-white/20 text-white'
                                                        : 'bg-teal-50 text-[#0F766E] border border-teal-200'
                                                }`}
                                            >
                                                {badgeCounts[link.path]}
                                            </span>
                                        )}
                                    </Link>
                                );
                            })}
                        </div>
                    ))}
                </nav>

                {/* Bottom User Profile Card + Log Out Button */}
                <div className="p-3 border-t border-slate-100 space-y-2 shrink-0 bg-white">
                    {!isCollapsed ? (
                        <Link
                            to="/student-profile"
                            className="p-2.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 hover:border-slate-300/80 flex items-center gap-2.5 transition-all group"
                        >
                            {picUrl ? (
                                <img
                                    src={picUrl}
                                    alt={userName}
                                    className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                            ) : (
                                <div className="w-9 h-9 rounded-full bg-[#0F766E] text-white font-bold text-xs flex items-center justify-center shrink-0">
                                    {userName.charAt(0).toUpperCase()}
                                </div>
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-slate-900 truncate leading-tight">
                                    {userName}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                    {userEmail || userCourse || 'OJT Student Intern'}
                                </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 shrink-0" />
                        </Link>
                    ) : (
                        <div className="flex justify-center">
                            <Link to="/student-profile" title={`${userName} (${userCourse || 'Student Intern'})`}>
                                {picUrl ? (
                                    <img
                                        src={picUrl}
                                        alt={userName}
                                        className="w-9 h-9 rounded-full object-cover border border-slate-200"
                                    />
                                ) : (
                                    <div className="w-9 h-9 rounded-full bg-[#0F766E] text-white font-bold text-xs flex items-center justify-center">
                                        {userName.charAt(0).toUpperCase()}
                                    </div>
                                )}
                            </Link>
                        </div>
                    )}

                    <button
                        onClick={() => setIsLogoutModalOpen(true)}
                        title={isCollapsed ? 'Log out' : undefined}
                        className={`w-full flex items-center justify-center gap-2 ${
                            isCollapsed ? 'p-2.5' : 'px-3 py-2.5'
                        } rounded-xl text-xs font-semibold text-slate-700 bg-slate-100/90 hover:bg-rose-50 hover:text-rose-600 transition-all cursor-pointer`}
                    >
                        {!isCollapsed && <span>Log out</span>}
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                    </button>
                </div>
            </aside>

            {/* --- MAIN CONTENT WRAPPER --- */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* TOP NAVIGATION BAR */}
                <header className="sticky top-0 z-40 h-15 sm:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3.5 sm:px-6 lg:px-10 xl:px-14 flex items-center justify-between gap-2.5 sm:gap-4">
                    <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen(true)}
                            className="lg:hidden w-9 h-9 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                            aria-label="Open menu"
                        >
                            <Menu className="w-4.5 h-4.5" />
                        </button>

                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10.5px] font-extrabold uppercase tracking-wider shrink-0">
                            <GraduationCap className="w-3.5 h-3.5" />
                            <span>Intern Desk</span>
                        </span>

                        <LiveShiftStatusPill />

                        <button
                            type="button"
                            onClick={() => setIsQuickSearchOpen(true)}
                            aria-label="Quick jump to any page or action (Ctrl+K)"
                            title="Quick Jump (Ctrl + K)"
                            className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#F6F8FB] hover:bg-teal-50/70 border border-slate-200/90 hover:border-teal-300 text-slate-500 hover:text-[#0F766E] text-xs transition-all cursor-pointer shrink-0"
                        >
                            <Search className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                            <span className="hidden md:inline font-medium text-[11.5px]">Quick jump...</span>
                            <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[9.5px] font-bold text-slate-500 font-mono">
                                Ctrl K
                            </kbd>
                        </button>
                    </div>

                    {/* Right Toolbar */}
                    <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                        <ThemeToggle variant="switch" />

                        <Link
                            to="/StudentAsk"
                            title="Ask a Question"
                            className="w-9 h-9 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors"
                        >
                            <HelpCircle className="w-4 h-4" />
                        </Link>

                        <div className="w-9 h-9 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 flex items-center justify-center">
                            <NotificationDropdown />
                        </div>

                        <Link
                            to="/weekly-journal"
                            className="hidden sm:inline-flex items-center gap-2 bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all"
                        >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Weekly Journal</span>
                        </Link>
                    </div>
                </header>

                {/* Maintenance Mode Public Announcement Banner for Students */}
                {adminSettings.maintenanceMode && (
                    <div className="bg-amber-500 text-white px-4 sm:px-8 py-3.5 border-b border-amber-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-amber-600 rounded-xl shrink-0">
                                <AlertTriangle className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <p className="text-[11px] font-black uppercase tracking-wider text-amber-100 flex items-center gap-2">
                                    <span>Maintenance Mode Active</span>
                                    <span className="bg-amber-700/80 px-2 py-0.5 rounded text-[9px] font-bold">
                                        Public Announcement
                                    </span>
                                </p>
                                <p className="text-xs font-semibold text-white mt-0.5">
                                    {adminSettings.maintenanceNotice ||
                                        'System is currently undergoing scheduled maintenance. Please check back later.'}
                                </p>
                            </div>
                        </div>
                        <span className="px-3 py-1 text-[10px] font-extrabold bg-amber-700 text-white rounded-full border border-amber-400/40 shrink-0 self-start sm:self-auto">
                            Clock-ins Restricted
                        </span>
                    </div>
                )}

                {/* PAGE CONTENT ON UNIFIED #F6F8FB CANVAS */}
                <main
                    id="main-content"
                    tabIndex={-1}
                    className={`flex-1 bg-[#F6F8FB] pt-4 sm:pt-6 lg:pt-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8 px-3.5 sm:px-6 lg:px-10 xl:px-14 min-w-0 focus:outline-none ${compactDashboard ? 'ml-compact-portal' : ''}`}
                >
                    <div key={location.pathname} className="ml-page-enter w-full max-w-[1220px] mx-auto">
                        {children}
                    </div>
                </main>

                {/* Mobile Bottom Tab Bar (Native-App Feel on Phones & Small Tablets) */}
                <nav
                    aria-label="Student mobile quick navigation"
                    className="mobile-bottom-nav lg:hidden print:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-6px_24px_-10px_rgba(15,23,42,0.12)]"
                >
                    <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
                        {[
                            { path: '/student-dashboard', label: 'Home', icon: LayoutDashboard },
                            { path: '/tasks', label: 'Tasks', icon: CheckSquare },
                            { path: '/weekly-journal', label: 'Journal', icon: BookOpen },
                            { path: '/submissions', label: 'Vault', icon: FileText },
                        ].map((tab) => {
                            const active = location.pathname === tab.path;
                            const IconComp = tab.icon;
                            const count = badgeCounts[tab.path] || 0;
                            return (
                                <Link
                                    key={tab.path}
                                    to={tab.path}
                                    className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${
                                        active
                                            ? 'text-[#0F766E] bg-teal-50/90'
                                            : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    <div className="relative">
                                        <IconComp className="w-4.5 h-4.5" />
                                        {count > 0 && (
                                            <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#0F766E] text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                                                {count > 99 ? '99+' : count}
                                            </span>
                                        )}
                                    </div>
                                    <span className="truncate">{tab.label}</span>
                                </Link>
                            );
                        })}
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen(true)}
                            className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold text-slate-500 hover:text-[#0F766E] transition-colors cursor-pointer"
                        >
                            <Menu className="w-4.5 h-4.5" />
                            <span>More</span>
                        </button>
                    </div>
                </nav>
            </div>

            {/* --- QUICK JUMP COMMAND MODAL --- */}
            {isQuickSearchOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Student quick jump command palette"
                    className="fixed inset-0 z-100 flex items-start justify-center pt-16 sm:pt-20 p-4 bg-slate-900/45 backdrop-blur-xs"
                    onClick={() => setIsQuickSearchOpen(false)}
                >
                    <div
                        className="ml-modal-enter bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100">
                            <Search className="w-4 h-4 text-[#0F766E] shrink-0" />
                            <input
                                type="text"
                                autoFocus
                                value={quickQuery}
                                onChange={(e) => setQuickQuery(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'ArrowDown') {
                                        e.preventDefault();
                                        setActiveCmdIdx((i) => Math.min(i + 1, Math.max(0, filteredQuickLinks.length - 1)));
                                    } else if (e.key === 'ArrowUp') {
                                        e.preventDefault();
                                        setActiveCmdIdx((i) => Math.max(i - 1, 0));
                                    } else if (e.key === 'Enter' && filteredQuickLinks[activeCmdIdx]) {
                                        e.preventDefault();
                                        const target = filteredQuickLinks[activeCmdIdx];
                                        if (target.onSelect) {
                                            target.onSelect();
                                        } else {
                                            navigate(target.path);
                                        }
                                        setIsQuickSearchOpen(false);
                                        setQuickQuery('');
                                    }
                                }}
                                placeholder="Jump to any page or quick action (e.g. Dark Mode)..."
                                className="flex-1 text-sm text-slate-800 placeholder-slate-400 focus:outline-none bg-transparent"
                            />
                            <button
                                type="button"
                                aria-label="Close command palette"
                                onClick={() => setIsQuickSearchOpen(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="max-h-72 overflow-y-auto p-2 space-y-0.5">
                            {filteredQuickLinks.length > 0 ? (
                                filteredQuickLinks.map((item, idx) => {
                                    const Icon = item.icon;
                                    const active = idx === activeCmdIdx;
                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            onMouseEnter={() => setActiveCmdIdx(idx)}
                                            onClick={() => {
                                                if (item.onSelect) {
                                                    item.onSelect();
                                                } else {
                                                    navigate(item.path);
                                                }
                                                setIsQuickSearchOpen(false);
                                                setQuickQuery('');
                                            }}
                                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                                                active
                                                    ? 'bg-teal-50 text-[#0F766E]'
                                                    : 'text-slate-700 hover:bg-teal-50/70'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2.5 text-xs font-semibold">
                                                <Icon className="w-4 h-4 opacity-70" />
                                                <span>{item.label}</span>
                                                {item.isAction && (
                                                    <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold uppercase">
                                                        Action
                                                    </span>
                                                )}
                                            </span>
                                            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                                                {item.section}
                                            </span>
                                        </button>
                                    );
                                })
                            ) : (
                                <p className="py-8 text-center text-xs text-slate-400">
                                    No matching pages or actions found.
                                </p>
                            )}
                        </div>
                        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 text-[10px] text-slate-400">
                            ↑↓ Navigate • Enter to open • Esc to close
                        </div>
                    </div>
                </div>
            )}

            {/* --- LOGOUT MODAL --- */}
            {isLogoutModalOpen && (
                <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white w-full max-w-sm rounded-2xl border border-slate-200 shadow-2xl p-6 text-center">
                        <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-rose-100">
                            <img src={logoPhoto} className="w-7 h-7 object-contain" alt="MentorLog" />
                        </div>

                        <h3 className="text-lg font-bold text-slate-900 mb-1">Sign Out?</h3>
                        <p className="text-slate-500 text-xs mb-6">
                            Make sure your OJT tasks are saved before signing out of{' '}
                            <span className="font-semibold text-slate-700">MentorLog</span>.
                        </p>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setIsLogoutModalOpen(false)}
                                className="w-1/2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-xs transition-all cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmLogout}
                                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-semibold text-xs transition-all shadow-sm shadow-rose-600/20 cursor-pointer"
                            >
                                Sign Out
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentLayout;
