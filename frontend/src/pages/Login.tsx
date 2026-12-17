import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import {
    Eye,
    EyeOff,
    Mail,
    Lock,
    Pencil,
    BookOpen,
    FileText,
    GraduationCap,
    ClipboardList,
    Award,
    BookMarked,
    PenTool,
    Sparkles,
    AlertCircle,
    ArrowRight
} from 'lucide-react';
import mentorLogLogo from '../assets/mentorlogOption.png';
import api from '../services/api';
import Footer from '../components/Footer';

const Login = () => {
    const [formData, setFormData] = useState({ email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await api.post('/auth/login', formData);

            if (response.data?.success) {
                const { token, user } = response.data;
                localStorage.setItem('token', token);
                localStorage.setItem('role', user.role);
                localStorage.setItem('userName', user.full_name || user.name);
                localStorage.setItem('userId', String(user.id));

                if (user.role === 'admin') {
                    navigate('/admin-dashboard');
                } else {
                    navigate('/student-dashboard');
                }
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Invalid credentials or connection error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full relative bg-[#F6F8FB] text-slate-800 font-sans overflow-x-hidden flex flex-col justify-between items-center select-none">
            {/* Subtle Ambient Light Blobs */}
            <div className="fixed top-[-120px] left-1/2 -translate-x-1/2 w-[680px] h-[420px] bg-teal-500/8 blur-[120px] rounded-full pointer-events-none" />
            <div className="fixed bottom-10 left-10 w-80 h-80 bg-sky-400/8 blur-[110px] rounded-full pointer-events-none" />
            <div className="fixed top-20 right-10 w-80 h-80 bg-indigo-400/8 blur-[110px] rounded-full pointer-events-none" />

            {/* Subtle Floating OJT Education Icons */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-20 left-[9%] text-blue-500/12 animate-float-slow">
                    <Pencil className="w-9 h-9 -rotate-12" />
                </div>
                <div className="absolute top-28 right-[11%] text-sky-500/15 animate-float-reverse" style={{ animationDelay: '1s' }}>
                    <BookOpen className="w-11 h-11 rotate-12" />
                </div>
                <div className="absolute top-[44%] left-[7%] text-indigo-500/10 animate-float-reverse" style={{ animationDelay: '2s' }}>
                    <FileText className="w-12 h-12 -rotate-12" />
                </div>
                <div className="absolute top-[48%] right-[8%] text-blue-500/12 animate-float-slow" style={{ animationDelay: '1.5s' }}>
                    <GraduationCap className="w-12 h-12 rotate-12" />
                </div>
                <div className="absolute bottom-28 left-[13%] text-blue-500/10 animate-float-slow" style={{ animationDelay: '3s' }}>
                    <ClipboardList className="w-10 h-10 rotate-6" />
                </div>
                <div className="absolute bottom-28 right-[14%] text-sky-500/12 animate-float-reverse" style={{ animationDelay: '2.5s' }}>
                    <Award className="w-10 h-10 -rotate-12" />
                </div>
                <div className="absolute top-14 left-[32%] text-blue-400/10 animate-float-slow" style={{ animationDelay: '4s' }}>
                    <PenTool className="w-7 h-7 rotate-45" />
                </div>
                <div className="absolute bottom-16 right-[32%] text-indigo-400/10 animate-float-reverse" style={{ animationDelay: '3.5s' }}>
                    <BookMarked className="w-8 h-8 -rotate-12" />
                </div>
                <div className="absolute top-1/3 right-[26%] text-blue-400/12 animate-float-slow" style={{ animationDelay: '0.8s' }}>
                    <Sparkles className="w-6 h-6" />
                </div>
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
                        to="/portal"
                        className="text-xs font-semibold text-[#0F766E] hover:text-[#134E4A] transition-colors"
                    >
                        Switch Portal →
                    </Link>
                </div>
            </header>

            {/* Centered Modern Login Card */}
            <main className="w-full flex-1 flex flex-col items-center justify-center z-20 px-4 py-10 sm:py-14">
                {/* Brand Lockup */}
                <div className="flex flex-col items-center text-center mb-7">
                    <div className="flex items-center gap-2.5 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-teal-100 flex items-center justify-center shadow-2xs">
                            <img src={mentorLogLogo} alt="MentorLog Logo" className="w-6 h-6 object-contain" />
                        </div>
                        <span className="text-2xl font-black tracking-tight text-[#0F766E]">
                            MENTOR<span className="text-slate-900">LOG</span>
                        </span>
                    </div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                        Modern OJT &amp; Internship Management
                    </p>
                </div>

                {/* Crisp White Card Container */}
                <div className="w-full max-w-[430px] bg-white border border-slate-200/85 rounded-2xl p-7 sm:p-9 shadow-[0_1px_3px_rgba(16,24,40,0.04),0_12px_32px_-8px_rgba(15,23,42,0.08)] relative">
                    <div className="mb-6">
                        <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
                            Welcome back
                        </h1>
                        <p className="text-slate-500 text-xs mt-1">
                            Enter your credentials to access your MentorLog portal.
                        </p>
                    </div>

                    {/* Error Banner */}
                    {error && (
                        <div className="mb-5 bg-rose-50 border border-rose-200/90 text-rose-700 p-3.5 rounded-xl text-xs flex items-center gap-2.5">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span className="font-medium">{error}</span>
                        </div>
                    )}

                    {/* Login Form */}
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-semibold text-slate-600 block">
                                Email Address
                            </label>
                            <div className="relative">
                                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                                    <Mail className="w-4 h-4" />
                                </div>
                                <input
                                    type="email"
                                    name="email"
                                    placeholder="name@university.edu"
                                    value={formData.email}
                                    onChange={handleChange}
                                    required
                                    className="w-full py-3 pl-10 pr-4 rounded-xl bg-[#F6F8FB] border border-slate-200/90 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-teal-500/15 outline-none transition-all text-sm font-medium"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label className="text-[11px] font-semibold text-slate-600">
                                    Password
                                </label>
                                <Link
                                    to="/forgot-password"
                                    className="text-xs font-semibold text-[#0F766E] hover:text-[#134E4A] transition-colors"
                                >
                                    Forgot password?
                                </Link>
                            </div>
                            <div className="relative">
                                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                                    <Lock className="w-4 h-4" />
                                </div>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    placeholder="Enter your password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    required
                                    className="w-full py-3 pl-10 pr-11 rounded-xl bg-[#F6F8FB] border border-slate-200/90 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-teal-500/15 outline-none transition-all text-sm font-medium"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors p-1 cursor-pointer"
                                    title={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full mt-2 bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-teal-900/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer text-sm flex items-center justify-center gap-2"
                        >
                            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                            {!loading && <ArrowRight className="w-4 h-4" />}
                        </button>
                    </form>

                    {/* Footer Redirect */}
                    <div className="mt-6 pt-5 border-t border-slate-100 text-center">
                        <p className="text-xs font-medium text-slate-500">
                            Don&apos;t have an account?{' '}
                            <Link
                                to="/register"
                                className="text-[#0F766E] hover:text-[#134E4A] font-semibold hover:underline transition-colors"
                            >
                                Create an account
                            </Link>
                        </p>
                    </div>
                </div>
            </main>

            <div className="w-full z-20">
                <Footer />
            </div>
        </div>
    );
};

export default Login;
