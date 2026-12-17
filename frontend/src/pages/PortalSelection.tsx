import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import {
    Pencil,
    BookOpen,
    FileText,
    GraduationCap,
    ClipboardList,
    Award,
    BookMarked,
    PenTool,
    Sparkles
} from 'lucide-react';
import mentorLogLogo from '../assets/mentorlogOption.png';
import PortalCardSelector from '../components/PortalCardSelector';
import Footer from '../components/Footer';

const PortalSelection: React.FC = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen w-full relative bg-[#F6F8FB] text-slate-800 font-sans overflow-x-hidden flex flex-col justify-between items-center select-none">
            {/* Soft Ambient Light Glows */}
            <div className="fixed top-[-120px] left-1/2 -translate-x-1/2 w-[720px] h-[420px] bg-teal-500/8 blur-[120px] rounded-full pointer-events-none" />
            <div className="fixed bottom-10 left-10 w-80 h-80 bg-sky-400/8 blur-[110px] rounded-full pointer-events-none" />
            <div className="fixed top-20 right-10 w-80 h-80 bg-indigo-400/8 blur-[110px] rounded-full pointer-events-none" />

            {/* Subtle Floating OJT Icons */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-20 left-[9%] text-blue-500/12 animate-float-slow"><Pencil className="w-9 h-9 -rotate-12" /></div>
                <div className="absolute top-28 right-[11%] text-sky-500/15 animate-float-reverse" style={{ animationDelay: '1s' }}><BookOpen className="w-11 h-11 rotate-12" /></div>
                <div className="absolute top-[44%] left-[7%] text-indigo-500/10 animate-float-reverse" style={{ animationDelay: '2s' }}><FileText className="w-12 h-12 -rotate-12" /></div>
                <div className="absolute top-[48%] right-[8%] text-blue-500/12 animate-float-slow" style={{ animationDelay: '1.5s' }}><GraduationCap className="w-12 h-12 rotate-12" /></div>
                <div className="absolute bottom-28 left-[13%] text-blue-500/10 animate-float-slow" style={{ animationDelay: '3s' }}><ClipboardList className="w-10 h-10 rotate-6" /></div>
                <div className="absolute bottom-28 right-[14%] text-sky-500/12 animate-float-reverse" style={{ animationDelay: '2.5s' }}><Award className="w-10 h-10 -rotate-12" /></div>
                <div className="absolute top-14 left-[32%] text-blue-400/10 animate-float-slow" style={{ animationDelay: '4s' }}><PenTool className="w-7 h-7 rotate-45" /></div>
                <div className="absolute bottom-16 right-[32%] text-indigo-400/10 animate-float-reverse" style={{ animationDelay: '3.5s' }}><BookMarked className="w-8 h-8 -rotate-12" /></div>
                <div className="absolute top-1/3 right-[26%] text-blue-400/12 animate-float-slow" style={{ animationDelay: '0.8s' }}><Sparkles className="w-6 h-6" /></div>
            </div>

            {/* Top Navigation Bar */}
            <header className="w-full bg-white/85 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
                <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
                    <button
                        onClick={() => navigate('/')}
                        className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors text-xs font-semibold group cursor-pointer bg-[#F6F8FB] hover:bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-200/80"
                    >
                        <FiArrowLeft className="text-sm group-hover:-translate-x-0.5 transition-transform" />
                        <span>Back to Home</span>
                    </button>

                    <Link
                        to="/login"
                        className="text-xs font-semibold text-[#0F766E] hover:text-[#134E4A] transition-colors"
                    >
                        Direct Sign In →
                    </Link>
                </div>
            </header>

            {/* Centered Role Selection Content */}
            <main className="w-full flex-1 flex flex-col items-center justify-center z-20 px-4 py-12 sm:py-16">
                <div className="flex flex-col items-center text-center mb-10">
                    <div className="flex items-center gap-2.5 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-teal-100 flex items-center justify-center shadow-2xs">
                            <img src={mentorLogLogo} alt="MentorLog Logo" className="w-6 h-6 object-contain" />
                        </div>
                        <span className="text-2xl font-black tracking-tight text-[#0F766E]">
                            MENTOR<span className="text-slate-900">LOG</span>
                        </span>
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-slate-200/90 text-[#0F766E] text-xs font-semibold mb-4 shadow-2xs">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Role Gateway</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight mb-3">
                        Choose Your <span className="text-[#0F766E]">Access Portal</span>
                    </h1>
                    <p className="text-slate-500 text-sm sm:text-base max-w-md mx-auto leading-relaxed">
                        Select your designated role to enter the secure MentorLog OJT Management System.
                    </p>
                </div>

                {/* Role Cards */}
                <PortalCardSelector />

                {/* Quick Links */}
                <div className="mt-10 text-center text-xs sm:text-sm text-slate-500 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-5">
                    <span>
                        New intern?{' '}
                        <Link to="/register" className="font-semibold text-[#0F766E] hover:text-[#134E4A] hover:underline transition-colors">
                            Create an Account
                        </Link>
                    </span>
                    <span className="hidden sm:inline text-slate-300">•</span>
                    <span>
                        Forgot your password?{' '}
                        <Link to="/forgot-password" className="font-semibold text-slate-600 hover:text-slate-900 hover:underline transition-colors">
                            Reset Password
                        </Link>
                    </span>
                </div>
            </main>

            <div className="w-full z-20">
                <Footer />
            </div>
        </div>
    );
};

export default PortalSelection;
