import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import logoPhoto from '../../assets/mentorlogOption.png';
import api from '../../services/api';
import { NotificationDropdown } from '../../components/NotificationDropdown';
import { getAssetUrl } from '../../utils/assetUrl';
import {
    LayoutDashboard, CheckSquare, Users, FileText, CalendarCheck,
    Megaphone, Inbox, HelpCircle, MessageSquare, Key,
    Calendar, Shield, ShieldAlert, Code2, Settings, LogOut, Search,
    PanelLeftClose, PanelLeftOpen, Award, BarChart3, ChevronRight,
    Mail, Download, X, Menu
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
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [userName, setUserName] = useState<string>(localStorage.getItem('userName') || 'Administrator');
    const [userEmail, setUserEmail] = useState<string>('admin@mentorlog.edu');
    const [userPic, setUserPic] = useState<string | undefined>(undefined);

    // Quick Search Modal (Cmd+K / Ctrl+K) & Mobile Drawer
    const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
    const [quickQuery, setQuickQuery] = useState('');
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    useEffect(() => {
        setIsMobileOpen(false);
    }, [location.pathname]);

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

    const currentPath = location.pathname;
    let currentSectionLabel = 'Overview';
    let currentPageLabel = 'Dashboard';

    const allNavItems: Array<NavItem & { section: string }> = [
        ...navGroups.flatMap((g) =>
            g.items.map((item) => ({
                ...item,
                section: g.title.charAt(0) + g.title.slice(1).toLowerCase(),
            }))
        ),
        { path: '/admin-profile', label: 'My Profile', icon: Settings, section: 'Account' },
    ];

    allNavItems.forEach((item) => {
        if (item.path === currentPath) {
            currentPageLabel = item.label;
            currentSectionLabel = item.section;
        }
    });

    const filteredQuickLinks = allNavItems.filter(
        (item) =>
            item.label.toLowerCase().includes(quickQuery.toLowerCase()) ||
            item.section.toLowerCase().includes(quickQuery.toLowerCase())
    );

    const picUrl = userPic ? getFullPicUrl(userPic) : null;

    return (
        <div className="flex min-h-screen bg-[#F6F8FB] text-slate-800 font-sans selection:bg-teal-500/20">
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
                                                <span className="truncate">{link.label}</span>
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
                                        {!isCollapsed && <span className="truncate">{link.label}</span>}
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
                {/* TOP NAVIGATION BAR (Executive Admin Desk Style) */}
                <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-5 sm:px-8 lg:px-12 xl:px-16 flex items-center justify-between gap-4">
                    {/* Left: Mobile Menu + Admin Desk Pill + Breadcrumbs + Quick Search */}
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen(true)}
                            className="lg:hidden w-9 h-9 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                            aria-label="Open menu"
                        >
                            <Menu className="w-4.5 h-4.5" />
                        </button>

                        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10.5px] font-extrabold uppercase tracking-wider shrink-0">
                            <Shield className="w-3 h-3" />
                            <span>Admin Desk</span>
                        </span>

                        <div className="flex items-center gap-2 text-[13px] whitespace-nowrap">
                            <Link
                                to="/admin-dashboard"
                                className="text-slate-400 hover:text-slate-700 transition-colors font-medium"
                            >
                                {currentSectionLabel}
                            </Link>
                            <span className="text-slate-300">/</span>
                            <span className="font-semibold text-slate-900">{currentPageLabel}</span>
                        </div>

                        {/* Global Search Trigger with Cmd+K */}
                        <button
                            type="button"
                            onClick={() => setIsQuickSearchOpen(true)}
                            className="hidden xl:flex items-center justify-between gap-4 bg-[#F6F8FB] hover:bg-slate-100/90 border border-slate-200/80 rounded-full px-3.5 py-1.5 text-xs text-slate-400 transition-all w-64 cursor-pointer"
                        >
                            <span className="flex items-center gap-2 truncate">
                                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate">Search interns, pages...</span>
                            </span>
                            <kbd className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 bg-white border border-slate-200 rounded-md shadow-2xs shrink-0">
                                ⌘ K
                            </kbd>
                        </button>
                    </div>

                    {/* Right Toolbar: Live Date + Live Sync + Utilities */}
                    <div className="flex items-center gap-2 shrink-0">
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
                            <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                            <span>Live Sync</span>
                        </span>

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
                <main className="flex-1 bg-[#F6F8FB] py-6 lg:py-8 px-5 sm:px-8 lg:px-12 xl:px-16 min-w-0">
                    <div className="w-full max-w-[1220px] mx-auto">{children}</div>
                </main>
            </div>

            {/* --- QUICK JUMP COMMAND MODAL (Cmd+K) --- */}
            {isQuickSearchOpen && (
                <div
                    className="fixed inset-0 z-100 flex items-start justify-center pt-20 p-4 bg-slate-900/40 backdrop-blur-xs"
                    onClick={() => setIsQuickSearchOpen(false)}
                >
                    <div
                        className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100">
                            <Search className="w-4 h-4 text-slate-400 shrink-0" />
                            <input
                                type="text"
                                autoFocus
                                value={quickQuery}
                                onChange={(e) => setQuickQuery(e.target.value)}
                                placeholder="Jump to any Admin page..."
                                className="flex-1 text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
                            />
                            <button
                                onClick={() => setIsQuickSearchOpen(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="max-h-72 overflow-y-auto p-2 space-y-0.5">
                            {filteredQuickLinks.length > 0 ? (
                                filteredQuickLinks.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <button
                                            key={item.path}
                                            onClick={() => {
                                                navigate(item.path);
                                                setIsQuickSearchOpen(false);
                                                setQuickQuery('');
                                            }}
                                            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left hover:bg-teal-50 hover:text-[#0F766E] text-slate-700 transition-colors cursor-pointer"
                                        >
                                            <span className="flex items-center gap-2.5 text-xs font-semibold">
                                                <Icon className="w-4 h-4 opacity-70" />
                                                <span>{item.label}</span>
                                            </span>
                                            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                                                {item.section}
                                            </span>
                                        </button>
                                    );
                                })
                            ) : (
                                <p className="py-8 text-center text-xs text-slate-400">
                                    No matching pages found.
                                </p>
                            )}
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
