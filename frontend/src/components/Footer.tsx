import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Mail, ShieldCheck, FileText, Info, X, CheckCircle2, Lock, Sparkles, UserCheck } from 'lucide-react';
import mentorLogLogo from '../assets/mentorlogOption.png';

interface FeatureModalInfo {
    title: string;
    description: string;
    targetRoute: {
        student: string;
        admin: string;
    };
    icon: React.ReactNode;
}

const Footer: React.FC = () => {
    const navigate = useNavigate();
    const [activeModal, setActiveModal] = useState<'terms' | 'privacy' | 'about' | null>(null);
    const [featureInfo, setFeatureInfo] = useState<FeatureModalInfo | null>(null);

    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    const isLoggedIn = Boolean(token && role);

    const handleFeatureClick = (info: FeatureModalInfo) => {
        if (isLoggedIn) {
            if (role === 'student') {
                navigate(info.targetRoute.student);
            } else if (role === 'admin') {
                navigate(info.targetRoute.admin);
            } else {
                navigate('/login');
            }
        } else {
            setFeatureInfo(info);
        }
    };

    return (
        <>
            <footer className="w-full bg-white text-slate-600 border-t border-slate-200/80 font-sans pt-14 pb-8 px-6 sm:px-10 lg:px-16 relative z-30 select-none">
                <div className="max-w-[1240px] mx-auto space-y-10">
                    {/* Top Content Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                        {/* Brand & Description Column */}
                        <div className="lg:col-span-5 space-y-4">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-[#F0FDFA] border border-teal-100 flex items-center justify-center">
                                    <img src={mentorLogLogo} alt="MentorLog" className="w-5 h-5 object-contain" />
                                </div>
                                <span className="text-xl font-black text-[#0F766E] tracking-tight">
                                    MENTOR<span className="text-slate-900">LOG</span>
                                </span>
                            </div>

                            <p className="text-xs text-slate-500 font-medium leading-relaxed max-w-md">
                                Transparent internship tracking, automated daily time records (DTR), accomplishment log management, and intern progress tracking for{' '}
                                <strong className="text-slate-800 font-semibold">OJT Programs, Supervisors, &amp; Universities.</strong>
                            </p>

                            {/* Social & Contact Circular Buttons */}
                            <div className="flex items-center gap-2.5 pt-1">
                                <button
                                    onClick={() => setActiveModal('about')}
                                    className="w-9 h-9 rounded-xl bg-[#F6F8FB] border border-slate-200/80 hover:border-teal-300 hover:bg-[#F0FDFA] text-slate-500 hover:text-[#0F766E] flex items-center justify-center transition-all cursor-pointer"
                                    title="About MentorLog OJT"
                                >
                                    <Globe className="w-4 h-4" />
                                </button>
                                <a
                                    href="mailto:support@mentorlog.edu"
                                    className="w-9 h-9 rounded-xl bg-[#F6F8FB] border border-slate-200/80 hover:border-teal-300 hover:bg-[#F0FDFA] text-slate-500 hover:text-[#0F766E] flex items-center justify-center transition-all cursor-pointer"
                                    title="Contact Email Support"
                                >
                                    <Mail className="w-4 h-4" />
                                </a>
                            </div>
                        </div>

                        {/* Navigation Columns */}
                        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-8 text-xs">
                            {/* Column 1: PLATFORM FEATURES */}
                            <div className="space-y-3">
                                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                                    Platform Features
                                </h4>
                                <ul className="space-y-2.5 text-slate-500 font-medium">
                                    <li>
                                        <button
                                            onClick={() =>
                                                handleFeatureClick({
                                                    title: 'Task Management Directive',
                                                    description:
                                                        'View, organize, and complete assigned OJT tasks with real-time status updates and attachment submissions.',
                                                    targetRoute: { student: '/tasks', admin: '/manage-tasks' },
                                                    icon: <CheckCircle2 className="w-5 h-5 text-[#0F766E]" />,
                                                })
                                            }
                                            className="hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                                        >
                                            Task Management
                                        </button>
                                    </li>
                                    <li>
                                        <button
                                            onClick={() =>
                                                handleFeatureClick({
                                                    title: 'DTR & Attendance Log',
                                                    description:
                                                        'Automated daily clock-in/out records with hour computation and printable DTR report export.',
                                                    targetRoute: { student: '/student-dashboard', admin: '/manage-attendance' },
                                                    icon: <UserCheck className="w-5 h-5 text-[#0F766E]" />,
                                                })
                                            }
                                            className="hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                                        >
                                            DTR &amp; Attendance Log
                                        </button>
                                    </li>
                                    <li>
                                        <button
                                            onClick={() =>
                                                handleFeatureClick({
                                                    title: 'Progress Tracker',
                                                    description:
                                                        'Monitor total rendered OJT hours, verified accomplishments, and remaining quota required by your university.',
                                                    targetRoute: { student: '/student-dashboard', admin: '/admin-dashboard' },
                                                    icon: <Sparkles className="w-5 h-5 text-[#0F766E]" />,
                                                })
                                            }
                                            className="hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                                        >
                                            Progress Tracker
                                        </button>
                                    </li>
                                    <li>
                                        <button
                                            onClick={() =>
                                                handleFeatureClick({
                                                    title: 'Document Submissions',
                                                    description:
                                                        'Upload and archive weekly logbooks, accomplishment reports, and internship paper submissions.',
                                                    targetRoute: { student: '/submissions', admin: '/admin/manage-submissions' },
                                                    icon: <FileText className="w-5 h-5 text-[#0F766E]" />,
                                                })
                                            }
                                            className="hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                                        >
                                            Document Submissions
                                        </button>
                                    </li>
                                </ul>
                            </div>

                            {/* Column 2: INTERN SERVICES */}
                            <div className="space-y-3">
                                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                                    Intern Services
                                </h4>
                                <ul className="space-y-2.5 text-slate-500 font-medium">
                                    <li>
                                        <button
                                            onClick={() =>
                                                handleFeatureClick({
                                                    title: 'Student Portal Dashboard',
                                                    description:
                                                        'Central command center for student interns to clock in, view announcements, and track progress.',
                                                    targetRoute: { student: '/student-dashboard', admin: '/admin-dashboard' },
                                                    icon: <UserCheck className="w-5 h-5 text-sky-600" />,
                                                })
                                            }
                                            className="hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                                        >
                                            Student Dashboard
                                        </button>
                                    </li>
                                    <li>
                                        <button
                                            onClick={() =>
                                                handleFeatureClick({
                                                    title: 'Intern Q&A & Support Desk',
                                                    description:
                                                        'Direct 1-on-1 thread communication desk to send inquiries to your OJT advisor or company supervisor.',
                                                    targetRoute: { student: '/StudentAsk', admin: '/admin/ask-question' },
                                                    icon: <Info className="w-5 h-5 text-sky-600" />,
                                                })
                                            }
                                            className="hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                                        >
                                            Intern Q&amp;A &amp; Support
                                        </button>
                                    </li>
                                    <li>
                                        <button
                                            onClick={() =>
                                                handleFeatureClick({
                                                    title: 'Feedback & Ratings',
                                                    description:
                                                        'Share feedback regarding your internship deployment, company environment, and mentor guidance.',
                                                    targetRoute: { student: '/submit-feedback', admin: '/manage-feedback' },
                                                    icon: <Sparkles className="w-5 h-5 text-sky-600" />,
                                                })
                                            }
                                            className="hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                                        >
                                            Feedback &amp; Ratings
                                        </button>
                                    </li>
                                    <li>
                                        <button
                                            onClick={() =>
                                                handleFeatureClick({
                                                    title: 'Weekly Activity Reports',
                                                    description:
                                                        'Compile and summarize weekly OJT accomplishments for advisor verification.',
                                                    targetRoute: { student: '/weekly-journal', admin: '/weekly-reports' },
                                                    icon: <FileText className="w-5 h-5 text-sky-600" />,
                                                })
                                            }
                                            className="hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                                        >
                                            Weekly Activity Reports
                                        </button>
                                    </li>
                                </ul>
                            </div>

                            {/* Column 3: MENTORLOG */}
                            <div className="space-y-3">
                                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                                    MentorLog
                                </h4>
                                <ul className="space-y-2.5 text-slate-500 font-medium">
                                    <li>
                                        <button
                                            onClick={() => setActiveModal('about')}
                                            className="hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                                        >
                                            About MentorLog OJT
                                        </button>
                                    </li>
                                    <li>
                                        <a href="mailto:support@mentorlog.edu" className="hover:text-[#0F766E] transition-colors">
                                            Office &amp; Contact Info
                                        </a>
                                    </li>
                                    <li>
                                        <Link
                                            to="/terms"
                                            className="hover:text-[#0F766E] transition-colors text-left"
                                        >
                                            Terms &amp; Conditions
                                        </Link>
                                    </li>
                                    <li>
                                        <Link
                                            to="/privacy"
                                            className="hover:text-[#0F766E] transition-colors text-left"
                                        >
                                            Privacy Policy
                                        </Link>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Line Divider */}
                    <div className="border-t border-slate-100 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-600 font-medium">
                        <div className="space-y-1 text-center sm:text-left">
                            <p>© 2026 MentorLog OJT Platform. All rights reserved.</p>
                            <p className="flex items-center justify-center sm:justify-start gap-1.5 text-slate-600 font-medium">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                                Engineered &amp; Maintained by <strong className="text-slate-800 font-semibold">MentorLog Solutions</strong>
                            </p>
                        </div>

                        <div className="flex items-center gap-6 text-slate-600 font-semibold">
                            <Link
                                to="/terms"
                                className="hover:text-[#0F766E] transition-colors"
                            >
                                Terms
                            </Link>
                            <Link
                                to="/privacy"
                                className="hover:text-[#0F766E] transition-colors"
                            >
                                Privacy
                            </Link>
                        </div>
                    </div>
                </div>
            </footer>

            {/* FEATURE INFORMATION MODAL */}
            {featureInfo && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <div role="dialog" aria-modal="true" className="ml-modal-enter bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
                        <button
                            onClick={() => setFeatureInfo(null)}
                            className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2.5 bg-[#F0FDFA] rounded-xl border border-teal-100">
                                {featureInfo.icon}
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">{featureInfo.title}</h3>
                                <span className="text-[10px] font-semibold text-[#0F766E] bg-[#F0FDFA] px-2 py-0.5 rounded-full">
                                    Feature Overview
                                </span>
                            </div>
                        </div>

                        <p className="text-slate-600 text-xs leading-relaxed mb-5">
                            {featureInfo.description}
                        </p>

                        <div className="p-3 bg-[#F6F8FB] rounded-xl border border-slate-200/80 text-[11px] text-slate-500 mb-5 flex items-center gap-2">
                            <Lock className="w-4 h-4 text-[#0F766E] shrink-0" />
                            <span>Sign in to your student or mentor portal account to access live data.</span>
                        </div>

                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setFeatureInfo(null)}
                                className="w-1/2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                            >
                                Close
                            </button>
                            <button
                                onClick={() => {
                                    setFeatureInfo(null);
                                    navigate('/login');
                                }}
                                className="w-1/2 py-2.5 bg-[#0F766E] hover:bg-[#134E4A] text-white rounded-xl font-semibold text-xs transition-all cursor-pointer shadow-xs"
                            >
                                Sign In →
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* POLICY / TERMS / ABOUT MODALS */}
            {activeModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[85vh] overflow-y-auto">
                        <button
                            onClick={() => setActiveModal(null)}
                            className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        {activeModal === 'terms' && (
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 text-[#0F766E]">
                                    <FileText className="w-6 h-6" />
                                    <h3 className="text-lg font-bold text-slate-900">Terms &amp; Conditions</h3>
                                </div>
                                <p className="text-slate-500 text-xs leading-relaxed">
                                    Welcome to <strong className="text-slate-800">MentorLog OJT Platform</strong>. By registering or using our system, student interns, supervisors, and administrators agree to abide by the following terms:
                                </p>
                                <div className="space-y-2.5 text-xs">
                                    <div className="p-3.5 bg-[#F6F8FB] rounded-xl border border-slate-200/80">
                                        <h4 className="font-bold text-slate-900 mb-1">1. Accurate Attendance Logging</h4>
                                        <p className="text-slate-500 text-[11px]">Interns must record authentic clock-in and clock-out entries. Falsification of daily time records (DTR) is strictly prohibited.</p>
                                    </div>
                                    <div className="p-3.5 bg-[#F6F8FB] rounded-xl border border-slate-200/80">
                                        <h4 className="font-bold text-slate-900 mb-1">2. Accomplishment Journals</h4>
                                        <p className="text-slate-500 text-[11px]">Daily and weekly logbook entries should accurately reflect tasks rendered during official OJT hours.</p>
                                    </div>
                                    <div className="p-3.5 bg-[#F6F8FB] rounded-xl border border-slate-200/80">
                                        <h4 className="font-bold text-slate-900 mb-1">3. Institutional Compliance</h4>
                                        <p className="text-slate-500 text-[11px]">All submissions are subject to audit and verification by designated academic advisors and company supervisors.</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setActiveModal(null)}
                                    className="w-full mt-3 bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-2.5 rounded-xl transition-all cursor-pointer text-xs"
                                >
                                    I Understand &amp; Agree
                                </button>
                            </div>
                        )}

                        {activeModal === 'privacy' && (
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 text-[#0F766E]">
                                    <ShieldCheck className="w-6 h-6" />
                                    <h3 className="text-lg font-bold text-slate-900">Privacy Policy</h3>
                                </div>
                                <p className="text-slate-500 text-xs leading-relaxed">
                                    MentorLog is committed to safeguarding student data and institutional records under strict data protection protocols:
                                </p>
                                <div className="space-y-2.5 text-xs">
                                    <div className="p-3.5 bg-[#F6F8FB] rounded-xl border border-slate-200/80">
                                        <h4 className="font-bold text-slate-900 mb-1">Password &amp; Credential Security</h4>
                                        <p className="text-slate-500 text-[11px]">Passwords are stored using industry-standard bcrypt salt hashing. OTP verifications use secure keys.</p>
                                    </div>
                                    <div className="p-3.5 bg-[#F6F8FB] rounded-xl border border-slate-200/80">
                                        <h4 className="font-bold text-slate-900 mb-1">DTR &amp; Document Privacy</h4>
                                        <p className="text-slate-500 text-[11px]">Submitted accomplishment reports and attendance logs are accessible only to verified student owners and authorized administrators.</p>
                                    </div>
                                    <div className="p-3.5 bg-[#F6F8FB] rounded-xl border border-slate-200/80">
                                        <h4 className="font-bold text-slate-900 mb-1">No Third-Party Sales</h4>
                                        <p className="text-slate-500 text-[11px]">Student personal details and institutional records are never shared or sold to third parties.</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setActiveModal(null)}
                                    className="w-full mt-3 bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-2.5 rounded-xl transition-all cursor-pointer text-xs"
                                >
                                    Close Privacy Policy
                                </button>
                            </div>
                        )}

                        {activeModal === 'about' && (
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 text-[#0F766E]">
                                    <Info className="w-6 h-6" />
                                    <h3 className="text-lg font-bold text-slate-900">About MentorLog OJT</h3>
                                </div>
                                <p className="text-slate-600 text-xs leading-relaxed">
                                    <strong className="text-slate-900 font-semibold">MentorLog</strong> is an all-in-one digital internship management system engineered to streamline Daily Time Records (DTR), accomplishment journal tracking, and advisor oversight.
                                </p>
                                <div className="p-4 bg-[#F6F8FB] rounded-xl border border-slate-200/80 space-y-2 text-xs">
                                    <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                                        <span className="text-slate-500">Platform Version</span>
                                        <strong className="text-[#0F766E] font-semibold">v1.0.0 (Production)</strong>
                                    </div>
                                    <div className="flex items-center justify-between border-b border-slate-200/70 pb-2 pt-1">
                                        <span className="text-slate-500">Engineered By</span>
                                        <strong className="text-slate-900 font-semibold">MentorLog Solutions</strong>
                                    </div>
                                    <div className="flex items-center justify-between pt-1">
                                        <span className="text-slate-500">Support Contact</span>
                                        <strong className="text-slate-700 font-semibold">support@mentorlog.edu</strong>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setActiveModal(null)}
                                    className="w-full mt-3 bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-2.5 rounded-xl transition-all cursor-pointer text-xs"
                                >
                                    Close
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
};

export default Footer;
