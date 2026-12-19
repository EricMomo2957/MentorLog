import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import { Sparkles } from 'lucide-react';
import mentorLogLogo from '../assets/mentorlogOption.png';
import PortalCardSelector from '../components/PortalCardSelector';
import Footer from '../components/Footer';
import { FloatingOjtBackground } from '../components/ui/FloatingOjtBackground';
import { ThemeToggle } from '../components/ui/ThemeToggle';

const PortalSelection: React.FC = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen w-full relative bg-[#F6F8FB] text-slate-800 font-sans overflow-x-hidden flex flex-col justify-between items-center select-none">
            <FloatingOjtBackground />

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

                    <div className="flex items-center gap-2.5 sm:gap-3">
                        <ThemeToggle variant="switch" showLabel />
                        <Link
                            to="/login"
                            className="text-xs font-semibold text-[#0F766E] hover:text-[#134E4A] transition-colors"
                        >
                            Direct Sign In →
                        </Link>
                    </div>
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
