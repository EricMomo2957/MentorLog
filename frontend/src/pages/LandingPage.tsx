import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
    Clock, ShieldCheck, FileText,
    ArrowRight, BarChart3, ChevronRight, ChevronLeft,
    UserCheck, Calendar, Award, Zap,
    Star, Quote, CheckCircle2, Maximize2, X, Menu, Megaphone,
    Pause, Play, BookOpen
} from 'lucide-react';
import mentorLogLogo from '../assets/mentorlogOption.png';
import heroOfficeBgImg from '../assets/hero_office_bg.jpg';
import heroOfficeBg2Img from '../assets/hero_office_bg_2.jpg';
import heroOfficeBg3Img from '../assets/hero_office_bg_3.jpg';
import heroOfficeBg4Img from '../assets/hero_office_bg_4.jpg';
import heroStudentDashboardImg from '../assets/hero_01_student_dashboard.jpg';
import heroWeeklyJournalImg from '../assets/hero_02_weekly_journal.jpg';
import heroDocumentVaultImg from '../assets/hero_03_document_vault.jpg';
import heroTaskTrackerImg from '../assets/hero_04_task_tracker.svg';
import heroInquiryDeskImg from '../assets/hero_05_inquiry_desk.jpg';
import heroStudentProfileImg from '../assets/hero_06_student_profile.jpg';
import heroAdminDashboardImg from '../assets/hero_07_admin_dashboard.jpg';
import heroAdminAttendanceImg from '../assets/hero_08_admin_attendance.jpg';
import featureDtrImg from '../assets/feature_dtr.jpg';
import featureJournalImg from '../assets/feature_journal.jpg';
import featureAnalyticsImg from '../assets/feature_analytics.jpg';
import featureSecurityImg from '../assets/feature_security.jpg';
import workflowAccountImg from '../assets/workflow_01_account.jpg';
import workflowAttendanceImg from '../assets/workflow_02_attendance.jpg';
import workflowProgressImg from '../assets/workflow_03_progress.jpg';
import workflowReportsImg from '../assets/workflow_04_reports.jpg';
import api from '../services/api';
import Footer from '../components/Footer';
import { LandingAssistantWidget } from '../components/LandingAssistantWidget';
import { FloatingOjtBackground } from '../components/ui/FloatingOjtBackground';
import { ThemeToggle, useTheme } from '../components/ui/ThemeToggle';

