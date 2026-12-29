import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ShieldCheck,
    GraduationCap,
    ArrowRight,
    X,
    LogIn,
    UserPlus,
    HelpCircle
} from 'lucide-react';
import portalAdminImg from '../assets/portal_admin.jpg';
import portalStudentImg from '../assets/portal_student.jpg';

interface PortalCardSelectorProps {
    className?: string;
    onSelectRole?: (role: 'admin' | 'student') => void;
}

export const PortalCardSelector: React.FC<PortalCardSelectorProps> = ({
    className = '',
    onSelectRole
}) => {
    const navigate = useNavigate();
    const [selectedRole, setSelectedRole] = useState<'admin' | 'student' | null>(null);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setSelectedRole(null);
            }
        };
        if (selectedRole) {
            window.addEventListener('keydown', handleKeyDown);
        }
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedRole]);

    const handleCardClick = (role: 'admin' | 'student') => {
        if (onSelectRole) {
            onSelectRole(role);
            return;
        }
        setSelectedRole(role);
    };

    const handleGoToLogin = () => {
        if (!selectedRole) return;
        navigate(`/login?role=${selectedRole}`);
    };

    const handleGoToRegister = () => {
        if (!selectedRole) return;
        navigate(`/register?role=${selectedRole}`);
    };

    const roleInfo =
        selectedRole === 'admin'
            ? {
                  title: 'Admin / Staff Portal',
                  badge: 'Authorized Personnel Only',
                  badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
                  iconBg: 'bg-indigo-50 border-indigo-100',
                  icon: <ShieldCheck className="w-7 h-7 text-indigo-600" />,
                  accentColor: 'text-indigo-600',
              }
            : {
                  title: 'Student Intern Portal',
                  badge: 'Open to All Students',
                  badgeColor: 'bg-[#F0FDFA] text-[#0F766E] border-teal-200/80',
                  iconBg: 'bg-[#F0FDFA] border-teal-100',
                  icon: <GraduationCap className="w-7 h-7 text-[#0F766E]" />,
                  accentColor: 'text-[#0F766E]',
              };

    return (
        <>
            {/* ROLE CARDS SELECTION */}
            <div className={`ml-stagger-grid w-full max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 px-4 ${className}`}>
                {/* 1. Admin / Staff Card */}
                <div
                    onClick={() => handleCardClick('admin')}
                    className="bg-white border border-slate-200/85 hover:border-indigo-300 rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(16,24,40,0.04),0_8px_24px_-8px_rgba(15,23,42,0.06)] hover:shadow-[0_14px_34px_-10px_rgba(79,70,229,0.16)] flex flex-col items-center text-center transition-all duration-200 hover:-translate-y-1 group cursor-pointer"
                >
                    {/* Virtual Admin Portal Preview */}
                    <div className="dark-preview-frame relative w-full aspect-16/10 bg-[#F6F8FB] border-b border-slate-200/80 overflow-hidden">
                        <img
                            src={portalAdminImg}
                            alt="MentorLog Admin / Staff Portal virtual interface preview"
                            decoding="async"
                            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                        />
                        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-indigo-200/80 text-indigo-700 text-[10px] font-bold shadow-xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                            <span>Admin Preview</span>
                        </span>
                    </div>

                    <div className="px-7 pb-7 pt-0 flex flex-col items-center flex-1 w-full">
                        <div className="-mt-7 relative z-10 w-14 h-14 bg-white border border-indigo-100 rounded-2xl shadow-sm flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                            <div className="w-11 h-11 bg-indigo-50 rounded-xl flex items-center justify-center">
                                <ShieldCheck className="w-6 h-6 text-indigo-600" />
                            </div>
                        </div>

                        <span className="bg-indigo-50 text-indigo-700 text-[11px] font-semibold px-3.5 py-1 rounded-full mb-3 border border-indigo-200/70">
                            Authorized Personnel Only
                        </span>

                        <h3 className="text-xl font-bold text-slate-900 tracking-tight mb-2">
                            Admin / Staff Portal
                        </h3>
                        <p className="text-xs text-slate-500 leading-relaxed mb-6 max-w-xs flex-1">
                            Manage student interns, approve attendance logs, sign off weekly journals, and review evaluations.
                        </p>

                        <button
                            type="button"
                            className="w-full bg-[#F6F8FB] group-hover:bg-indigo-600 border border-slate-200 group-hover:border-indigo-600 text-slate-800 group-hover:text-white font-semibold py-3 px-5 rounded-xl flex items-center justify-center gap-2 transition-all text-xs cursor-pointer pointer-events-none"
                        >
                            <span>Access Admin Portal</span>
                            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                        </button>
                    </div>
                </div>

                {/* 2. Student Portal Card */}
                <div
                    onClick={() => handleCardClick('student')}
                    className="bg-white border border-slate-200/85 hover:border-teal-300 rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(16,24,40,0.04),0_8px_24px_-8px_rgba(15,23,42,0.06)] hover:shadow-[0_14px_34px_-10px_rgba(15,118,110,0.18)] flex flex-col items-center text-center transition-all duration-200 hover:-translate-y-1 group cursor-pointer"
                >
                    {/* Virtual Student Portal Preview */}
                    <div className="dark-preview-frame relative w-full aspect-16/10 bg-[#F6F8FB] border-b border-slate-200/80 overflow-hidden">
                        <img
                            src={portalStudentImg}
                            alt="MentorLog Student Intern Portal virtual interface preview"
                            decoding="async"
                            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                        />
                        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-teal-200/80 text-[#0F766E] text-[10px] font-bold shadow-xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0F766E]" />
                            <span>Intern Preview</span>
                        </span>
                    </div>

                    <div className="px-7 pb-7 pt-0 flex flex-col items-center flex-1 w-full">
                        <div className="-mt-7 relative z-10 w-14 h-14 bg-white border border-teal-100 rounded-2xl shadow-sm flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                            <div className="w-11 h-11 bg-[#F0FDFA] rounded-xl flex items-center justify-center">
                                <GraduationCap className="w-6 h-6 text-[#0F766E]" />
                            </div>
                        </div>

                        <span className="bg-[#F0FDFA] text-[#0F766E] text-[11px] font-semibold px-3.5 py-1 rounded-full mb-3 border border-teal-200/70">
                            Open to All Students
                        </span>

                        <h3 className="text-xl font-bold text-slate-900 tracking-tight mb-2">
                            Student Intern Portal
                        </h3>
                        <p className="text-xs text-slate-500 leading-relaxed mb-6 max-w-xs flex-1">
                            Clock in daily, track your required OJT hours, submit weekly journals, and manage compliance files.
                        </p>

                        <button
                            type="button"
                            className="w-full bg-[#0F766E] group-hover:bg-[#134E4A] text-white font-semibold py-3 px-5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-xs shadow-teal-900/15 text-xs cursor-pointer pointer-events-none"
                        >
                            <span>Access Student Portal</span>
                            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* ACCOUNT STATUS QUESTION MODAL */}
            {selectedRole && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="absolute inset-0" onClick={() => setSelectedRole(null)} />

                    <div className="relative z-10 w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center">
                        <button
                            onClick={() => setSelectedRole(null)}
                            className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-2 rounded-xl bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer"
                            title="Close"
                        >
                            <X className="w-4 h-4" />
                        </button>

                        <div className={`w-14 h-14 ${roleInfo.iconBg} rounded-2xl flex items-center justify-center mb-4 border`}>
                            {roleInfo.icon}
                        </div>

                        <span className={`${roleInfo.badgeColor} text-[11px] font-semibold px-3 py-1 rounded-full mb-2.5 border`}>
                            {roleInfo.title}
                        </span>

                        <h3 className="text-xl font-bold text-slate-900 tracking-tight mb-1.5 flex items-center gap-1.5 justify-center">
                            <HelpCircle className="w-5 h-5 text-[#0F766E] inline" />
                            <span>Do you have an account already?</span>
                        </h3>

                        <p className="text-slate-500 text-xs mb-6 leading-relaxed">
                            Choose an option below to proceed to the{' '}
                            <span className={`font-semibold ${roleInfo.accentColor}`}>{roleInfo.title}</span>.
                        </p>

                        <div className="w-full flex flex-col gap-3">
                            <button
                                type="button"
                                onClick={handleGoToLogin}
                                className="w-full group/btn p-4 rounded-xl bg-[#F6F8FB] hover:bg-[#F0FDFA] border border-slate-200/90 hover:border-teal-300 flex items-center justify-between text-left transition-all cursor-pointer"
                            >
                                <div className="flex items-center gap-3.5">
                                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 group-hover/btn:border-teal-200 flex items-center justify-center text-[#0F766E]">
                                        <LogIn className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-bold text-slate-900 group-hover/btn:text-[#0F766E] transition-colors">
                                            Yes, I have an account
                                        </h4>
                                        <p className="text-[11px] text-slate-500">
                                            Sign in with your email &amp; password
                                        </p>
                                    </div>
                                </div>
                                <ArrowRight className="w-4 h-4 text-slate-400 group-hover/btn:text-[#0F766E] group-hover/btn:translate-x-0.5 transition-all" />
                            </button>

                            <button
                                type="button"
                                onClick={handleGoToRegister}
                                className="w-full group/btn p-4 rounded-xl bg-[#F6F8FB] hover:bg-indigo-50/70 border border-slate-200/90 hover:border-indigo-300 flex items-center justify-between text-left transition-all cursor-pointer"
                            >
                                <div className="flex items-center gap-3.5">
                                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 group-hover/btn:border-indigo-200 flex items-center justify-center text-indigo-600">
                                        <UserPlus className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-bold text-slate-900 group-hover/btn:text-indigo-600 transition-colors">
                                            No, I need to create one
                                        </h4>
                                        <p className="text-[11px] text-slate-500">
                                            Register a new {selectedRole === 'admin' ? 'admin / staff' : 'intern'} profile
                                        </p>
                                    </div>
                                </div>
                                <ArrowRight className="w-4 h-4 text-slate-400 group-hover/btn:text-indigo-600 group-hover/btn:translate-x-0.5 transition-all" />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => setSelectedRole(null)}
                            className="mt-5 text-xs font-semibold text-slate-400 hover:text-slate-700 transition-colors cursor-pointer py-1"
                        >
                            ← Choose a different portal
                        </button>
                    </div>
                </div>
            )}
        </>
    );
};

export default PortalCardSelector;
