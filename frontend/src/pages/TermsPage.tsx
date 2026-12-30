import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    FileText,
    Clock,
    BookOpen,
    ShieldAlert,
    Award,
    Scale,
    Mail,
} from 'lucide-react';
import mentorLogLogo from '../assets/mentorlogOption.png';
import Footer from '../components/Footer';
import { FloatingOjtBackground } from '../components/ui/FloatingOjtBackground';
import { ThemeToggle } from '../components/ui/ThemeToggle';

const TermsPage: React.FC = () => {
    const navigate = useNavigate();

    const clauses = [
        {
            icon: <Clock className="w-5 h-5 text-[#0F766E]" />,
            title: '1. Accurate Attendance & DTR Logging',
            body: 'Student interns must log authentic daily clock-in, break, and clock-out entries corresponding to actual hours worked at their assigned host training establishment. Falsifying timestamps, sharing credentials, or attempting to circumvent shift rules violates institutional academic integrity policies.',
        },
        {
            icon: <BookOpen className="w-5 h-5 text-[#0F766E]" />,
            title: '2. Accomplishment Journals & Compliance Files',
            body: 'Daily work logs, weekly narrative journals, and uploaded OJT documents (MOA, waivers, medical clearances, and task deliverables) must be truthful, original, and free of malicious code. All submissions remain subject to audit and approval by OJT coordinators and host supervisors.',
        },
        {
            icon: <ShieldAlert className="w-5 h-5 text-[#0F766E]" />,
            title: '3. Account Security & Acceptable Use',
            body: 'Each user is responsible for safeguarding their login password, OTP verification codes, and administrator reference codes. Automated scraping, brute-force requests, or unauthorized attempts to access another user’s internship records are strictly prohibited and logged in the system audit trail.',
        },
        {
            icon: <Award className="w-5 h-5 text-[#0F766E]" />,
            title: '4. Official Certificates & Supervisor Sign-Offs',
            body: 'Form 48 DTR exports, digital supervisor sign-offs, Final Grade Sheets, and Certificates of Completion generated through MentorLog reflect records verified by authorized program coordinators. Institutions retain final authority over academic OJT credit conferral.',
        },
        {
            icon: <Scale className="w-5 h-5 text-[#0F766E]" />,
            title: '5. Service Availability & Updates',
            body: 'MentorLog is maintained continuously for academic OJT tracking. Scheduled maintenance, feature upgrades, or security improvements may occasionally update these terms. Continued use of the portal constitutes acceptance of the current version.',
        },
    ];

    return (
        <div className="min-h-screen bg-[#F6F8FB] text-slate-800 font-sans relative flex flex-col">
            <FloatingOjtBackground />

            <header className="w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
                <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors text-xs font-semibold cursor-pointer bg-[#F6F8FB] hover:bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-200/80"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back</span>
                    </button>

                    <Link to="/" className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-[#F0FDFA] border border-teal-100 flex items-center justify-center">
                            <img src={mentorLogLogo} alt="MentorLog Logo" className="w-4.5 h-4.5 object-contain" />
                        </div>
                        <span className="text-base font-black tracking-tight text-[#0F766E]">
                            MENTOR<span className="text-slate-900">LOG</span>
                        </span>
                    </Link>

                    <div className="flex items-center gap-2">
                        <ThemeToggle variant="switch" />
                        <Link
                            to="/privacy"
                            className="hidden sm:inline-flex text-xs font-semibold text-[#0F766E] hover:underline px-2 py-1"
                        >
                            Privacy
                        </Link>
                    </div>
                </div>
            </header>

            <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-14">
                <div className="ml-page-enter bg-white border border-slate-200/85 rounded-3xl p-6 sm:p-10 shadow-[0_1px_3px_rgba(16,24,40,0.04),0_12px_32px_-12px_rgba(15,23,42,0.08)]">
                    <div className="flex flex-wrap items-center gap-2 mb-4">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F0FDFA] border border-teal-200/80 text-[#0F766E] text-[11px] font-bold uppercase tracking-wider">
                            <FileText className="w-3.5 h-3.5" />
                            Institutional Agreement
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                            Effective: January 2026
                        </span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-3">
                        Terms &amp; Conditions
                    </h1>
                    <p className="text-sm text-slate-600 leading-relaxed mb-8">
                        Welcome to MentorLog OJT Platform. By creating an account or accessing the student, administrator, or supervisor sign-off portals, you agree to comply with the following operational terms.
                    </p>

                    <div className="space-y-4">
                        {clauses.map((clause) => (
                            <section
                                key={clause.title}
                                className="p-5 rounded-2xl bg-[#F6F8FB] border border-slate-200/80"
                            >
                                <div className="flex items-center gap-2.5 mb-2">
                                    <div className="w-8 h-8 rounded-xl bg-white border border-teal-100 flex items-center justify-center shrink-0">
                                        {clause.icon}
                                    </div>
                                    <h2 className="text-base font-bold text-slate-900">{clause.title}</h2>
                                </div>
                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                    {clause.body}
                                </p>
                            </section>
                        ))}
                    </div>

                    <div className="mt-8 pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5 text-xs text-slate-600">
                            <Mail className="w-4 h-4 text-[#0F766E] shrink-0" />
                            <span>
                                Need clarification? Reach{' '}
                                <a href="mailto:support@mentorlog.edu" className="text-[#0F766E] font-semibold hover:underline">
                                    support@mentorlog.edu
                                </a>
                            </span>
                        </div>
                        <div className="flex items-center gap-3">
                            <Link
                                to="/privacy"
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                            >
                                Read Privacy Policy
                            </Link>
                            <Link
                                to="/register"
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#134E4A] transition-colors"
                            >
                                Create Account
                            </Link>
                        </div>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
};

export default TermsPage;