const LandingPage = () => {
    const navigate = useNavigate();
    const { isDark } = useTheme();
    const [liveStats, setLiveStats] = useState<{
        activeInterns: string;
        dtrAccuracy: string;
        journalLogs: string;
        hoursRendered: string;
    }>({
        activeInterns: '0+',
        dtrAccuracy: '100%',
        journalLogs: '0+',
        hoursRendered: '0h',
    });

    const defaultReviews = [
        {
            name: 'Joshua Mark Tan',
            role: 'BS Information Technology Intern',
            avatar: 'JT',
            rating: 5,
            content:
                'MentorLog made tracking my 480 required OJT hours effortless! Clocking in daily takes seconds and exporting my printable DTR for my advisor was super smooth.',
            tag: 'DTR Tracking',
        },
        {
            name: 'Maria Sophia Santos',
            role: 'Software Developer Intern',
            avatar: 'MS',
            rating: 5,
            content:
                'I love the weekly journal and task submission system. My company supervisor can review my accomplishments and provide feedback in real time.',
            tag: 'Journal Logs',
        },
        {
            name: 'Christian Diaz',
            role: 'BS Computer Science Intern',
            avatar: 'CD',
            rating: 5,
            content:
                'The real-time progress tracker and audit log features give complete peace of mind. Highly recommended for all university OJT programs!',
            tag: 'Progress Tracking',
        },
    ];

    const [reviews, setReviews] = useState(defaultReviews);
    const [publicBulletins, setPublicBulletins] = useState<
        { id: number; title: string; content: string; created_at: string }[]
    >([]);

    // 8-Photo Modern Ocean Teal Hero Showcase Carousel Data
    const heroSlides = [
        {
            image: heroStudentDashboardImg,
            title: 'Student Dashboard & Live Shift Clock-In',
            subtitle: 'Track rendered OJT hours, daily shift timers, and live attendance charts in real time.',
            badge: 'Student Dashboard',
        },
        {
            image: heroWeeklyJournalImg,
            title: 'Weekly Narrative Accomplishment Journal',
            subtitle: 'Log weekly tasks, skills gained, and receive verified mentor ratings & sign-off.',
            badge: 'Weekly Journal',
        },
        {
            image: heroDocumentVaultImg,
            title: 'Student Document Vault & Compliance Checklist',
            subtitle: 'Upload MOA, Parent Waiver, and Medical certificates with live approval tracking.',
            badge: 'Compliance Vault',
        },
        {
            image: heroTaskTrackerImg,
            title: 'My Assigned OJT Tasks & Deliverables',
            subtitle: 'Manage assigned deliverables, upload proof of work, and monitor task completion.',
            badge: 'Task Management',
        },
        {
            image: heroInquiryDeskImg,
            title: 'Ask a Question & Coordinator Inquiry Desk',
            subtitle: '1-on-1 thread communication with assigned OJT coordinators & advisors.',
            badge: 'Inquiry Desk',
        },
        {
            image: heroStudentProfileImg,
            title: 'Verified Intern Profile & Login History',
            subtitle: 'Comprehensive identification, supervisor directory, emergency contact, and session logs.',
            badge: 'Student Profile',
        },
        {
            image: heroAdminDashboardImg,
            title: 'Admin Control Center & Live Telemetry',
            subtitle: 'Executive KPIs, activity trends, hours bar charts, and early-warning intern oversight.',
            badge: 'Admin Dashboard',
        },
        {
            image: heroAdminAttendanceImg,
            title: 'Attendance & Form 48 DTR Oversight',
            subtitle: 'Review shift logs, inspect per-intern login history, and export Form 48 DTR sheets.',
            badge: 'Attendance & DTR',
        },
    ];

    const [currentSlide, setCurrentSlide] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [activeSection, setActiveSection] = useState<'features' | 'workflow' | 'metrics' | 'reviews'>('features');
    const [activePillar, setActivePillar] = useState(0);
    const [isPillarPaused, setIsPillarPaused] = useState(false);
    const [isPillarHovered, setIsPillarHovered] = useState(false);
    const [activePreview, setActivePreview] = useState<{
        image: string;
        title: string;
        badge: string;
        desc: string;
    } | null>(null);

    const heroPillars = [
        {
            id: 'attendance',
            code: '01 ATTENDANCE',
            title: 'DTR & Attendance',
            headlineWord: 'Attendance.',
            shortSub: 'Daily Clock-In, Breaks & Form 48',
            activeDesc:
                'Automated shift clock-ins with Asia/Manila time sync, grace rules, break timers, and instant Form 48 DTR exports.',
            metric: '96% On-Time',
            bgImage: heroOfficeBgImg,
            sceneLabel: 'Intern Workstation',
            icon: Clock,
        },
        {
            id: 'journals',
            code: '02 JOURNALS',
            title: 'Weekly Journals',
            headlineWord: 'Journals.',
            shortSub: 'Daily Notes & Mentor Sign-Off',
            activeDesc:
                'Auto-fill weekly narrative logs from daily standup bullets and receive verified supervisor ratings in real time.',
            metric: '1-Click Auto-Fill',
            bgImage: heroOfficeBg2Img,
            sceneLabel: 'Student Brainstorming',
            icon: BookOpen,
        },
        {
            id: 'vault',
            code: '03 VAULT',
            title: 'Document Vault',
            headlineWord: 'Compliance.',
            shortSub: 'MOA, Waivers & Clearance Files',
            activeDesc:
                'Upload practicum requirements, preview approvals inline, and export your complete OJT clearance pack anytime.',
            metric: '100% Verified',
            bgImage: heroOfficeBg3Img,
            sceneLabel: 'Mentor Review Desk',
            icon: FileText,
        },
        {
            id: 'oversight',
            code: '04 ANALYTICS',
            title: 'Admin Oversight',
            headlineWord: 'Oversight.',
            shortSub: 'Roll-Call, Analytics & Audit Logs',
            activeDesc:
                'Monitor live intern duty status, catch at-risk hours early, manage holidays, and export official semester backups.',
            metric: 'Live Telemetry',
            bgImage: heroOfficeBg4Img,
            sceneLabel: 'Modern Tech Office',
            icon: BarChart3,
        },
    ];

    useEffect(() => {
        if (isPillarPaused || isPillarHovered) return;
        const timer = setInterval(() => {
            setActivePillar((prev) => (prev + 1) % heroPillars.length);
        }, 4500);
        return () => clearInterval(timer);
    }, [isPillarPaused, isPillarHovered, heroPillars.length]);

    useEffect(() => {
        if (!activePreview) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setActivePreview(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [activePreview]);

    useEffect(() => {
        if (isPaused) return;
        const interval = setInterval(() => {
            setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
        }, 4500);
        return () => clearInterval(interval);
    }, [isPaused, heroSlides.length]);

    const handlePrevSlide = () => {
        setCurrentSlide((prev) => (prev === 0 ? heroSlides.length - 1 : prev - 1));
    };

    const handleNextSlide = () => {
        setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
    };

    useEffect(() => {
        const token = localStorage.getItem('token');
        const role = localStorage.getItem('role');

        if (token && role) {
            navigate(role === 'admin' ? '/admin-dashboard' : '/student-dashboard');
        }

        const fetchStats = async () => {
            try {
                const response = await api.get('/auth/public-stats');
                if (response.data?.success) {
                    if (response.data?.stats) {
                        setLiveStats(response.data.stats);
                    }
                    if (response.data?.feedbacks && response.data.feedbacks.length > 0) {
                        const dbReviews = response.data.feedbacks.map((f: any) => ({
                            name: f.student_name || 'Verified Student Intern',
                            role: f.category || 'OJT Student Intern',
                            avatar: (f.student_name || 'ST')
                                .split(' ')
                                .map((n: string) => n[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase(),
                            rating: f.rating || 5,
                            content: f.content,
                            tag: f.category || 'Intern Feedback',
                        }));
                        setReviews(dbReviews);
                    }
                }
            } catch (err) {
                console.error('Failed to load live stats:', err);
            }
        };
        fetchStats();

        const fetchPublicBulletins = async () => {
            try {
                const res = await api.get('/announcements/public');
                const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
                setPublicBulletins(list);
            } catch {
                // Silent fallback if backend is waking up
            }
        };
        fetchPublicBulletins();
    }, [navigate]);

    const stats = [
        { value: liveStats.activeInterns, label: 'Active Interns Tracked', sub: 'Registered student accounts', tone: 'text-[#0F766E]' },
        { value: liveStats.dtrAccuracy, label: 'DTR Accuracy', sub: 'Automated time calculations', tone: 'text-emerald-600' },
        { value: liveStats.journalLogs, label: 'Journal Logs Created', sub: 'Verified accomplishment entries', tone: 'text-[#0F766E]' },
        { value: liveStats.hoursRendered, label: 'Hours Rendered', sub: 'Total internship hours logged', tone: 'text-indigo-600' },
    ];

    const features = [
        {
            number: '01',
            icon: <Clock className="w-5 h-5 text-[#0F766E]" />,
            badge: 'Daily Time Record',
            image: featureDtrImg,
            title: 'Automated DTR & Attendance',
            desc: 'Effortlessly clock in and clock out daily. MentorLog automatically calculates total hours worked, applies grace windows and lunch deductions, and maintains accurate history.',
            highlights: ['Asia/Manila Time Sync', 'Auto 1-Hr Lunch Rule', 'Form 48 DTR Ready'],
            dotColor: 'bg-[#0F766E]',
            offsetClass: 'lg:pt-0',
            cardAlignClass: 'lg:items-start',
        },
        {
            number: '02',
            icon: <FileText className="w-5 h-5 text-sky-600" />,
            badge: 'Weekly Journal',
            image: featureJournalImg,
            title: 'Journal & Accomplishment Logs',
            desc: 'Keep detailed weekly records of completed tasks, acquired skills, and milestones. Mentors and coordinators review, rate, and sign off in real time.',
            highlights: ['1-Click Weekly Auto-Fill', 'Mentor Ratings', 'Supervisor Sign-Off'],
            dotColor: 'bg-sky-600',
            offsetClass: 'lg:pt-6',
            cardAlignClass: 'lg:items-center',
        },
        {
            number: '03',
            icon: <BarChart3 className="w-5 h-5 text-indigo-600" />,
            badge: 'Admin Control Center',
            image: featureAnalyticsImg,
            title: 'Real-Time Admin Oversight',
            desc: 'Administrators gain full visibility into intern attendance trends, completion progress, early-warning alerts, and audit logs from a modern analytics workspace.',
            highlights: ['At-Risk Pace Alerts', 'Morning Roll-Call Board', 'Holiday Exclusions'],
            dotColor: 'bg-indigo-600',
            offsetClass: 'lg:pt-2',
            cardAlignClass: 'lg:items-end',
        },
        {
            number: '04',
            icon: <ShieldCheck className="w-5 h-5 text-emerald-600" />,
            badge: 'Security & RBAC',
            image: featureSecurityImg,
            title: 'Secure & Role-Based Access',
            desc: 'Tailored portals for Student Interns and Administrators with OTP verification, admin reference codes, and protected institutional compliance records.',
            highlights: ['OTP Email Verification', 'Dept-Scoped Admins', 'Full Semester Backups'],
            dotColor: 'bg-emerald-600',
            offsetClass: 'lg:pt-8',
            cardAlignClass: 'lg:items-center',
        },
    ];

    const workflowSteps = [
        {
            step: '01',
            badge: 'Portal Onboarding',
            image: workflowAccountImg,
            title: 'Create Your Account',
            desc: 'Register as a Student Intern or Administrator with verified institutional credentials.',
            icon: <UserCheck className="w-5 h-5 text-[#0F766E]" />,
        },
        {
            step: '02',
            badge: 'Daily Shift Clock',
            image: workflowAttendanceImg,
            title: 'Log Daily Attendance',
            desc: 'Clock in when your shift starts and clock out when done with automatic hour calculation.',
            icon: <Calendar className="w-5 h-5 text-sky-600" />,
        },
        {
            step: '03',
            badge: 'Progress & Vault',
            image: workflowProgressImg,
            title: 'Document Progress',
            desc: 'Submit weekly narrative journals, upload MOA/waiver documents, and track remaining hours.',
            icon: <Award className="w-5 h-5 text-indigo-600" />,
        },
        {
            step: '04',
            badge: 'Form 48 & Certificates',
            image: workflowReportsImg,
            title: 'Export Official Reports',
            desc: 'Generate print-ready Form 48 DTR sheets, final grade sheets, and OJT certificates anytime.',
            icon: <Zap className="w-5 h-5 text-emerald-600" />,
        },
    ];

    return (
        <div className="min-h-screen bg-[#F6F8FB] text-slate-800 font-sans selection:bg-teal-500/20 overflow-x-hidden relative select-none">
            <FloatingOjtBackground />

            {/* ========================================================= */}
            {/* 1. STICKY CRISP EDITORIAL WHITE NAVIGATION BAR            */}
            {/* ========================================================= */}
            <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md transition-colors">
                <nav className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-14 h-16 sm:h-[74px] flex items-center justify-between gap-4">
                    {/* Brand Logo Lockup */}
                    <Link to="/" className="flex items-center gap-2.5 shrink-0">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center shadow-2xs">
                            <img src={mentorLogLogo} alt="MentorLog" className="w-5 h-5 object-contain" />
                        </div>
                        <div className="leading-tight">
                            <span className="text-[17px] sm:text-[18px] font-black tracking-tight text-slate-900 block leading-none">
                                MENTOR<span className="text-[#0F766E]">LOG</span>
                            </span>
                            <span className="text-[10.5px] font-medium text-slate-500 block mt-0.5">
                                OJT Management Portal
                            </span>
                        </div>
                    </Link>

                    {/* Center Editorial Nav Links with Signature Teal Active Underline */}
                    <div className="hidden md:flex items-center gap-8 text-[13.5px] font-medium text-slate-600">
                        {[
                            { id: 'features' as const, label: 'Features', href: '#features' },
                            { id: 'workflow' as const, label: 'How It Works', href: '#workflow' },
                            { id: 'metrics' as const, label: 'Impact', href: '#metrics' },
                            { id: 'reviews' as const, label: 'Reviews', href: '#reviews' },
                        ].map((link) => {
                            const isActive = activeSection === link.id;
                            return (
                                <a
                                    key={link.id}
                                    href={link.href}
                                    onClick={() => setActiveSection(link.id)}
                                    className={`relative py-2 transition-colors group ${
                                        isActive
                                            ? 'text-slate-900 font-semibold'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    <span>{link.label}</span>
                                    <span
                                        className={`absolute left-1/2 -translate-x-1/2 -bottom-0.5 h-[2.5px] rounded-full bg-[#0F766E] transition-all duration-200 ${
                                            isActive ? 'w-5 opacity-100' : 'w-0 opacity-0 group-hover:w-5 group-hover:opacity-70'
                                        }`}
                                    />
                                </a>
                            );
                        })}
                    </div>

                    {/* Right Utility Cluster: Theme Switch | Portals + Solid Pill CTA */}
                    <div className="flex items-center gap-2 sm:gap-3">
                        <ThemeToggle variant="switch" />
                        <span className="hidden sm:block h-5 w-px bg-slate-200" aria-hidden="true" />
                        <Link
                            to="/portal"
                            className="hidden sm:inline-flex px-4 py-2 rounded-full text-xs font-semibold text-slate-700 hover:text-[#0F766E] bg-slate-50 hover:bg-teal-50 border border-slate-200/90 hover:border-teal-200 transition-all items-center gap-1.5"
                        >
                            <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                            <span>Portals</span>
                        </Link>
                        <Link
                            to="/register"
                            className="px-4 sm:px-5 py-2.5 rounded-full text-xs font-semibold text-white bg-[#115E59] hover:bg-[#0F4C46] transition-all shadow-xs shadow-teal-900/15 flex items-center gap-1 cursor-pointer"
                        >
                            <span>Get Started</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen((prev) => !prev)}
                            className="md:hidden w-9 h-9 rounded-full border border-slate-200/90 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                        >
                            {mobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
                        </button>
                    </div>
                </nav>

                {/* Mobile Navigation Dropdown */}
                {mobileMenuOpen && (
                    <div className="md:hidden border-t border-slate-200/80 bg-white px-4 py-4 space-y-2 shadow-lg animate-in fade-in duration-150">
                        <div className="grid grid-cols-2 gap-2">
                            <a
                                href="#features"
                                onClick={() => {
                                    setActiveSection('features');
                                    setMobileMenuOpen(false);
                                }}
                                className="px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-teal-50 text-xs font-semibold text-slate-700 hover:text-[#0F766E] transition-colors"
                            >
                                Features
                            </a>
                            <a
                                href="#workflow"
                                onClick={() => {
                                    setActiveSection('workflow');
                                    setMobileMenuOpen(false);
                                }}
                                className="px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-teal-50 text-xs font-semibold text-slate-700 hover:text-[#0F766E] transition-colors"
                            >
                                How It Works
                            </a>
                            <a
                                href="#metrics"
                                onClick={() => {
                                    setActiveSection('metrics');
                                    setMobileMenuOpen(false);
                                }}
                                className="px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-teal-50 text-xs font-semibold text-slate-700 hover:text-[#0F766E] transition-colors"
                            >
                                Impact
                            </a>
                            <a
                                href="#reviews"
                                onClick={() => {
                                    setActiveSection('reviews');
                                    setMobileMenuOpen(false);
                                }}
                                className="px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-teal-50 text-xs font-semibold text-slate-700 hover:text-[#0F766E] transition-colors"
                            >
                                Reviews
                            </a>
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                            <Link
                                to="/portal"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex-1 px-4 py-2.5 rounded-full text-xs font-semibold text-[#0F766E] bg-teal-50 border border-teal-200/80 flex items-center justify-center gap-1.5"
                            >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Access Portals</span>
                            </Link>
                            <Link
                                to="/login"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex-1 px-4 py-2.5 rounded-full text-xs font-semibold text-slate-700 bg-white border border-slate-200 flex items-center justify-center"
                            >
                                Sign In
                            </Link>
                        </div>
                    </div>
                )}
            </header>

            {/* ========================================================= */}
            {/* 2. VAGUE OFFICE BACKDROP + 3D STACK + ANIMATED RIGHT BOX  */}
            {/* ========================================================= */}
            <section className="relative z-10 border-b border-slate-200/80 overflow-hidden bg-[#F6F8FB]">
                {/* Vague 4-Photo Animated Carousel Background Layer (Synced to Active Pillar) */}
                <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
                    {heroPillars.map((pillar, idx) => {
                        const isCurrentBg = idx === activePillar;
                        return (
                            <img
                                key={`hero-bg-${pillar.id}`}
                                src={pillar.bgImage}
                                alt=""
                                fetchPriority={idx === 0 ? 'high' : 'auto'}
                                loading={idx === 0 ? 'eager' : 'lazy'}
                                decoding="async"
                                className={`absolute inset-0 w-full h-full object-cover object-right md:object-[76%_30%] transition-all duration-[1100ms] ease-in-out ${
                                    isCurrentBg
                                        ? isDark
                                            ? 'opacity-[0.34] scale-100 grayscale-[22%] brightness-90'
                                            : 'opacity-[0.52] scale-100 grayscale-[15%] contrast-[1.02]'
                                        : 'opacity-0 scale-[1.04] grayscale-[35%]'
                                }`}
                            />
                        );
                    })}
                    {/* Left-to-Right Editorial Atmospheric Wash: Crisp Copy on Left, Clear-Yet-Soft Scene on Center-Right */}
                    <div
                        className={`absolute inset-0 transition-colors duration-500 ${
                            isDark
                                ? 'bg-linear-to-r from-[#0B1220] from-15% via-[#0B1220]/75 via-42% to-[#0B1220]/18'
                                : 'bg-linear-to-r from-[#F9FBFB] from-15% via-[#F9FBFB]/72 via-42% to-white/10'
                        }`}
                    />
                    {/* Soft Bottom Horizon Blend */}
                    <div
                        className={`absolute inset-x-0 bottom-0 h-16 ${
                            isDark
                                ? 'bg-linear-to-t from-[#0B1220]/90 to-transparent'
                                : 'bg-linear-to-t from-white/85 to-transparent'
                        }`}
                    />
                </div>

                <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-14 py-12 sm:py-16 lg:py-20">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
                        {/* LEFT COLUMN: Editorial Eyebrow + Announcements Pill, Animated Headline, Copy & Dual Pills */}
                        <div className="lg:col-span-5 text-center lg:text-left">
                            {/* Signature Horizontal Teal Dash Eyebrow + Announcements Button */}
                            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 mb-5">
                                <div className="inline-flex items-center gap-2.5 text-[12px] font-semibold text-[#0F766E]">
                                    <span className="w-6 h-[2px] rounded-full bg-[#0F766E] shrink-0" aria-hidden="true" />
                                    <span>Modern Internship &amp; OJT Platform</span>
                                </div>

                                <Link
                                    to="/public-announcements"
                                    className="ml-btn-press inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 hover:bg-teal-50 border border-slate-200/90 hover:border-teal-300 text-[11px] font-bold text-slate-700 hover:text-[#0F766E] shadow-2xs transition-all cursor-pointer"
                                >
                                    <Megaphone className="w-3 h-3 text-[#0F766E] shrink-0" />
                                    <span>Announcements</span>
                                    {publicBulletins.length > 0 && (
                                        <span className="px-1.5 py-0.2 rounded-full bg-[#0F766E] text-white text-[9.5px] font-extrabold tabular-nums">
                                            {publicBulletins.length}
                                        </span>
                                    )}
                                </Link>
                            </div>

                            {/* Bold 2-Line Editorial Headline with Synced Animated Keyword */}
                            <h1 className="text-4xl sm:text-5xl lg:text-[48px] xl:text-[54px] font-extrabold text-slate-900 tracking-[-0.03em] leading-[1.06] mb-5">
                                <span className="block">One Platform for</span>
                                <span
                                    key={heroPillars[activePillar].id}
                                    className="ml-hero-word-swap text-[#0F766E] block"
                                >
                                    {heroPillars[activePillar].headlineWord}
                                </span>
                            </h1>

                            {/* Primary Editorial Subtitle */}
                            <p className="text-slate-600 text-[14.5px] sm:text-[15.5px] leading-[1.68] mb-3.5 max-w-lg mx-auto lg:mx-0 font-normal">
                                MentorLog connects interns, mentors, and administrators in one clean workspace — DTR attendance, weekly narrative journals, and OJT hours kept running by one system.
                            </p>

                            {/* Secondary Editorial Reassurance Line */}
                            <p className="text-slate-500 text-xs sm:text-[13.5px] leading-relaxed mb-8 max-w-md mx-auto lg:mx-0">
                                Form 48 DTR ready, real-time progress analytics, and mobile PWA access — built for universities and host companies.
                            </p>

                            {/* Dual Pill Action Row */}
                            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
                                <Link
                                    to="/register"
                                    className="ml-btn-press px-6 sm:px-7 py-3 rounded-full bg-[#115E59] hover:bg-[#0F4C46] text-white font-semibold text-xs sm:text-sm transition-all shadow-md shadow-teal-900/20 inline-flex items-center justify-center gap-2 group cursor-pointer"
                                >
                                    <span>Get Started Free</span>
                                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                                </Link>
                                <Link
                                    to="/portal"
                                    className="ml-btn-press px-6 py-3 rounded-full bg-white/95 hover:bg-teal-50 text-slate-800 hover:text-[#0F766E] border border-slate-200/90 hover:border-teal-300 font-semibold text-xs sm:text-sm transition-all shadow-2xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                    <span>Explore Portals</span>
                                </Link>
                            </div>

                            {/* Subtle 4-Scene Background Carousel Dots */}
                            <div className="mt-7 flex items-center justify-center lg:justify-start gap-2.5">
                                <div className="inline-flex items-center gap-1.5" role="tablist" aria-label="Hero showcase scenes">
                                    {heroPillars.map((pillar, idx) => (
                                        <button
                                            key={`dot-${pillar.id}`}
                                            type="button"
                                            role="tab"
                                            aria-selected={idx === activePillar}
                                            aria-label={`View scene ${idx + 1}: ${pillar.sceneLabel}`}
                                            onClick={() => setActivePillar(idx)}
                                            className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                                                idx === activePillar
                                                    ? 'w-7 bg-[#0F766E]'
                                                    : 'w-2 bg-slate-300 hover:bg-teal-400'
                                            }`}
                                        />
                                    ))}
                                </div>
                                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                                    0{activePillar + 1} / 0{heroPillars.length} · {heroPillars[activePillar].sceneLabel}
                                </span>
                            </div>
                        </div>

                        {/* CENTER COLUMN: Animated 3D Isometric Stacked Layer Plates (Synced to Right Box) */}
                        <div className="lg:col-span-3 flex items-center justify-center py-4 lg:py-0">
                            <div
                                className="ml-iso-float relative w-[230px] sm:w-[250px] h-[270px] sm:h-[300px] flex items-center justify-center"
                                style={{ perspective: '1100px' }}
                                onMouseEnter={() => setIsPillarHovered(true)}
                                onMouseLeave={() => setIsPillarHovered(false)}
                            >
                                {heroPillars.map((pillar, idx) => {
                                    const isActive = idx === activePillar;
                                    // Position stack cleanly: active pops slightly higher, layers below step down evenly
                                    const relativeStep = idx - activePillar;
                                    const baseOffset = idx * 42 - 64;
                                    const liftOffset = isActive ? -18 : relativeStep < 0 ? -8 : 10;
                                    const translateY = baseOffset + liftOffset;

                                    // Graduated MentorLog studio palette matching the 4-layer isometric stack
                                    const inactiveStyles = [
                                        'bg-[#D8ECE9] border-teal-300/70 text-[#134E4A]',
                                        'bg-[#4E968E] border-teal-500/40 text-white',
                                        'bg-[#1D5C56] border-teal-700/50 text-teal-50',
                                        'bg-[#0F2A2A] border-slate-700/70 text-teal-200',
                                    ];

                                    return (
                                        <button
                                            key={pillar.id}
                                            type="button"
                                            onClick={() => setActivePillar(idx)}
                                            aria-label={`Highlight ${pillar.title} layer`}
                                            style={{
                                                transform: `translate3d(0, ${translateY}px, ${isActive ? 36 : 0}px) rotateX(56deg) rotateZ(-36deg) scale(${isActive ? 1.05 : 0.98})`,
                                                zIndex: isActive ? 40 : 30 - idx * 5,
                                            }}
                                            className={`ml-iso-plate absolute w-[176px] sm:w-[192px] h-[126px] sm:h-[136px] rounded-2xl border-2 p-3 text-left cursor-pointer focus:outline-none ${
                                                isActive
                                                    ? 'bg-white border-teal-400/90 text-slate-900 shadow-[0_24px_40px_-12px_rgba(15,118,110,0.42),0_6px_0_0_#99F6E4]'
                                                    : `${inactiveStyles[idx]} shadow-[0_14px_26px_-10px_rgba(15,23,42,0.35),0_5px_0_0_rgba(15,23,42,0.28)] hover:brightness-105`
                                            }`}
                                        >
                                            {/* Miniature MentorLog Interface Preview Inside Each 3D Plate */}
                                            <div className="flex items-center justify-between gap-1.5 mb-2">
                                                <span
                                                    className={`text-[8.5px] font-extrabold tracking-[0.12em] uppercase ${
                                                        isActive ? 'text-[#0F766E]' : 'opacity-85'
                                                    }`}
                                                >
                                                    {pillar.code}
                                                </span>
                                                <span
                                                    className={`w-2 h-2 rounded-full ${
                                                        isActive ? 'bg-emerald-500 ml-live-beacon' : 'bg-white/45'
                                                    }`}
                                                />
                                            </div>

                                            {/* Unique Mini Graphic Per Pillar */}
                                            {idx === 0 && (
                                                <div className="space-y-2">
                                                    <div className="flex items-end gap-1.5 h-10 pt-1">
                                                        {[42, 68, 55, 88, 74, 96].map((h, b) => (
                                                            <span
                                                                key={b}
                                                                style={{ height: `${h}%` }}
                                                                className={`flex-1 rounded-t-sm ${
                                                                    isActive ? 'bg-[#0F766E]/80' : 'bg-current opacity-40'
                                                                }`}
                                                            />
                                                        ))}
                                                    </div>
                                                    <div className="flex items-center justify-between text-[8px] font-bold opacity-80">
                                                        <span>FORM 48 DTR</span>
                                                        <span>07:45 AM</span>
                                                    </div>
                                                </div>
                                            )}

                                            {idx === 1 && (
                                                <div className="space-y-1.5">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[8px] font-black ${isActive ? 'border-[#0F766E] text-[#0F766E]' : 'border-current opacity-70'}`}>
                                                            W8
                                                        </span>
                                                        <div className="flex-1 space-y-1">
                                                            <div className={`h-1.5 rounded-full w-4/5 ${isActive ? 'bg-teal-500/70' : 'bg-current opacity-45'}`} />
                                                            <div className={`h-1.5 rounded-full w-3/5 ${isActive ? 'bg-slate-300' : 'bg-current opacity-25'}`} />
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-1 pt-1">
                                                        <span className={`px-1.5 py-0.5 rounded text-[7.5px] font-bold ${isActive ? 'bg-teal-50 text-[#0F766E]' : 'bg-white/15'}`}>
                                                            Mon–Fri Sync
                                                        </span>
                                                        <span className={`px-1.5 py-0.5 rounded text-[7.5px] font-bold ${isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-white/15'}`}>
                                                            Signed
                                                        </span>
                                                    </div>
                                                </div>
                                            )}

                                            {idx === 2 && (
                                                <div className="space-y-1.5 pt-0.5">
                                                    {['MOA Approved', 'Parent Waiver', 'Clearance Pack'].map((docLabel, dIdx) => (
                                                        <div key={dIdx} className="flex items-center justify-between text-[8px] font-bold">
                                                            <span className="truncate opacity-90">{docLabel}</span>
                                                            <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-teal-300/70'}`} />
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {idx === 3 && (
                                                <div className="space-y-2 pt-0.5">
                                                    <div className="grid grid-cols-2 gap-1.5">
                                                        <div className={`p-1.5 rounded-lg ${isActive ? 'bg-teal-50' : 'bg-white/10'}`}>
                                                            <p className="text-[7px] uppercase opacity-75">On Duty</p>
                                                            <p className="text-[11px] font-black leading-none mt-0.5">96%</p>
                                                        </div>
                                                        <div className={`p-1.5 rounded-lg ${isActive ? 'bg-slate-100' : 'bg-white/10'}`}>
                                                            <p className="text-[7px] uppercase opacity-75">Target</p>
                                                            <p className="text-[11px] font-black leading-none mt-0.5">400h</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* RIGHT COLUMN: Animated Interactive Box ("What MentorLog Handles") */}
                        <div
                            className="lg:col-span-4"
                            onMouseEnter={() => setIsPillarHovered(true)}
                            onMouseLeave={() => setIsPillarHovered(false)}
                        >
                            <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.16)]">
                                {/* Card Header + Pause/Play Button */}
                                <div className="flex items-center justify-between gap-3 mb-4 pb-1">
                                    <h2 className="text-[14px] font-extrabold text-slate-900 tracking-tight">
                                        What MentorLog Handles
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => setIsPillarPaused((prev) => !prev)}
                                        aria-label={isPillarPaused ? 'Resume animated showcase' : 'Pause animated showcase'}
                                        title={isPillarPaused ? 'Resume transition' : 'Pause transition'}
                                        className="w-8 h-8 rounded-full border border-slate-200 bg-white hover:bg-teal-50 hover:border-teal-300 text-slate-600 hover:text-[#0F766E] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                    >
                                        {isPillarPaused ? (
                                            <Play className="w-3.5 h-3.5 ml-0.5" />
                                        ) : (
                                            <Pause className="w-3.5 h-3.5" />
                                        )}
                                    </button>
                                </div>

                                {/* 4-Step Animated Vertical List with Connecting Spine */}
                                <div className="relative space-y-2">
                                    {/* Subtle Vertical Spine Connecting the 4 Icons */}
                                    <div
                                        className="pointer-events-none absolute left-[25px] top-6 bottom-6 w-px bg-slate-200/90 z-0"
                                        aria-hidden="true"
                                    />

                                    {heroPillars.map((pillar, idx) => {
                                        const isActive = idx === activePillar;
                                        const IconComp = pillar.icon;

                                        return (
                                            <button
                                                key={pillar.id}
                                                type="button"
                                                onClick={() => setActivePillar(idx)}
                                                className={`relative z-10 w-full text-left rounded-2xl transition-all duration-300 cursor-pointer overflow-hidden ${
                                                    isActive
                                                        ? 'bg-teal-50/90 border border-teal-200/90 p-3.5 shadow-xs'
                                                        : 'bg-transparent hover:bg-slate-50/90 border border-transparent px-3 py-2.5'
                                                }`}
                                            >
                                                <div className="flex items-start gap-3">
                                                    {/* Icon Tile */}
                                                    <div
                                                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 ${
                                                            isActive
                                                                ? 'bg-[#0F766E] text-white shadow-sm shadow-teal-900/20 scale-105'
                                                                : 'bg-white border border-slate-200/90 text-slate-600'
                                                        }`}
                                                    >
                                                        <IconComp className="w-4 h-4" />
                                                    </div>

                                                    {/* Label + Smooth Expandable Description */}
                                                    <div className="min-w-0 flex-1 pt-0.5">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <h3
                                                                className={`text-[13px] font-bold leading-snug transition-colors ${
                                                                    isActive ? 'text-slate-900' : 'text-slate-800'
                                                                }`}
                                                            >
                                                                {pillar.title}
                                                            </h3>
                                                            {isActive && (
                                                                <span className="px-2 py-0.5 rounded-full bg-white/90 border border-teal-200/80 text-[9.5px] font-bold text-[#0F766E] shrink-0">
                                                                    {pillar.metric}
                                                                </span>
                                                            )}
                                                        </div>

                                                        {isActive ? (
                                                            <p className="text-[12px] text-slate-600 leading-relaxed mt-1.5 animate-in fade-in duration-300">
                                                                {pillar.activeDesc}
                                                            </p>
                                                        ) : (
                                                            <p className="text-[11.5px] text-slate-500 truncate mt-0.5">
                                                                {pillar.shortSub}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Animated Progress Bar on Active Box */}
                                                {isActive && (
                                                    <div className="mt-3 h-[3px] w-full rounded-full bg-teal-200/70 overflow-hidden">
                                                        <div
                                                            key={`bar-${pillar.id}`}
                                                            className={`h-full w-full bg-[#0F766E] rounded-full ml-hero-progress-bar ${
                                                                isPillarPaused || isPillarHovered
                                                                    ? 'ml-hero-progress-paused'
                                                                    : ''
                                                            }`}
                                                        />
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ========================================================= */}
            {/* 2B. EDITORIAL 5-COLUMN PLATFORM SUMMARY METADATA STRIP    */}
            {/* ========================================================= */}
            <section className="relative z-10 bg-white border-b border-slate-200/80">
                <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-14 py-7 sm:py-8">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-5">
                        <div>
                            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-1.5">
                                Replaced
                            </p>
                            <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 leading-snug">
                                Paper DTR &amp; Logbooks
                            </p>
                        </div>
                        <div>
                            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-1.5">
                                Built
                            </p>
                            <p className="text-[14px] sm:text-[15px] font-bold text-[#0F766E] leading-snug">
                                Web Portal, DTR Engine &amp; Mobile PWA
                            </p>
                        </div>
                        <div>
                            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-1.5">
                                Built For
                            </p>
                            <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 leading-snug">
                                Universities, Mentors &amp; Interns
                            </p>
                        </div>
                        <div>
                            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-1.5">
                                Scope
                            </p>
                            <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 leading-snug">
                                Web, Attendance, Journals &amp; Vault
                            </p>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-1.5">
                                Deployment
                            </p>
                            <p className="text-[14px] sm:text-[15px] font-bold text-slate-900 leading-snug">
                                Cloud Online (24/7)
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* ========================================================= */}
            {/* 2C. LIVE WORKSPACE INTERACTIVE 8-SLIDE SHOWCASE           */}
            {/* ========================================================= */}
            <section className="relative z-10 py-14 sm:py-16 px-4 sm:px-8 lg:px-14 max-w-[1280px] mx-auto">
                <div className="text-center max-w-2xl mx-auto mb-9">
                    <span className="ml-editorial-pill inline-block text-[10.5px] font-bold uppercase tracking-[0.12em] px-3.5 py-1.5 rounded-full mb-3">
                        Interactive Product Preview
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                        Explore the Live MentorLog Workspace
                    </h2>
                    <p className="text-slate-500 text-xs sm:text-sm mt-1.5">
                        Switch between Student Portal and Admin Control Center modules below.
                    </p>
                </div>

                {/* Hero Mockup Carousel Showcase (Crisp Browser Frame) */}
                <div
                    className="relative max-w-5xl mx-auto"
                    onMouseEnter={() => setIsPaused(true)}
                    onMouseLeave={() => setIsPaused(false)}
                >
                    <div className="rounded-3xl border border-slate-200/90 bg-white p-3 sm:p-4 shadow-[0_2px_8px_rgba(16,24,40,0.04),0_20px_50px_-16px_rgba(15,23,42,0.12)]">
                        {/* Subtle Browser Top Chrome */}
                        <div className="flex items-center justify-between gap-2 px-1.5 sm:px-2 pb-2.5 sm:pb-3 mb-2 border-b border-slate-100">
                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                            </div>
                            <div className="px-2.5 sm:px-3 py-1 rounded-lg bg-[#F6F8FB] border border-slate-200/70 text-[10.5px] sm:text-[11px] font-medium text-slate-500 truncate max-w-[170px] sm:max-w-none">
                                mentorlog.app / {heroSlides[currentSlide].badge.toLowerCase().replace(/\s+/g, '-')}
                            </div>
                            <span className="text-[10.5px] sm:text-[11px] font-semibold text-[#0F766E] bg-teal-50 px-2 sm:px-2.5 py-0.5 rounded-full tabular-nums shrink-0">
                                {currentSlide + 1} / {heroSlides.length}
                            </span>
                        </div>

                        <div className="relative rounded-2xl overflow-hidden aspect-16/9 border border-slate-200/80 bg-[#F6F8FB]">
                            {heroSlides.map((slide, idx) => (
                                <div
                                    key={idx}
                                    className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                                        idx === currentSlide
                                            ? 'opacity-100 z-10 pointer-events-auto'
                                            : 'opacity-0 z-0 pointer-events-none'
                                    }`}
                                >
                                    <img
                                        src={slide.image}
                                        alt={slide.title}
                                        loading={idx === 0 ? 'eager' : 'lazy'}
                                        decoding="async"
                                        className="w-full h-full object-cover object-top transition-all duration-700"
                                    />
                                    <div className="absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-slate-900/60 via-slate-900/15 to-transparent pointer-events-none" />
                                </div>
                            ))}

                            {/* Top Left Module Pill */}
                            <div className="hidden sm:flex absolute top-4 left-4 z-20 px-3.5 py-2 rounded-xl bg-white/95 border border-slate-200/80 backdrop-blur-md items-center gap-2.5 shadow-md">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                <div>
                                    <p className="text-[9px] uppercase font-bold tracking-wider text-slate-500">
                                        Live Module
                                    </p>
                                    <p className="text-xs font-bold text-slate-900">{heroSlides[currentSlide].badge}</p>
                                </div>
                            </div>

                            {/* Bottom Slide Caption */}
                            <div className="absolute bottom-4 left-4 right-20 z-20 px-4 py-3 rounded-xl bg-white/95 border border-slate-200/80 backdrop-blur-md shadow-md text-left hidden sm:block max-w-lg">
                                <h4 className="text-xs font-bold text-slate-900">{heroSlides[currentSlide].title}</h4>
                                <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                                    {heroSlides[currentSlide].subtitle}
                                </p>
                            </div>

                            {/* Prev / Next Navigation Buttons */}
                            <button
                                onClick={handlePrevSlide}
                                className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 border border-slate-200 text-slate-600 hover:text-white hover:bg-[#0F766E] hover:border-[#0F766E] flex items-center justify-center transition-all cursor-pointer shadow-md"
                                title="Previous Slide"
                                aria-label="Previous Slide"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>

                            <button
                                onClick={handleNextSlide}
                                className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 border border-slate-200 text-slate-600 hover:text-white hover:bg-[#0F766E] hover:border-[#0F766E] flex items-center justify-center transition-all cursor-pointer shadow-md"
                                title="Next Slide"
                                aria-label="Next Slide"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Mobile-Only Slide Caption Below Image */}
                        <div className="sm:hidden mt-2.5 px-2 text-left">
                            <p className="text-xs font-bold text-slate-900">{heroSlides[currentSlide].title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                {heroSlides[currentSlide].subtitle}
                            </p>
                        </div>

                        {/* Bottom Slide Indicator Tabs (8 Modules) */}
                        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 py-1">
                            {heroSlides.map((slide, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => setCurrentSlide(idx)}
                                    className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-2 shrink-0 border ${
                                        idx === currentSlide
                                            ? 'bg-teal-50 text-[#0F766E] border-teal-200'
                                            : 'bg-slate-50 text-slate-500 border-slate-200/70 hover:text-slate-800 hover:bg-slate-100'
                                    }`}
                                >
                                    <span
                                        className={`w-1.5 h-1.5 rounded-full ${
                                            idx === currentSlide ? 'bg-[#0F766E]' : 'bg-slate-300'
                                        }`}
                                    />
                                    <span>{slide.badge}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* ========================================================= */}
            {/* 3. LIVE METRICS / EDITORIAL IMPACT STRIP                  */}
            {/* ========================================================= */}
            <section id="metrics" className="relative z-10 border-y border-slate-200/80 bg-[#F6F8FB]">
                <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-14 py-12 sm:py-14">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-4 lg:gap-0 lg:divide-x divide-slate-200/80 bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                        {stats.map((s, idx) => (
                            <div
                                key={idx}
                                className="p-6 sm:p-7 hover:bg-teal-50/30 transition-colors"
                            >
                                <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">
                                    {s.label}
                                </p>
                                <h3 className={`text-3xl sm:text-[34px] font-extrabold tracking-tight mt-2 tabular-nums ${s.tone}`}>
                                    {s.value}
                                </h3>
                                <p className="text-[11.5px] text-slate-500 font-medium mt-1.5">{s.sub}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ========================================================= */}
            {/* 4. KEY FEATURES SECTION (STAGGERED VERTICAL TIMELINE)     */}
            {/* ========================================================= */}
            <section id="features" className="relative z-10 py-20 px-4 sm:px-8 lg:px-14 max-w-[1280px] mx-auto">
                <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-16">
                    <span className="ml-editorial-pill inline-block text-[10.5px] font-bold uppercase tracking-[0.12em] px-3.5 py-1.5 rounded-full mb-3">
                        Designed for Efficiency
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                        Everything you need for OJT management.
                    </h2>
                    <p className="text-slate-600 text-sm mt-2">
                        Built for universities, host companies, supervisors, and student interns.
                    </p>
                </div>

                {/* Vertical Timeline Container */}
                <div className="relative">
                    {/* Continuous Vertical Spine (Left edge on mobile, Center on lg+) */}
                    <div
                        className="pointer-events-none absolute top-4 bottom-4 left-4 lg:left-1/2 lg:-translate-x-1/2 w-[2px] bg-linear-to-b from-teal-300/80 via-[#0F766E]/45 to-indigo-300/80"
                        aria-hidden="true"
                    />

                    <div className="space-y-12 lg:space-y-16">
                        {features.map((f, idx) => {
                            const isReversed = idx % 2 === 1;
                            const isVisualLifted = idx === 0 || idx === 2;
                            return (
                                <div
                                    key={f.number}
                                    className={`relative grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-16 pl-12 lg:pl-0 ${f.cardAlignClass}`}
                                >
                                    {/* Center / Left Timeline Milestone Node */}
                                    <div className="absolute left-0 top-5 lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 z-20 flex items-center justify-center">
                                        <div className="relative flex items-center justify-center w-8 h-8 lg:w-11 lg:h-11 rounded-full bg-white border-2 border-teal-200 shadow-md">
                                            <span
                                                className={`w-6 h-6 lg:w-8 lg:h-8 rounded-full ${f.dotColor} text-white text-[10px] lg:text-xs font-extrabold flex items-center justify-center tabular-nums shadow-xs`}
                                            >
                                                {f.number}
                                            </span>
                                        </div>
                                        {/* Subtle horizontal connector stem on desktop */}
                                        <span
                                            aria-hidden="true"
                                            className={`hidden lg:block absolute top-1/2 -translate-y-1/2 h-[2px] w-7 bg-teal-300/80 ${
                                                isReversed ? 'right-full' : 'left-full'
                                            }`}
                                        />
                                    </div>

                                    {/* Visual Preview Card (Alternates Left / Right on Desktop) */}
                                    <div
                                        className={`${isReversed ? 'lg:order-2' : 'lg:order-1'} ${
                                            isVisualLifted ? 'lg:-mt-2' : 'lg:mt-6'
                                        }`}
                                    >
                                        <div className="rounded-3xl bg-white border border-slate-200/85 hover:border-teal-300 shadow-[0_2px_10px_rgba(16,24,40,0.05),0_14px_34px_-18px_rgba(15,118,110,0.2)] hover:shadow-xl transition-all duration-300 group overflow-hidden p-2.5 sm:p-3">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setActivePreview({
                                                        image: f.image,
                                                        title: f.title,
                                                        badge: f.badge,
                                                        desc: f.desc,
                                                    })
                                                }
                                                className="dark-preview-frame relative aspect-16/10 w-full rounded-2xl bg-[#F6F8FB] border border-slate-200/75 overflow-hidden text-left cursor-pointer block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                                                aria-label={`Inspect ${f.title} virtual preview`}
                                            >
                                                <img
                                                    src={f.image}
                                                    alt={`${f.title} — MentorLog virtual interface preview`}
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                                                />
                                                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-slate-200/80 text-[10px] font-bold text-[#0F766E] shadow-xs">
                                                    <span className={`w-1.5 h-1.5 rounded-full ${f.dotColor}`} />
                                                    <span>{f.badge}</span>
                                                </div>
                                                <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[10px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-xs">
                                                    <Maximize2 className="w-3 h-3" />
                                                    <span>Preview</span>
                                                </div>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Feature Details Card (Staggered Opposite Side on Desktop) */}
                                    <div
                                        className={`${isReversed ? 'lg:order-1 lg:text-right' : 'lg:order-2 lg:text-left'} ${f.offsetClass}`}
                                    >
                                        <div className="rounded-3xl bg-white border border-slate-200/85 hover:border-teal-300/90 p-6 sm:p-7 shadow-[0_1px_3px_rgba(16,24,40,0.04)] hover:shadow-md transition-all group">
                                            <div
                                                className={`flex items-center gap-3 mb-3.5 ${
                                                    isReversed ? 'lg:flex-row-reverse' : ''
                                                }`}
                                            >
                                                <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                                    {f.icon}
                                                </div>
                                                <div className="min-w-0">
                                                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#0F766E]">
                                                        Module {f.number} • {f.badge}
                                                    </span>
                                                    <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                                                        {f.title}
                                                    </h3>
                                                </div>
                                            </div>

                                            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-4">
                                                {f.desc}
                                            </p>

                                            {/* Quick Feature Highlight Pills */}
                                            <div
                                                className={`flex flex-wrap items-center gap-2 ${
                                                    isReversed ? 'lg:justify-end' : 'lg:justify-start'
                                                }`}
                                            >
                                                {f.highlights.map((tag) => (
                                                    <span
                                                        key={tag}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F6F8FB] border border-slate-200/80 text-[11px] font-semibold text-slate-700"
                                                    >
                                                        <CheckCircle2 className="w-3 h-3 text-[#0F766E] shrink-0" />
                                                        <span>{tag}</span>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* ========================================================= */}
            {/* 5. HOW IT WORKS (WORKFLOW)                                */}
            {/* ========================================================= */}
            <section id="workflow" className="relative z-10 py-20 px-4 sm:px-8 lg:px-14 bg-[#F6F8FB] border-y border-slate-200/80">
                <div className="max-w-[1280px] mx-auto">
                    <div className="text-center max-w-2xl mx-auto mb-12">
                        <span className="ml-editorial-pill inline-block text-[10.5px] font-bold uppercase tracking-[0.12em] px-3.5 py-1.5 rounded-full mb-3">
                            Simple Process
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                            How MentorLog Works
                        </h2>
                        <p className="text-slate-500 text-sm mt-2">
                            Follow four streamlined steps from portal registration to verified Form 48 &amp; OJT certification.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {workflowSteps.map((w, idx) => (
                            <div
                                key={idx}
                                className="rounded-2xl bg-white border border-slate-200/85 hover:border-teal-300 shadow-[0_1px_3px_rgba(16,24,40,0.04)] hover:shadow-md transition-all flex flex-col overflow-hidden group"
                            >
                                {/* Virtual Step UI Preview */}
                                <button
                                    type="button"
                                    onClick={() =>
                                        setActivePreview({
                                            image: w.image,
                                            title: `Step ${w.step} — ${w.title}`,
                                            badge: w.badge,
                                            desc: w.desc,
                                        })
                                    }
                                    className="dark-preview-frame relative aspect-16/10 w-full bg-white border-b border-slate-200/80 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                                    aria-label={`Inspect Step ${w.step} ${w.title} preview`}
                                >
                                    <img
                                        src={w.image}
                                        alt={`Step ${w.step}: ${w.title} — MentorLog workflow preview`}
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-cover object-center group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                                    />
                                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#0F766E] text-white text-[10px] font-extrabold tracking-wider tabular-nums shadow-xs">
                                        STEP {w.step}
                                    </span>
                                    <span className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-slate-900/75 text-white opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-xs">
                                        <Maximize2 className="w-3 h-3" />
                                    </span>
                                </button>

                                <div className="p-5 flex-1 flex flex-col justify-between">
                                    <div>
                                        <div className="flex items-center justify-between mb-3.5">
                                            <span className="text-2xl font-extrabold text-slate-300 group-hover:text-teal-200 transition-colors tabular-nums">
                                                {w.step}
                                            </span>
                                            <div className="p-2 rounded-xl bg-white border border-slate-200/80 shadow-2xs group-hover:border-teal-200 transition-colors">
                                                {w.icon}
                                            </div>
                                        </div>
                                        <h4 className="text-sm font-bold text-slate-900 mb-1.5">{w.title}</h4>
                                        <p className="text-xs text-slate-500 leading-relaxed">{w.desc}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ========================================================= */}
            {/* 6. STUDENT INTERN RATINGS & REVIEWS                       */}
            {/* ========================================================= */}
            <section id="reviews" className="relative z-10 py-20 px-4 sm:px-8 lg:px-14 max-w-[1280px] mx-auto">
                <div className="text-center max-w-2xl mx-auto mb-12">
                    <span className="ml-editorial-pill inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] px-3.5 py-1.5 rounded-full mb-3">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>Intern Feedback &amp; Ratings</span>
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                        Loved by Student Interns &amp; Mentors
                    </h2>
                    <p className="text-slate-500 text-sm mt-2">
                        Real feedback from students using MentorLog for daily DTR tracking, journal submissions, and supervisor reviews.
                    </p>
                </div>

                {/* Overall Rating Summary Card */}
                <div className="mb-10 max-w-4xl mx-auto bg-white border border-slate-200/85 rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
                    <div className="flex items-center gap-5">
                        <div className="text-center sm:text-left tabular-nums">
                            <span className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">4.9</span>
                            <span className="text-sm font-semibold text-slate-400"> / 5.0</span>
                        </div>
                        <div>
                            <div className="flex items-center gap-1 mb-1">
                                {[...Array(5)].map((_, i) => (
                                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                                ))}
                            </div>
                            <p className="text-xs font-bold text-slate-800">Overall Student Satisfaction Rating</p>
                            <p className="text-[11px] text-slate-600 font-medium">
                                Based on verified intern logbook entries &amp; attendance reviews
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                            <CheckCircle2 className="w-3.5 h-3.5" /> 100% Verified DTR
                        </span>
                        <span className="px-3 py-1.5 rounded-full bg-teal-50 text-[#0F766E] border border-teal-200/70">
                            Instant Form 48 Export
                        </span>
                        <span className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                            24/7 Portal Access
                        </span>
                    </div>
                </div>

                {/* Ratings Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {reviews.map((r, idx) => (
                        <div
                            key={idx}
                            className="p-6 rounded-2xl bg-white border border-slate-200/80 hover:border-teal-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:shadow-md transition-all flex flex-col justify-between relative"
                        >
                            <Quote className="absolute top-5 right-5 w-7 h-7 text-slate-100 pointer-events-none" />

                            <div>
                                <div className="flex items-center gap-1 mb-3.5">
                                    {[...Array(r.rating)].map((_, i) => (
                                        <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                                    ))}
                                </div>
                                <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-6 italic">
                                    &ldquo;{r.content}&rdquo;
                                </p>
                            </div>

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] font-bold text-xs flex items-center justify-center shrink-0">
                                        {r.avatar}
                                    </div>
                                    <div className="min-w-0">
                                        <h5 className="text-xs font-bold text-slate-900 truncate">{r.name}</h5>
                                        <p className="text-[11px] text-slate-600 truncate">{r.role}</p>
                                    </div>
                                </div>
                                <span className="text-[10px] font-semibold text-[#0F766E] bg-teal-50 px-2.5 py-1 rounded-full shrink-0">
                                    {r.tag}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* ========================================================= */}
            {/* 7. CALL TO ACTION BANNER                                  */}
            {/* ========================================================= */}
            <section className="relative z-10 py-16 px-4 sm:px-8 lg:px-14 max-w-[1280px] mx-auto">
                <div className="relative rounded-3xl bg-[#115E59] p-10 sm:p-14 text-center overflow-hidden shadow-xl shadow-teal-900/15">
                    <div className="absolute -top-24 -right-24 w-72 h-72 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                    <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-teal-300/20 rounded-full blur-2xl pointer-events-none" />

                    <div className="relative z-10 max-w-2xl mx-auto">
                        <h3 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight mb-3">
                            Ready to Upgrade Your Internship Program?
                        </h3>
                        <p className="text-teal-100 text-sm sm:text-base font-medium mb-8">
                            Join student interns and administrators using MentorLog to track DTRs, weekly journals, and OJT milestones seamlessly.
                        </p>
                        <div className="flex flex-col items-center gap-3">
                            <Link
                                to="/register"
                                className="px-8 py-3.5 rounded-full bg-white hover:bg-teal-50 text-[#115E59] font-bold text-sm transition-all shadow-sm inline-flex items-center gap-2"
                            >
                                <span>Get Started Free</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                            <p className="text-xs text-teal-100 font-medium">
                                Already have an account?{' '}
                                <Link
                                    to="/login"
                                    className="text-white font-bold underline underline-offset-4 hover:text-teal-50 transition-colors"
                                >
                                    Sign in here
                                </Link>
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* ========================================================= */}
            {/* 8. FOOTER                                                 */}
            {/* ========================================================= */}
            <Footer />
            <LandingAssistantWidget />

            {/* Virtual UI Image Lightbox Modal */}
            {activePreview && (
                <div
                    className="fixed inset-0 z-100 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
                    onClick={() => setActivePreview(null)}
                    role="dialog"
                    aria-modal="true"
                    aria-label={activePreview.title}
                >
                    <div
                        className="relative max-w-4xl w-full bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-[#F6F8FB]">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[10px] font-bold shrink-0">
                                    {activePreview.badge}
                                </span>
                                <h3 className="text-sm font-bold text-slate-900 truncate">{activePreview.title}</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActivePreview(null)}
                                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                aria-label="Close preview"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="bg-[#F6F8FB] p-3 sm:p-5">
                            <img
                                src={activePreview.image}
                                alt={activePreview.title}
                                className="w-full h-auto max-h-[70vh] object-contain rounded-2xl border border-slate-200/80 shadow-xs"
                            />
                        </div>
                        <div className="px-5 py-3.5 bg-white border-t border-slate-100 flex items-center justify-between gap-4">
                            <p className="text-xs text-slate-600 leading-relaxed">{activePreview.desc}</p>
                            <button
                                type="button"
                                onClick={() => setActivePreview(null)}
                                className="px-4 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LandingPage;
