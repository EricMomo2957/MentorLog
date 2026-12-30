import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    ShieldCheck,
    Lock,
    Database,
    FileCheck2,
    Cookie,
    UserCheck,
    Mail,
} from 'lucide-react';
import mentorLogLogo from '../assets/mentorlogOption.png';
import Footer from '../components/Footer';
import { FloatingOjtBackground } from '../components/ui/FloatingOjtBackground';
import { ThemeToggle } from '../components/ui/ThemeToggle';

const PrivacyPolicyPage: React.FC = () => {
    const navigate = useNavigate();

    const sections = [
        {
            icon: <Database className="w-5 h-5 text-[#0F766E]" />,
            title: '1. Information We Collect',
            body: 'MentorLog collects only the academic and internship information required to operate your university OJT program: full name, institutional email address, student ID, degree program, school/company placement details, Daily Time Records (DTR), weekly accomplishment journals, uploaded compliance files (such as MOA, waivers, and medical certificates), and security session logs.',
        },
        {
            icon: <Lock className="w-5 h-5 text-[#0F766E]" />,
            title: '2. Credential & Data Security',
            body: 'All account passwords are protected using one-way bcrypt cryptographic hashing and are never stored in plain text. Authenticated API calls use signed JSON Web Tokens (JWT) over HTTPS/TLS encryption, strict role-based access control (Student vs. Admin), and automated brute-force rate limiting.',
        },
        {
            icon: <FileCheck2 className="w-5 h-5 text-[#0F766E]" />,
            title: '3. DTR, Journal & Document Confidentiality',
            body: 'Attendance sheets, accomplishment journals, evaluations, and uploaded compliance documents are visible strictly to the owning student intern, their authorized academic OJT coordinator/administrator, and—when explicitly shared via a time-limited sign-off link—their designated host company supervisor.',
        },
        {
            icon: <Cookie className="w-5 h-5 text-[#0F766E]" />,
            title: '4. Cookies & Local Storage',
            body: 'MentorLog uses essential browser storage to keep you signed in, remember your Light/Dark appearance preference, and support offline PWA caching. Optional, anonymized aggregate page-view counts are recorded only if you choose "Accept All" in the privacy banner. You can change your preference anytime.',
        },
        {
            icon: <UserCheck className="w-5 h-5 text-[#0F766E]" />,
            title: '5. Zero Third-Party Data Sales & Student Rights',
            body: 'We never sell, rent, or trade student personal data or institutional OJT records to advertisers or third parties. Students and coordinators may request profile updates, data export (via official Form 48 DTR and Clearance Pack PDFs), or account deactivation through their institutional administrator.',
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
                            to="/terms"
                            className="hidden sm:inline-flex text-xs font-semibold text-[#0F766E] hover:underline px-2 py-1"
                        >
                            Terms
                        </Link>
                    </div>
                </div>
            </header>

            <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-14">
                <div className="ml-page-enter bg-white border border-slate-200/85 rounded-3xl p-6 sm:p-10 shadow-[0_1px_3px_rgba(16,24,40,0.04),0_12px_32px_-12px_rgba(15,23,42,0.08)]">
                    <div className="flex flex-wrap items-center gap-2 mb-4">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F0FDFA] border border-teal-200/80 text-[#0F766E] text-[11px] font-bold uppercase tracking-wider">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Data Protection &amp; Privacy
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                            Effective: January 2026
                        </span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-3">
                        Privacy Policy
                    </h1>
                    <p className="text-sm text-slate-600 leading-relaxed mb-8">
                        MentorLog OJT Platform is committed to protecting the personal data, attendance logs, and academic records of student interns, university coordinators, and host company supervisors.
                    </p>

                    <div className="space-y-4">
                        {sections.map((section) => (
                            <section
                                key={section.title}
                                className="p-5 rounded-2xl bg-[#F6F8FB] border border-slate-200/80"
                            >
                                <div className="flex items-center gap-2.5 mb-2">
                                    <div className="w-8 h-8 rounded-xl bg-white border border-teal-100 flex items-center justify-center shrink-0">
                                        {section.icon}
                                    </div>
                                    <h2 className="text-base font-bold text-slate-900">{section.title}</h2>
                                </div>
                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                    {section.body}
                                </p>
                            </section>
                        ))}
                    </div>

                    <div className="mt-8 pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5 text-xs text-slate-600">
                            <Mail className="w-4 h-4 text-[#0F766E] shrink-0" />
                            <span>
                                Privacy questions? Contact{' '}
                                <a href="mailto:support@mentorlog.edu" className="text-[#0F766E] font-semibold hover:underline">
                                    support@mentorlog.edu
                                </a>
                            </span>
                        </div>
                        <div className="flex items-center gap-3">
                            <Link
                                to="/terms"
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                            >
                                Read Terms &amp; Conditions
                            </Link>
                            <Link
                                to="/register"
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#134E4A] transition-colors"
                            >
                                Return to Portal
                            </Link>
                        </div>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
};

export default PrivacyPolicyPage;
