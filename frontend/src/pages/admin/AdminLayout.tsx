import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import logoPhoto from '../../assets/mentorlogOption.png';
import api from '../../services/api';
import { NotificationDropdown } from '../../components/NotificationDropdown';
import { getAssetUrl } from '../../utils/assetUrl';
import { ThemeToggle, useTheme } from '../../components/ui/ThemeToggle';
import { openKeyboardShortcutsModal } from '../../components/ui/KeyboardShortcutsModal';
import { useInactivityLogout } from '../../utils/useInactivityLogout';
import {
    LayoutDashboard, CheckSquare, Users, FileText, CalendarCheck,
    Megaphone, Inbox, HelpCircle, MessageSquare, Key,
    Calendar, Shield, ShieldAlert, Code2, Settings, LogOut, Search,
    PanelLeftClose, PanelLeftOpen, Award, BarChart3, ChevronRight,
    Mail, Download, X, Menu, User, Sun, Moon, Globe, Keyboard
} from 'lucide-react';

interface AdminLayoutProps {
    children: React.ReactNode;
}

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

const AdminLayout = ({ children }: AdminLayoutProps) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { isDark, toggleTheme } = useTheme();
    useInactivityLogout();
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [userName, setUserName] = useState<string>(localStorage.getItem('userName') || 'Administrator');
    const [userEmail, setUserEmail] = useState<string>('admin@mentorlog.edu');
    const [userPic, setUserPic] = useState<string | undefined>(undefined);

    // Quick Search Modal (Cmd+K / Ctrl+K), Mobile Drawer, Dark Mode & Live Sidebar Badges
    const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
    const [quickQuery, setQuickQuery] = useState('');
    const [activeCmdIdx, setActiveCmdIdx] = useState(0);
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const [badgeCounts, setBadgeCounts] = useState<Record<string, number>>({});
    const [quickStudents, setQuickStudents] = useState<Array<{ id: number; full_name: string; student_id?: string; course?: string }>>([]);

    const fetchLiveIndicators = useCallback(async () => {
        try {
            const [attRes, subRes, reqRes, qRes, pwdRes, stuRes] = await Promise.allSettled([
                api.get('/attendance/all'),
                api.get('/documents/all'),
                api.get('/requests/all'),
                api.get('/questions/all'),
                api.get('/auth/forgot-password-requests'),
                api.get('/admin/students'),
            ]);

            const counts: Record<string, number> = {};
            if (attRes.status === 'fulfilled') {
                const list = attRes.value.data?.data || [];
                counts['/manage-attendance'] = list.filter((a: any) => a.approval_status === 'Pending').length;
            }
            if (subRes.status === 'fulfilled') {
                const list = Array.isArray(subRes.value.data) ? subRes.value.data : subRes.value.data?.data || [];
                counts['/admin/manage-submissions'] = list.filter((s: any) => (s.status || '').toLowerCase() === 'pending').length;
            }
            if (reqRes.status === 'fulfilled') {
                const list = Array.isArray(reqRes.value.data) ? reqRes.value.data : reqRes.value.data?.data || [];
                counts['/manage-requests'] = list.filter((r: any) => r.status === 'Pending').length;
            }
            if (qRes.status === 'fulfilled') {
                const list = Array.isArray(qRes.value.data) ? qRes.value.data : qRes.value.data?.data || [];
                counts['/admin/ask-question'] = list.filter((q: any) => q.status === 'pending').length;
            }
            if (pwdRes.status === 'fulfilled') {
                const list = Array.isArray(pwdRes.value.data) ? pwdRes.value.data : pwdRes.value.data?.data || [];
                counts['/manage-forgot-password'] = list.filter((p: any) => p.status === 'pending').length;
            }
            if (stuRes.status === 'fulfilled') {
                const list = Array.isArray(stuRes.value.data) ? stuRes.value.data : stuRes.value.data?.data || [];
                setQuickStudents(list);
            }
            setBadgeCounts(counts);
        } catch {
            // Non-blocking indicator fetch
        }
    }, []);

    useEffect(() => {
        setIsMobileOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        fetchLiveIndicators();
    }, [fetchLiveIndicators, location.pathname]);

    const fetchAdminProfile = useCallback(async () => {
        try {
            const res = await api.get('/auth/profile');
            const userData = res.data?.user || res.data;
            if (userData) {
                if (userData.full_name) {
                    setUserName(userData.full_name);
                    localStorage.setItem('userName', userData.full_name);
                }
                if (userData.email) {
                    setUserEmail(userData.email);
                }
                if (userData.profile_pic) {
                    setUserPic(userData.profile_pic);
                }
            }
        } catch (err) {
            console.error('Admin Profile Fetch Error:', err);
        }
    }, []);

    useEffect(() => {
        fetchAdminProfile();

        const handleProfileUpdate = () => {
            fetchAdminProfile();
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

        window.addEventListener('profileUpdated', handleProfileUpdate);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('profileUpdated', handleProfileUpdate);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [fetchAdminProfile]);

    const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
        return localStorage.getItem('mentorlog_admin_sidenav_collapsed') === 'true';
    });

    const toggleSidebar = () => {
        setIsCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem('mentorlog_admin_sidenav_collapsed', String(next));
            return next;
        });
    };

    const confirmLogout = async () => {
        try {
            await api.post('/auth/logout');
        } catch {
            // Proceed even if network call fails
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
                { path: '/admin-dashboard', label: 'Dashboard', icon: LayoutDashboard },
                { path: '/weekly-reports', label: 'Reports & Journals', icon: BarChart3 },
                { path: '/admin-calendar', label: 'Calendar', icon: Calendar },
            ],
        },
        {
            title: 'PEOPLE & OJT',
            items: [
                { path: '/manage-students', label: 'Interns', icon: Users },
                { path: '/manage-attendance', label: 'Attendance', icon: CalendarCheck },
                { path: '/manage-tasks', label: 'OJT Tasks', icon: CheckSquare },
                { path: '/manage-evaluations', label: 'Evaluations', icon: Award },
            ],
        },
        {
            title: 'RESOURCES',
            items: [
                { path: '/admin/manage-submissions', label: 'Submissions', icon: FileText },
                { path: '/manage-requests', label: 'Service Requests', icon: Inbox },
                { path: '/manage-announcements', label: 'Announcements', icon: Megaphone },
                { path: '/admin/ask-question', label: 'Question Inbox', icon: HelpCircle },
                { path: '/manage-feedback', label: 'Student Feedback', icon: MessageSquare },
            ],
        },
        {
            title: 'SYSTEM',
            items: [
                { path: '/admin/manage-codes', label: 'Reference Codes', icon: Code2 },
                { path: '/manage-forgot-password', label: 'Password Resets', icon: Key },
                { path: '/manage-audit-logs', label: 'Audit Logs', icon: ShieldAlert },
                { path: '/admin-settings', label: 'Settings', icon: Settings },
            ],
        },
    ];

    const allNavItems: Array<NavItem & { section: string }> = [
        ...navGroups.flatMap((g) =>
            g.items.map((item) => ({
                ...item,
                section: g.title.charAt(0) + g.title.slice(1).toLowerCase(),
            }))
        ),
        { path: '/admin-profile', label: 'My Profile', icon: Settings, section: 'Account' },
    ];

    const filteredQuickLinks = allNavItems.filter(
        (item) =>
            item.label.toLowerCase().includes(quickQuery.toLowerCase()) ||
            item.section.toLowerCase().includes(quickQuery.toLowerCase())
    );

    const matchedQuickStudents = quickQuery.trim()
        ? quickStudents
            .filter(
                (s) =>
                    s.full_name?.toLowerCase().includes(quickQuery.toLowerCase()) ||
                    s.student_id?.toLowerCase().includes(quickQuery.toLowerCase()) ||
                    s.course?.toLowerCase().includes(quickQuery.toLowerCase())
            )
            .slice(0, 5)
        : [];

    const quickActions = [
        {
            key: 'action-theme',
            label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
            sub: 'Quick Action',
            path: '',
            isAction: true,
            actionIcon: isDark ? Sun : Moon,
            onSelect: () => toggleTheme(),
        },
        {
            key: 'action-public-news',
            label: 'View Public Announcements Board',
            sub: 'Quick Action',
            path: '/public-announcements',
            isAction: true,
            actionIcon: Globe,
        },
        {
            key: 'action-shortcuts',
            label: 'Keyboard Shortcuts (?)',
            sub: 'Quick Action',
            path: '',
            isAction: true,
            actionIcon: Keyboard,
            onSelect: () => openKeyboardShortcutsModal(),
        },
    ].filter(
        (act) =>
            !quickQuery.trim() ||
            act.label.toLowerCase().includes(quickQuery.toLowerCase()) ||
            'theme dark light mode public announcements keyboard shortcuts help'.includes(quickQuery.toLowerCase())
    );

    const flatCommandItems: Array<{
        key: string;
        label: string;
        sub: string;
        path: string;
        state?: any;
        isStudent?: boolean;
        isAction?: boolean;
        actionIcon?: React.ComponentType<{ className?: string }>;
        onSelect?: () => void;
    }> = [
        ...matchedQuickStudents.map((s) => ({
            key: `stu-${s.id}`,
            label: s.full_name,
            sub: `${s.student_id || `#${s.id}`} • Assign Task`,
            path: '/manage-tasks',
            state: { studentId: s.id, studentName: s.full_name, openModal: true },
            isStudent: true,
        })),
        ...filteredQuickLinks.map((item) => ({
            key: `nav-${item.path}`,
            label: item.label,
            sub: item.section,
            path: item.path,
        })),
        ...quickActions,
    ];

    useEffect(() => {
        setActiveCmdIdx(0);
    }, [quickQuery, isQuickSearchOpen]);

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
                            <Link to="/admin-dashboard" className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center shrink-0">
                                    <img src={logoPhoto} alt="MentorLog" className="w-5 h-5 object-contain" />
                                </div>
                                <div>
                                    <span className="text-[16px] font-black tracking-tight text-[#0F766E] leading-none block">
                                        MENTORLOG
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                                        Admin Workspace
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
                                                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all ${isActive
                                                        ? 'bg-[#0F766E] text-white font-semibold shadow-sm shadow-teal-900/15'
                                                        : 'text-slate-600 font-medium hover:bg-teal-50/60 hover:text-[#134E4A]'
                                                    }`}
                                            >
                                                <IconComponent
                                                    className={`w-[17px] h-[17px] shrink-0 ${isActive ? 'text-teal-50' : 'text-slate-400'
                                                        }`}
                                                />
                                                <span className="truncate flex-1">{link.label}</span>
                                                {(badgeCounts[link.path] || 0) > 0 && (
                                                    <span
                                                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${isActive
                                                                ? 'bg-white/20 text-white'
                                                                : 'bg-amber-100 text-amber-800 border border-amber-200'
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
                                to="/admin-profile"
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
                                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{userEmail}</p>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            </Link>
                            <button
                                onClick={() => {
                                    setIsMobileOpen(false);
                                    setShowLogoutModal(true);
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
                className={`hidden lg:flex bg-white text-slate-600 flex-col sticky top-0 h-screen z-50 shrink-0 border-r border-slate-200/80 transition-all duration-300 ${isCollapsed ? 'w-[76px]' : 'w-[252px]'
                    }`}
            >
                {/* Brand Header */}
                <div
                    className={`h-16 flex items-center border-b border-slate-100 shrink-0 ${isCollapsed ? 'px-3 justify-center gap-1' : 'px-5 justify-between'
                        }`}
                >
                    {!isCollapsed ? (
                        <Link to="/admin-dashboard" className="flex items-center gap-2.5 overflow-hidden group">
                            <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                                <img src={logoPhoto} alt="MentorLog" className="w-5 h-5 object-contain" />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[16px] font-black tracking-tight text-[#0F766E] leading-none block truncate">
                                    MENTORLOG
                                </span>
                                <span className="text-[10px] text-slate-400 font-medium block mt-0.5 truncate">
                                    Admin Workspace
                                </span>
                            </div>
                        </Link>
                    ) : (
                        <Link
                            to="/admin-dashboard"
                            className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center shrink-0"
                            title="MentorLog Admin"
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
                                        className={`flex items-center gap-3 ${isCollapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
                                            } rounded-xl text-[13px] transition-all group ${isActive
                                                ? 'bg-[#0F766E] text-white font-semibold shadow-sm shadow-teal-900/15'
                                                : 'text-slate-600 font-medium hover:bg-teal-50/60 hover:text-[#134E4A]'
                                            }`}
                                    >
                                        <IconComponent
                                            className={`w-[17px] h-[17px] transition-colors shrink-0 ${isActive
                                                    ? 'text-teal-50'
                                                    : 'text-slate-400 group-hover:text-[#0F766E]'
                                                }`}
                                        />
                                        {!isCollapsed && <span className="truncate flex-1">{link.label}</span>}
                                        {!isCollapsed && (badgeCounts[link.path] || 0) > 0 && (
                                            <span
                                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${isActive
                                                        ? 'bg-white/20 text-white'
                                                        : 'bg-amber-100 text-amber-800 border border-amber-200'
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

                {/* Bottom User Profile Card + Log Out Button (DORA Style) */}
                <div className="p-3 border-t border-slate-100 space-y-2 shrink-0 bg-white">
                    {!isCollapsed ? (
                        <Link
                            to="/admin-profile"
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
                                <p className="text-[11px] text-slate-400 truncate mt-0.5">{userEmail}</p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 shrink-0" />
                        </Link>
                    ) : (
                        <div className="flex justify-center">
                            <Link to="/admin-profile" title={`${userName} (Administrator)`}>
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
                        onClick={() => setShowLogoutModal(true)}
                        title={isCollapsed ? 'Log out' : undefined}
                        className={`w-full flex items-center justify-center gap-2 ${isCollapsed ? 'p-2.5' : 'px-3 py-2.5'
                            } rounded-xl text-xs font-semibold text-slate-700 bg-slate-100/90 hover:bg-rose-50 hover:text-rose-600 transition-all cursor-pointer`}
                    >
                        {!isCollapsed && <span>Log out</span>}
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                    </button>
                </div>
            </aside>

            {/* --- MAIN CONTENT WRAPPER --- */}
            <div className="flex-1 flex flex-col min-w-0 overflow-x-clip">
                {/* TOP NAVIGATION BAR (Executive Admin Desk Style) */}
                <header className="sticky top-0 z-40 h-15 sm:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3.5 sm:px-6 lg:px-10 xl:px-14 flex items-center justify-between gap-2.5 sm:gap-4">
                    {/* Left: Mobile Menu + Admin Desk Pill */}
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen(true)}
                            className="lg:hidden w-9 h-9 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                            aria-label="Open menu"
                        >
                            <Menu className="w-4.5 h-4.5" />
                        </button>

                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10.5px] font-extrabold uppercase tracking-wider shrink-0">
                            <Shield className="w-3 h-3" />
                            <span>Admin Desk</span>
                        </span>

                        <button
                            type="button"
                            onClick={() => setIsQuickSearchOpen(true)}
                            aria-label="Quick search interns, pages, or actions (Ctrl+K)"
                            title="Quick Jump (Ctrl + K)"
                            className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#F6F8FB] hover:bg-teal-50/70 border border-slate-200/90 hover:border-teal-300 text-slate-500 hover:text-[#0F766E] text-xs transition-all cursor-pointer"
                        >
                            <Search className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                            <span className="hidden md:inline font-medium text-[11.5px]">Quick jump...</span>
                            <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[9.5px] font-bold text-slate-500 font-mono">
                                Ctrl K
                            </kbd>
                        </button>
                    </div>

                    {/* Right Toolbar: Live Date + Live Sync + Utilities */}
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200/90 text-[11.5px] font-semibold text-slate-700 tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                                {new Date().toLocaleDateString('en-US', {
                                    weekday: 'short',
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                })}
                            </span>
                        </span>

                        <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[11.5px] font-bold">
                            <span className="w-2 h-2 rounded-full bg-teal-500 ml-live-beacon" />
                            <span>Live Sync</span>
                        </span>

                        <ThemeToggle variant="switch" />

                        <Link
                            to="/admin/ask-question"
                            title="Question Inbox"
                            className="w-9 h-9 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors"
                        >
                            <Mail className="w-4 h-4" />
                        </Link>

                        <div className="w-9 h-9 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 flex items-center justify-center">
                            <NotificationDropdown />
                        </div>

                        <Link
                            to="/weekly-reports"
                            className="hidden sm:inline-flex items-center gap-1.5 bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all"
                        >
                            <Download className="w-3.5 h-3.5" />
                            <span>Reports</span>
                        </Link>
                    </div>
                </header>

                {/* PAGE CONTENT ON UNIFIED #F6F8FB CANVAS */}
                <main
                    id="main-content"
                    tabIndex={-1}
                    className="flex-1 bg-[#F6F8FB] pt-4 sm:pt-6 lg:pt-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8 px-3.5 sm:px-6 lg:px-10 xl:px-14 min-w-0 focus:outline-none"
                >
                    <div key={location.pathname} className="w-full max-w-[1220px] mx-auto animate-in fade-in duration-200">
                        {children}
                    </div>
                </main>

                {/* Mobile Bottom Tab Bar (Native-App Feel on Phones & Small Tablets) */}
                <nav
                    aria-label="Admin mobile quick navigation"
                    className="mobile-bottom-nav lg:hidden print:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-6px_24px_-10px_rgba(15,23,42,0.12)]"
                >
                    <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
                        {[
                            { path: '/admin-dashboard', label: 'Overview', icon: LayoutDashboard },
                            { path: '/manage-attendance', label: 'Logs', icon: CalendarCheck },
                            { path: '/manage-students', label: 'Interns', icon: Users },
                            { path: '/admin/manage-submissions', label: 'Vault', icon: FileText },
                        ].map((tab) => {
                            const active = location.pathname === tab.path;
                            const IconComp = tab.icon;
                            const count = badgeCounts[tab.path] || 0;
                            return (
                                <Link
                                    key={tab.path}
                                    to={tab.path}
                                    className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${active
                                            ? 'text-[#0F766E] bg-teal-50/90'
                                            : 'text-slate-500 hover:text-slate-800'
                                        }`}
                                >
                                    <div className="relative">
                                        <IconComp className="w-4.5 h-4.5" />
                                        {count > 0 && (
                                            <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums">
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

            {/* --- UPGRADED QUICK JUMP COMMAND PALETTE (Cmd+K) --- */}
            {isQuickSearchOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Admin quick jump command palette"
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
                                        setActiveCmdIdx((i) => Math.min(i + 1, Math.max(0, flatCommandItems.length - 1)));
                                    } else if (e.key === 'ArrowUp') {
                                        e.preventDefault();
                                        setActiveCmdIdx((i) => Math.max(i - 1, 0));
                                    } else if (e.key === 'Enter' && flatCommandItems[activeCmdIdx]) {
                                        e.preventDefault();
                                        const target = flatCommandItems[activeCmdIdx];
                                        if (target.onSelect) {
                                            target.onSelect();
                                        } else {
                                            navigate(target.path, target.state ? { state: target.state } : undefined);
                                        }
                                        setIsQuickSearchOpen(false);
                                        setQuickQuery('');
                                    }
                                }}
                                placeholder="Search interns, pages, or actions (e.g. Dark Mode)..."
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
                        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
                            {flatCommandItems.length > 0 ? (
                                flatCommandItems.map((item, idx) => {
                                    const active = idx === activeCmdIdx;
                                    const matchedNav = allNavItems.find((n) => n.path === item.path);
                                    const Icon = item.actionIcon || (item.isStudent ? User : (matchedNav?.icon || LayoutDashboard));
                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            onMouseEnter={() => setActiveCmdIdx(idx)}
                                            onClick={() => {
                                                if (item.onSelect) {
                                                    item.onSelect();
                                                } else {
                                                    navigate(item.path, item.state ? { state: item.state } : undefined);
                                                }
                                                setIsQuickSearchOpen(false);
                                                setQuickQuery('');
                                            }}
                                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${active
                                                    ? 'bg-teal-50 text-[#0F766E]'
                                                    : 'text-slate-700 hover:bg-teal-50/70'
                                                }`}
                                        >
                                            <span className="flex items-center gap-2.5 text-xs font-semibold truncate">
                                                <Icon className="w-4 h-4 opacity-80 shrink-0" />
                                                <span className="truncate">{item.label}</span>
                                                {item.isStudent && (
                                                    <span className="px-1.5 py-0.5 rounded-full bg-teal-100 text-[#0F766E] text-[9px] font-bold uppercase">
                                                        Intern
                                                    </span>
                                                )}
                                                {item.isAction && (
                                                    <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold uppercase">
                                                        Action
                                                    </span>
                                                )}
                                            </span>
                                            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider shrink-0 ml-2">
                                                {item.sub}
                                            </span>
                                        </button>
                                    );
                                })
                            ) : (
                                <p className="py-8 text-center text-xs text-slate-400">
                                    No matching interns, pages, or actions found.
                                </p>
                            )}
                        </div>
                        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                            <span>↑↓ Navigate • Enter to open • Esc to close</span>
                            <span>{quickStudents.length} interns indexed</span>
                        </div>
                    </div>
                </div>
            )}

            {/* --- LOGOUT MODAL --- */}
            {showLogoutModal && (
                <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white w-full max-w-sm rounded-2xl border border-slate-200 shadow-2xl p-6 text-center">
                        <div className="w-12 h-12 bg-teal-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-teal-200/80">
                            <img src={logoPhoto} className="w-7 h-7 object-contain" alt="MentorLog" />
                        </div>

                        <h3 className="text-lg font-bold text-slate-900 mb-1">End Session?</h3>
                        <p className="text-slate-500 text-xs mb-6">
                            Are you sure you want to log out of{' '}
                            <span className="font-semibold text-slate-700">MentorLog Admin</span>?
                        </p>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowLogoutModal(false)}
                                className="w-1/2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-xs transition-all cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmLogout}
                                className="w-1/2 py-2.5 bg-[#0F766E] hover:bg-[#134E4A] text-white rounded-xl font-semibold text-xs transition-all shadow-sm shadow-teal-900/20 cursor-pointer"
                            >
                                Yes, Log out
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminLayout;
