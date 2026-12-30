import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    Mail,
    Lock,
    ShieldCheck,
    Eye,
    EyeOff,
    Check,
    RotateCw,
    KeyRound,
    AlertCircle,
    CheckCircle2,
    ArrowLeft,
    ArrowRight
} from 'lucide-react';
import mentorLogLogo from '../assets/mentorlogOption.png';
import api from '../services/api';
import { FloatingOjtBackground } from '../components/ui/FloatingOjtBackground';
import { ThemeToggle } from '../components/ui/ThemeToggle';

const ForgotPassword = () => {
    // Multi-Step State (1: Request Email, 2: Verify OTP, 3: New Password, 4: Complete)
    const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

    const [email, setEmail] = useState('');
    const [honeypot, setHoneypot] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [ticketLoading, setTicketLoading] = useState(false);

    // 6-digit OTP State
    const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
    const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
    const [expiryTimer, setExpiryTimer] = useState<number>(600);
    const [resendTimer, setResendTimer] = useState<number>(30);
    const [canResend, setCanResend] = useState<boolean>(false);
    const [resendLoading, setResendLoading] = useState<boolean>(false);

    const navigate = useNavigate();

    useEffect(() => {
        let interval: any = null;
        if (step === 2) {
            interval = setInterval(() => {
                setExpiryTimer((prev) => (prev > 0 ? prev - 1 : 0));
                setResendTimer((prev) => {
                    if (prev <= 1) {
                        setCanResend(true);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
        return () => {
            if (interval) clearInterval(interval);
        };
    }, [step]);

    const formatTimer = (seconds: number): string => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    const getPasswordStrength = (pwd: string) => {
        if (!pwd) return { score: 0, label: '', textColor: 'text-slate-400', barColor: 'bg-slate-200' };

        let score = 0;
        if (pwd.length >= 6) score++;
        if (pwd.length >= 8 || /[0-9]/.test(pwd)) score++;
        if (pwd.length >= 8 && /[A-Z]/.test(pwd) && (/[0-9]/.test(pwd) || /[^A-Za-z0-9]/.test(pwd))) {
            score = 3;
        }
        score = Math.max(1, Math.min(3, score));

        if (score === 1) return { score: 1, label: 'Weak', textColor: 'text-rose-600', barColor: 'bg-rose-500' };
        if (score === 2) return { score: 2, label: 'Fair', textColor: 'text-amber-600', barColor: 'bg-amber-500' };
        return { score: 3, label: 'Strong', textColor: 'text-emerald-600', barColor: 'bg-emerald-500' };
    };

    const strength = getPasswordStrength(newPassword);

    const handleStep1Submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setMessage('');
        setError('');

        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            setError('Please enter a valid email address.');
            return;
        }
        setEmail(cleanEmail);

        setLoading(true);
        try {
            const response = await api.post('/auth/forgot-password/send-otp', {
                email: cleanEmail,
                website: honeypot,
            });
            if (response.data?.success) {
                setStep(2);
                setExpiryTimer(600);
                setResendTimer(30);
                setCanResend(false);
                setOtpDigits(['', '', '', '', '', '']);
                setTimeout(() => {
                    otpInputRefs.current[0]?.focus();
                }, 200);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'No registered user account found with this email address.');
        } finally {
            setLoading(false);
        }
    };

    const handleAdminTicketFallback = async () => {
        setMessage('');
        setError('');
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail) {
            setError('Please enter your registered email address first.');
            return;
        }
        setEmail(cleanEmail);
        setTicketLoading(true);
        try {
            const res = await api.post('/auth/forgot-password', { email: cleanEmail });
            if (res.data?.success) {
                setMessage(res.data.message || 'Recovery ticket submitted! Your OJT Coordinator will assist you shortly.');
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Could not submit admin recovery ticket.');
        } finally {
            setTicketLoading(false);
        }
    };

    const handleOtpChange = (index: number, value: string) => {
        const char = value.slice(-1);
        if (char && !/^[0-9]$/.test(char)) return;

        const newOtp = [...otpDigits];
        newOtp[index] = char;
        setOtpDigits(newOtp);

        if (char && index < 5) {
            otpInputRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
            otpInputRefs.current[index - 1]?.focus();
        }
    };

    const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').trim();
        const digits = pastedData.replace(/\D/g, '').slice(0, 6).split('');
        if (digits.length > 0) {
            const newOtp = ['', '', '', '', '', ''];
            digits.forEach((d, i) => {
                newOtp[i] = d;
            });
            setOtpDigits(newOtp);
            const focusIndex = Math.min(digits.length, 5);
            otpInputRefs.current[focusIndex]?.focus();
        }
    };

    const handleStep2Verify = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setMessage('');

        const otpCode = otpDigits.join('');
        if (otpCode.length < 6) {
            setError('Please enter the complete 6-digit verification code.');
            return;
        }

        setLoading(true);
        try {
            const response = await api.post('/auth/forgot-password/verify-otp', {
                email,
                otpCode,
            });
            if (response.data?.success) {
                setStep(3);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Incorrect or expired verification code. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleResendOTP = async () => {
        if (!canResend || resendLoading) return;
        setError('');
        setMessage('');
        setResendLoading(true);

        try {
            const response = await api.post('/auth/forgot-password/send-otp', { email });
            if (response.data?.success) {
                setMessage('A new 6-digit verification code has been sent to your email.');
                setResendTimer(30);
                setCanResend(false);
                setExpiryTimer(600);
                setOtpDigits(['', '', '', '', '', '']);
                otpInputRefs.current[0]?.focus();
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to resend code. Please try again.');
        } finally {
            setResendLoading(false);
        }
    };

    const handleStep3Reset = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setMessage('');

        if (newPassword !== confirmPassword) {
            setError('Passwords do not match. Please verify your new password.');
            return;
        }

        if (newPassword.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }

        setLoading(true);
        const otpCode = otpDigits.join('');

        try {
            const response = await api.post('/auth/forgot-password/reset', {
                email,
                otpCode,
                newPassword,
            });
            if (response.data?.success) {
                setStep(4);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Error updating password. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full relative bg-[#F6F8FB] text-slate-800 font-sans overflow-x-hidden flex flex-col justify-between items-center select-none">
            <FloatingOjtBackground />

            {/* Top Navigation Bar */}
            <header className="w-full bg-white/85 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
                <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
                    <button
                        onClick={() => navigate('/login')}
                        className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors text-xs font-semibold group cursor-pointer bg-[#F6F8FB] hover:bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-200/80"
                    >
                        <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                        <span>Back to Login</span>
                    </button>

                    <div className="flex items-center gap-2.5 sm:gap-3">
                        <ThemeToggle variant="switch" />
                        <Link to="/" className="text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors">
                            Home
                        </Link>
                    </div>
                </div>
            </header>

            {/* Centered Recovery Card */}
            <main className="w-full flex-1 flex flex-col items-center justify-center z-20 px-4 py-10 sm:py-14">
                <div className="flex flex-col items-center text-center mb-7">
                    <div className="flex items-center gap-2.5 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-teal-100 flex items-center justify-center shadow-2xs">
                            <img src={mentorLogLogo} alt="MentorLog Logo" className="w-6 h-6 object-contain" />
                        </div>
                        <span className="text-2xl font-black tracking-tight text-[#0F766E]">
                            MENTOR<span className="text-slate-900">LOG</span>
                        </span>
                    </div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-600">
                        Account Security &amp; Password Recovery
                    </p>
                </div>

                <div className="ml-modal-enter w-full max-w-[440px] bg-white border border-slate-200/85 rounded-2xl p-7 sm:p-9 shadow-[0_1px_3px_rgba(16,24,40,0.04),0_12px_32px_-8px_rgba(15,23,42,0.08)]">
                    {/* Stepper Header */}
                    <div className="flex items-center justify-between mb-7 px-1">
                        <div className="flex items-center gap-2">
                            <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                                    step > 1
                                        ? 'bg-[#0F766E] text-white'
                                        : 'bg-[#F0FDFA] text-[#0F766E] border border-teal-200'
                                }`}
                            >
                                {step > 1 ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : '1'}
                            </div>
                            <span className={`text-xs font-semibold ${step >= 1 ? 'text-[#0F766E]' : 'text-slate-400'}`}>
                                Email
                            </span>
                        </div>

                        <div className={`flex-1 h-0.5 mx-2 rounded-full ${step > 1 ? 'bg-[#0F766E]' : 'bg-slate-200'}`} />

                        <div className="flex items-center gap-2">
                            <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                                    step > 2
                                        ? 'bg-[#0F766E] text-white'
                                        : step === 2
                                        ? 'bg-[#F0FDFA] text-[#0F766E] border border-teal-200'
                                        : 'bg-slate-100 text-slate-400 border border-slate-200'
                                }`}
                            >
                                {step > 2 ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : '2'}
                            </div>
                            <span className={`text-xs font-semibold ${step >= 2 ? 'text-[#0F766E]' : 'text-slate-400'}`}>
                                Verify
                            </span>
                        </div>

                        <div className={`flex-1 h-0.5 mx-2 rounded-full ${step >= 3 ? 'bg-[#0F766E]' : 'bg-slate-200'}`} />

                        <div className="flex items-center gap-2">
                            <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                                    step === 4
                                        ? 'bg-emerald-600 text-white'
                                        : step === 3
                                        ? 'bg-[#F0FDFA] text-[#0F766E] border border-teal-200'
                                        : 'bg-slate-100 text-slate-400 border border-slate-200'
                                }`}
                            >
                                {step === 4 ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : '3'}
                            </div>
                            <span className={`text-xs font-semibold ${step >= 3 ? 'text-[#0F766E]' : 'text-slate-400'}`}>
                                Password
                            </span>
                        </div>
                    </div>

                    {message && (
                        <div className="mb-5 bg-emerald-50 border border-emerald-200 text-emerald-700 p-3.5 rounded-xl text-xs flex items-center gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span className="font-medium">{message}</span>
                        </div>
                    )}
                    {error && (
                        <div className="mb-5 bg-rose-50 border border-rose-200 text-rose-700 p-3.5 rounded-xl text-xs flex items-center gap-2.5">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span className="font-medium">{error}</span>
                        </div>
                    )}

                    {/* STEP 1: ENTER EMAIL */}
                    {step === 1 && (
                        <div className="space-y-5">
                            <div>
                                <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
                                    Forgot Password?
                                </h1>
                                <p className="text-slate-500 text-xs mt-1">
                                    Enter your registered email to receive a 6-digit verification code.
                                </p>
                            </div>

                            <form onSubmit={handleStep1Submit} className="space-y-4">
                                {/* Hidden Honeypot Anti-Spam Field */}
                                <div className="sr-only" aria-hidden="true">
                                    <label htmlFor="forgot-website">Website</label>
                                    <input
                                        id="forgot-website"
                                        type="text"
                                        name="website"
                                        tabIndex={-1}
                                        autoComplete="off"
                                        value={honeypot}
                                        onChange={(e) => setHoneypot(e.target.value)}
                                    />
                                </div>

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
                                            placeholder="name@university.edu"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            required
                                            className="w-full py-3 pl-10 pr-4 rounded-xl bg-[#F6F8FB] border border-slate-200/90 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-teal-500/15 outline-none transition-all text-sm font-medium"
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full mt-2 bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-teal-900/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer text-sm flex items-center justify-center gap-2"
                                >
                                    <span>{loading ? 'Sending Code...' : 'Send Verification Code'}</span>
                                    {!loading && <ArrowRight className="w-4 h-4" />}
                                </button>
                            </form>

                            <div className="pt-3 border-t border-slate-100 space-y-3 text-center">
                                <button
                                    type="button"
                                    disabled={ticketLoading}
                                    onClick={handleAdminTicketFallback}
                                    className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                                >
                                    {ticketLoading
                                        ? 'Submitting Admin Recovery Ticket...'
                                        : "Can't access email? Request Admin Password Reset"}
                                </button>
                                <div>
                                    <Link to="/login" className="text-xs font-semibold text-[#0F766E] hover:underline">
                                        Remembered your password? Sign In
                                    </Link>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: VERIFY 6-DIGIT OTP */}
                    {step === 2 && (
                        <div className="text-center space-y-5">
                            <div className="mx-auto w-14 h-14 bg-[#F0FDFA] border border-teal-100 text-[#0F766E] rounded-2xl flex items-center justify-center">
                                <ShieldCheck className="w-7 h-7" />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold text-slate-900 tracking-tight">Verify Reset Code</h2>
                                <p className="text-slate-500 text-xs mt-1">
                                    Code sent to <span className="text-[#0F766E] font-semibold">{email}</span>
                                </p>
                            </div>

                            <form onSubmit={handleStep2Verify} className="space-y-5">
                                <div className="flex items-center justify-center gap-1.5 sm:gap-2 my-2">
                                    {otpDigits.map((digit, idx) => (
                                        <input
                                            key={idx}
                                            ref={(el) => {
                                                otpInputRefs.current[idx] = el;
                                            }}
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={1}
                                            value={digit}
                                            onChange={(e) => handleOtpChange(idx, e.target.value)}
                                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                                            onPaste={handleOtpPaste}
                                            className={`w-10 h-12 sm:w-11 sm:h-13 text-center text-lg sm:text-xl font-mono font-bold rounded-xl bg-[#F6F8FB] border transition-all outline-none text-slate-900 ${
                                                digit
                                                    ? 'bg-white border-[#0F766E] ring-2 ring-teal-500/15'
                                                    : 'border-slate-200 focus:bg-white focus:border-[#0F766E]'
                                            }`}
                                        />
                                    ))}
                                </div>

                                <div className="flex items-center justify-between text-xs font-medium text-slate-500 px-1">
                                    <span>
                                        Expires: <strong className="text-slate-900 tabular-nums">{formatTimer(expiryTimer)}</strong>
                                    </span>
                                    <button
                                        type="button"
                                        disabled={!canResend || resendLoading}
                                        onClick={handleResendOTP}
                                        className={`flex items-center gap-1 font-semibold ${
                                            canResend ? 'text-[#0F766E] cursor-pointer hover:underline' : 'text-slate-400 cursor-not-allowed'
                                        }`}
                                    >
                                        <RotateCw className={`w-3.5 h-3.5 ${resendLoading ? 'animate-spin' : ''}`} />
                                        {resendLoading ? 'Resending...' : canResend ? 'Resend Code' : `${resendTimer}s`}
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-teal-900/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer text-sm"
                                >
                                    {loading ? 'Verifying Code...' : 'Verify Code →'}
                                </button>
                            </form>
                        </div>
                    )}

                    {/* STEP 3: SET NEW PASSWORD */}
                    {step === 3 && (
                        <div className="space-y-5">
                            <div className="text-center">
                                <div className="mx-auto w-14 h-14 bg-[#F0FDFA] border border-teal-100 text-[#0F766E] rounded-2xl flex items-center justify-center mb-3">
                                    <KeyRound className="w-7 h-7" />
                                </div>
                                <h2 className="text-xl font-bold text-slate-900 tracking-tight">Set New Password</h2>
                                <p className="text-slate-500 text-xs mt-1">Create a strong password for your account.</p>
                            </div>

                            <form onSubmit={handleStep3Reset} className="space-y-4">
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-[11px] font-semibold text-slate-600">New Password</label>
                                        {strength.label && (
                                            <span className={`text-[11px] font-semibold ${strength.textColor}`}>
                                                {strength.label}
                                            </span>
                                        )}
                                    </div>
                                    <div className="relative">
                                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                                            <Lock className="w-4 h-4" />
                                        </div>
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="Enter new password"
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            required
                                            className="w-full py-3 pl-10 pr-11 rounded-xl bg-[#F6F8FB] border border-slate-200/90 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-teal-500/15 outline-none transition-all text-sm font-medium"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                        >
                                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                                        <div className={`h-1.5 rounded-full ${strength.score >= 1 ? strength.barColor : 'bg-slate-200'}`} />
                                        <div className={`h-1.5 rounded-full ${strength.score >= 2 ? strength.barColor : 'bg-slate-200'}`} />
                                        <div className={`h-1.5 rounded-full ${strength.score >= 3 ? strength.barColor : 'bg-slate-200'}`} />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-semibold text-slate-600 block">
                                        Confirm New Password
                                    </label>
                                    <div className="relative">
                                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                                            <Lock className="w-4 h-4" />
                                        </div>
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            placeholder="Confirm new password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            required
                                            className="w-full py-3 pl-10 pr-11 rounded-xl bg-[#F6F8FB] border border-slate-200/90 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-teal-500/15 outline-none transition-all text-sm font-medium"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                        >
                                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full mt-2 bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-teal-900/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer text-sm"
                                >
                                    {loading ? 'Updating Password...' : 'Update Password & Sign In'}
                                </button>
                            </form>
                        </div>
                    )}

                    {/* STEP 4: PASSWORD CHANGED SUCCESS */}
                    {step === 4 && (
                        <div className="text-center space-y-5 py-2">
                            <div className="mx-auto w-16 h-16 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl flex items-center justify-center">
                                <Check className="w-8 h-8 stroke-[2.8]" />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                                    Password Reset Complete!
                                </h2>
                                <p className="text-slate-500 text-xs mt-1">
                                    Your password for <strong className="text-slate-800">{email}</strong> has been updated.
                                </p>
                            </div>

                            <button
                                onClick={() => navigate('/login')}
                                className="w-full bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-teal-900/15 cursor-pointer text-sm"
                            >
                                Sign In with New Password →
                            </button>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};

export default ForgotPassword;
