import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
    UserCircle,
    Mail,
    Lock,
    Key,
    Phone,
    Calendar,
    MapPin,
    School,
    Hash,
    BookOpen,
    ShieldCheck,
    Briefcase,
    Eye,
    EyeOff,
    Check,
    RotateCw,
    AlertCircle,
    CheckCircle2,
    ArrowLeft,
    ArrowRight
} from 'lucide-react';
import mentorLogLogo from '../assets/mentorlogOption.png';
import api from '../services/api';
import { FloatingOjtBackground } from '../components/ui/FloatingOjtBackground';
import { ThemeToggle } from '../components/ui/ThemeToggle';

const IT_POSITIONS = [
    'Software Engineer / Developer',
    'Frontend Web Developer',
    'Backend Web Developer',
    'Full Stack Web Developer',
    'Mobile App Developer (iOS / Android)',
    'UI/UX Designer & Researcher',
    'Quality Assurance (QA) Tester / Software QA',
    'Data Analyst / Business Intelligence',
    'Data Scientist / AI & ML Engineer',
    'Database Administrator (DBA)',
    'DevOps & Cloud Infrastructure Engineer',
    'Cybersecurity / Information Security Specialist',
    'Network & Systems Administrator',
    'IT Technical Support & Helpdesk',
    'IT Technical Writer & Systems Analyst',
    'IT Project Manager / Scrum Master',
    'Administrator / OJT Supervisor',
    'Other IT Specialization'
];

const Register = () => {
    const [searchParams] = useSearchParams();
    const initialRole = searchParams.get('role') === 'admin' ? 'admin' : 'student';

    // Multi-Step Registration State (1: Account Info, 2: Verify Email, 3: Complete)
    const [step, setStep] = useState<1 | 2 | 3>(1);

    const [formData, setFormData] = useState({
        member_title: 'Mr.',
        id_number: '',
        first_name: '',
        middle_name: '',
        last_name: '',
        email: '',
        phone: '',
        date_of_birth: '',
        age: '',
        gender: 'Male',
        civil_status: 'Single',
        address: '',
        school_name: '',
        course: '',
        year_level: '',
        it_position: initialRole === 'admin' ? 'Administrator / OJT Supervisor' : 'Software Engineer / Developer',
        password: '',
        role: initialRole,
        adminCode: ''
    });
    const [confirmPassword, setConfirmPassword] = useState('');
    const [honeypot, setHoneypot] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    // OTP State (6 Digits)
    const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
    const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
    const [devOtp, setDevOtp] = useState<string>('');
    const [expiryTimer, setExpiryTimer] = useState<number>(600);
    const [resendTimer, setResendTimer] = useState<number>(30);
    const [canResend, setCanResend] = useState<boolean>(false);
    const [resendLoading, setResendLoading] = useState<boolean>(false);
    const [verifyLoading, setVerifyLoading] = useState<boolean>(false);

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

    const strength = getPasswordStrength(formData.password);

    const calculateAge = (dobString: string): string => {
        if (!dobString) return '';
        const birthDate = new Date(dobString);
        if (isNaN(birthDate.getTime())) return '';
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age >= 0 ? String(age) : '';
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        let updatedValue = value;
        if (name === 'adminCode') {
            updatedValue = updatedValue.toUpperCase();
        }

        setFormData((prev) => {
            const nextData = { ...prev, [name]: updatedValue };
            if (name === 'date_of_birth') {
                nextData.age = calculateAge(updatedValue);
            }
            return nextData;
        });
    };

    const handleStep1Submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccessMsg('');

        if (formData.password.length < 6) {
            setError('Password must be at least 6 characters long.');
            return;
        }

        if (formData.password !== confirmPassword) {
            setError('Passwords do not match. Please verify your password.');
            return;
        }

        if (formData.role === 'admin' && !formData.adminCode) {
            setError('Admin Reference Code is required for Administrator accounts.');
            return;
        }

        const cleanEmail = formData.email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            setError('Please enter a valid email address.');
            return;
        }
        setFormData((prev) => ({ ...prev, email: cleanEmail }));

        setLoading(true);
        const fullName = `${formData.first_name} ${formData.middle_name ? formData.middle_name + ' ' : ''}${formData.last_name}`.trim();

        const payload = {
            ...formData,
            email: cleanEmail,
            full_name: fullName,
            student_id: formData.id_number || undefined,
            website: honeypot,
        };

        try {
            const response = await api.post('/auth/send-otp', payload);
            if (response.data?.success) {
                if (response.data.devOtp) {
                    setDevOtp(response.data.devOtp);
                }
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
            setError(err.response?.data?.message || 'Failed to send verification code. Please check your email and try again.');
        } finally {
            setLoading(false);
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

    const handleVerifyOTP = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccessMsg('');

        const otpCode = otpDigits.join('');
        if (otpCode.length < 6) {
            setError('Please enter the complete 6-digit verification code.');
            return;
        }

        setVerifyLoading(true);
        try {
            const response = await api.post('/auth/verify-otp', {
                email: formData.email.trim().toLowerCase(),
                otpCode,
            });
            if (response.data?.success || response.status === 201) {
                setStep(3);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Invalid or expired verification code. Please try again.');
        } finally {
            setVerifyLoading(false);
        }
    };

    const handleResendOTP = async () => {
        if (!canResend || resendLoading) return;
        setError('');
        setSuccessMsg('');
        setResendLoading(true);

        try {
            const response = await api.post('/auth/resend-otp', { email: formData.email.trim().toLowerCase() });
            if (response.data?.success) {
                if (response.data.devOtp) {
                    setDevOtp(response.data.devOtp);
                }
                setSuccessMsg('A new 6-digit verification code has been sent to your email.');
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

    const inputClass =
        'w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200/90 focus:border-[#0F766E] focus:ring-2 focus:ring-teal-500/15 outline-none text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-all';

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
                        <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                        <span>Back to Home</span>
                    </button>

                    <div className="flex items-center gap-2.5 sm:gap-3">
                        <ThemeToggle variant="switch" />
                        <Link to="/login" className="text-xs font-semibold text-[#0F766E] hover:text-[#134E4A] transition-colors">
                            <span className="hidden sm:inline">Already have an account? </span>Sign In →
                        </Link>
                    </div>
                </div>
            </header>

            {/* Centered Registration Container */}
            <main className="w-full flex-1 flex flex-col items-center justify-center z-20 px-4 py-10">
                <div className="flex flex-col items-center text-center mb-6">
                    <div className="flex items-center gap-2.5 mb-2">
                        <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-teal-100 flex items-center justify-center shadow-2xs">
                            <img src={mentorLogLogo} alt="MentorLog Logo" className="w-6 h-6 object-contain" />
                        </div>
                        <span className="text-2xl font-black tracking-tight text-[#0F766E]">
                            MENTOR<span className="text-slate-900">LOG</span>
                        </span>
                    </div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                        Account Onboarding &amp; Profile Verification
                    </p>
                </div>

                <div className="w-full max-w-2xl bg-white border border-slate-200/85 rounded-2xl p-6 sm:p-8 shadow-[0_1px_3px_rgba(16,24,40,0.04),0_12px_32px_-8px_rgba(15,23,42,0.08)]">
                    {/* Stepper Progress Bar */}
                    <div className="flex items-center justify-between max-w-md mx-auto mb-7 px-2">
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
                                Account Info
                            </span>
                        </div>

                        <div className={`flex-1 h-0.5 mx-3 rounded-full ${step > 1 ? 'bg-[#0F766E]' : 'bg-slate-200'}`} />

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
                                Verify Email
                            </span>
                        </div>

                        <div className={`flex-1 h-0.5 mx-3 rounded-full ${step === 3 ? 'bg-[#0F766E]' : 'bg-slate-200'}`} />

                        <div className="flex items-center gap-2">
                            <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                                    step === 3
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-100 text-slate-400 border border-slate-200'
                                }`}
                            >
                                {step === 3 ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : '3'}
                            </div>
                            <span className={`text-xs font-semibold ${step === 3 ? 'text-emerald-600' : 'text-slate-400'}`}>
                                Complete
                            </span>
                        </div>
                    </div>

                    {error && (
                        <div className="mb-5 bg-rose-50 border border-rose-200 text-rose-700 p-3.5 rounded-xl text-xs flex items-center gap-2.5">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span className="font-medium">{error}</span>
                        </div>
                    )}

                    {successMsg && (
                        <div className="mb-5 bg-emerald-50 border border-emerald-200 text-emerald-700 p-3.5 rounded-xl text-xs flex items-center gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span className="font-medium">{successMsg}</span>
                        </div>
                    )}

                    {/* STEP 1: ACCOUNT INFORMATION FORM */}
                    {step === 1 && (
                        <>
                            <div className="flex items-center justify-between mb-5">
                                <div>
                                    <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">
                                        Create Account
                                    </h1>
                                    <p className="text-slate-500 text-xs mt-0.5">
                                        Complete your personal details and institutional profile
                                    </p>
                                </div>
                                <span className="px-3 py-1 bg-[#F0FDFA] text-[#0F766E] text-[11px] font-semibold rounded-full">
                                    Step 1 of 3
                                </span>
                            </div>

                            <form onSubmit={handleStep1Submit} className="space-y-4">
                                {/* SECTION 1: PERSONAL IDENTIFICATION */}
                                <div className="bg-[#F6F8FB] border border-slate-200/80 p-4 sm:p-5 rounded-2xl space-y-3.5">
                                    <div className="flex items-center gap-2 pb-2 border-b border-slate-200/70 text-xs font-bold text-[#0F766E]">
                                        <UserCircle className="w-4 h-4" /> Personal Identification
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Title *</label>
                                            <select
                                                name="member_title"
                                                value={formData.member_title}
                                                onChange={handleChange}
                                                required
                                                className={`${inputClass} cursor-pointer`}
                                            >
                                                <option value="Mr.">Mr.</option>
                                                <option value="Ms.">Ms.</option>
                                                <option value="Mrs.">Mrs.</option>
                                                <option value="Dr.">Dr.</option>
                                                <option value="Engr.">Engr.</option>
                                            </select>
                                        </div>

                                        <div className="sm:col-span-2">
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                                                <Hash className="w-3 h-3 text-[#0F766E]" /> I.D Number *
                                            </label>
                                            <input
                                                type="text"
                                                name="id_number"
                                                placeholder="000-000-000 or Student ID"
                                                value={formData.id_number}
                                                onChange={handleChange}
                                                required
                                                className={`${inputClass} font-mono`}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">First Name *</label>
                                            <input
                                                type="text"
                                                name="first_name"
                                                placeholder="John"
                                                value={formData.first_name}
                                                onChange={handleChange}
                                                required
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Middle Name</label>
                                            <input
                                                type="text"
                                                name="middle_name"
                                                placeholder="Smith"
                                                value={formData.middle_name}
                                                onChange={handleChange}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Last Name *</label>
                                            <input
                                                type="text"
                                                name="last_name"
                                                placeholder="Doe"
                                                value={formData.last_name}
                                                onChange={handleChange}
                                                required
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* SECTION 2: CONTACT & DEMOGRAPHICS */}
                                <div className="bg-[#F6F8FB] border border-slate-200/80 p-4 sm:p-5 rounded-2xl space-y-3.5">
                                    <div className="flex items-center gap-2 pb-2 border-b border-slate-200/70 text-xs font-bold text-[#0F766E]">
                                        <Mail className="w-4 h-4" /> Contact &amp; Demographics
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                                                <Mail className="w-3 h-3 text-[#0F766E]" /> Email Address *
                                            </label>
                                            <input
                                                type="email"
                                                name="email"
                                                placeholder="johndoe@example.com"
                                                value={formData.email}
                                                onChange={handleChange}
                                                required
                                                className={inputClass}
                                            />
                                        </div>

                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                                                <Phone className="w-3 h-3 text-[#0F766E]" /> Phone Number *
                                            </label>
                                            <input
                                                type="text"
                                                name="phone"
                                                placeholder="+639123456789"
                                                value={formData.phone}
                                                onChange={handleChange}
                                                required
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                                                <Calendar className="w-3 h-3 text-[#0F766E]" /> Date of Birth *
                                            </label>
                                            <input
                                                type="date"
                                                name="date_of_birth"
                                                value={formData.date_of_birth}
                                                onChange={handleChange}
                                                required
                                                className={inputClass}
                                            />
                                        </div>

                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Age</label>
                                            <input
                                                type="text"
                                                name="age"
                                                readOnly
                                                value={formData.age}
                                                placeholder="Auto"
                                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-[#0F766E] cursor-not-allowed"
                                            />
                                        </div>

                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Gender *</label>
                                            <select
                                                name="gender"
                                                value={formData.gender}
                                                onChange={handleChange}
                                                required
                                                className={`${inputClass} cursor-pointer`}
                                            >
                                                <option value="Male">Male</option>
                                                <option value="Female">Female</option>
                                                <option value="Other">Other</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Civil Status *</label>
                                            <select
                                                name="civil_status"
                                                value={formData.civil_status}
                                                onChange={handleChange}
                                                required
                                                className={`${inputClass} cursor-pointer`}
                                            >
                                                <option value="Single">Single</option>
                                                <option value="Married">Married</option>
                                                <option value="Divorced">Divorced</option>
                                            </select>
                                        </div>

                                        <div className="sm:col-span-2">
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                                                <MapPin className="w-3 h-3 text-[#0F766E]" /> Address *
                                            </label>
                                            <input
                                                type="text"
                                                name="address"
                                                placeholder="123 Mambaling Street, Cebu City"
                                                value={formData.address}
                                                onChange={handleChange}
                                                required
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* SECTION 3: ACADEMIC & SCHOOL DETAILS */}
                                <div className="bg-[#F6F8FB] border border-slate-200/80 p-4 sm:p-5 rounded-2xl space-y-3.5">
                                    <div className="flex items-center gap-2 pb-2 border-b border-slate-200/70 text-xs font-bold text-[#0F766E]">
                                        <School className="w-4 h-4" /> Academic Track
                                    </div>

                                    <div>
                                        <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                                            <School className="w-3 h-3 text-[#0F766E]" /> School / University *
                                        </label>
                                        <input
                                            type="text"
                                            name="school_name"
                                            placeholder="University of Cebu"
                                            value={formData.school_name}
                                            onChange={handleChange}
                                            required
                                            className={inputClass}
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                                                <BookOpen className="w-3 h-3 text-[#0F766E]" /> Course / Program
                                            </label>
                                            <input
                                                type="text"
                                                name="course"
                                                placeholder="BS Information Technology"
                                                value={formData.course}
                                                onChange={handleChange}
                                                className={inputClass}
                                            />
                                        </div>

                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Year Level</label>
                                            <input
                                                type="text"
                                                name="year_level"
                                                placeholder="4th Year"
                                                value={formData.year_level}
                                                onChange={handleChange}
                                                className={inputClass}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* SECTION 4: ACCOUNT CREDENTIALS & IT POSITION */}
                                <div className="bg-[#F6F8FB] border border-slate-200/80 p-4 sm:p-5 rounded-2xl space-y-3.5">
                                    <div className="flex items-center gap-2 pb-2 border-b border-slate-200/70 text-xs font-bold text-[#0F766E]">
                                        <Lock className="w-4 h-4" /> Account Credentials &amp; Role
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Role *</label>
                                            <select
                                                name="role"
                                                value={formData.role}
                                                onChange={handleChange}
                                                className={`${inputClass} cursor-pointer`}
                                            >
                                                <option value="student">Student (OJT Intern)</option>
                                                <option value="admin">Administrator / Supervisor</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                                                <Briefcase className="w-3.5 h-3.5 text-[#0F766E]" /> IT Track *
                                            </label>
                                            <select
                                                name="it_position"
                                                value={formData.it_position}
                                                onChange={handleChange}
                                                required
                                                className={`${inputClass} cursor-pointer`}
                                            >
                                                {IT_POSITIONS.map((pos, idx) => (
                                                    <option key={idx} value={pos}>
                                                        {pos}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                        <div>
                                            <div className="flex items-center justify-between mb-1">
                                                <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                                                    <Lock className="w-3 h-3 text-[#0F766E]" /> Password *
                                                </label>
                                                {strength.label && (
                                                    <span className={`text-[10px] font-semibold ${strength.textColor}`}>
                                                        {strength.label}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="relative">
                                                <input
                                                    type={showPassword ? 'text' : 'password'}
                                                    name="password"
                                                    placeholder="••••••••"
                                                    value={formData.password}
                                                    onChange={handleChange}
                                                    required
                                                    className={`${inputClass} pr-10`}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                                >
                                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-3 gap-1.5 mt-2">
                                                <div className={`h-1.5 rounded-full ${strength.score >= 1 ? strength.barColor : 'bg-slate-200'}`} />
                                                <div className={`h-1.5 rounded-full ${strength.score >= 2 ? strength.barColor : 'bg-slate-200'}`} />
                                                <div className={`h-1.5 rounded-full ${strength.score >= 3 ? strength.barColor : 'bg-slate-200'}`} />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1.5">
                                                <Lock className="w-3 h-3 text-[#0F766E]" /> Confirm Password *
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type={showConfirmPassword ? 'text' : 'password'}
                                                    name="confirmPassword"
                                                    placeholder="••••••••"
                                                    value={confirmPassword}
                                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                                    required
                                                    className={`${inputClass} pr-10`}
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
                                    </div>

                                    {formData.role === 'admin' && (
                                        <div className="space-y-1.5 pt-1">
                                            <label className="text-[11px] font-semibold text-indigo-700 flex items-center gap-1.5">
                                                <Key className="w-3.5 h-3.5" /> Admin Reference Code *
                                            </label>
                                            <input
                                                type="text"
                                                name="adminCode"
                                                value={formData.adminCode}
                                                placeholder="Enter ADM-XXXX-XXXX"
                                                onChange={handleChange}
                                                required={formData.role === 'admin'}
                                                className="w-full px-3.5 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 focus:bg-white focus:border-indigo-500 outline-none text-xs font-mono tracking-widest text-indigo-900"
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* Hidden Honeypot Anti-Spam Field */}
                                <div className="sr-only" aria-hidden="true">
                                    <label htmlFor="register-website">Website</label>
                                    <input
                                        id="register-website"
                                        type="text"
                                        name="website"
                                        tabIndex={-1}
                                        autoComplete="off"
                                        value={honeypot}
                                        onChange={(e) => setHoneypot(e.target.value)}
                                    />
                                </div>

                                <p className="text-[11px] text-slate-600 text-center leading-relaxed">
                                    By creating an account, you agree to our{' '}
                                    <Link to="/terms" className="text-[#0F766E] font-semibold hover:underline">
                                        Terms &amp; Conditions
                                    </Link>{' '}
                                    and{' '}
                                    <Link to="/privacy" className="text-[#0F766E] font-semibold hover:underline">
                                        Privacy Policy
                                    </Link>
                                    .
                                </p>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full mt-2 bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-teal-900/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer text-sm flex items-center justify-center gap-2"
                                >
                                    <span>{loading ? 'Sending Verification Code...' : 'Continue to Email Verification'}</span>
                                    {!loading && <ArrowRight className="w-4 h-4" />}
                                </button>
                            </form>
                        </>
                    )}

                    {/* STEP 2: VERIFY EMAIL SCREEN */}
                    {step === 2 && (
                        <div className="text-center space-y-5 py-2 max-w-md mx-auto">
                            <div className="mx-auto w-14 h-14 bg-[#F0FDFA] border border-teal-100 text-[#0F766E] rounded-2xl flex items-center justify-center">
                                <ShieldCheck className="w-7 h-7" />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold text-slate-900 tracking-tight">Verify Your Email</h2>
                                <p className="text-slate-500 text-xs mt-1">
                                    We sent a 6-digit code to <span className="text-[#0F766E] font-semibold">{formData.email}</span>
                                </p>
                                <p className="text-[11px] text-slate-400 mt-1">
                                    Please check your <strong>Primary Inbox</strong>, <strong>Spam</strong>, or <strong>All Mail</strong> folder.
                                </p>
                            </div>

                            {devOtp && (
                                <div className="bg-[#F0FDFA] border border-teal-200 rounded-xl p-3 text-xs text-blue-800 flex items-center justify-between gap-2 text-left">
                                    <div>
                                        <p className="text-[10px] uppercase font-bold text-[#0F766E] tracking-wider">Dev Mode Active</p>
                                        <p className="text-xs text-slate-700">
                                            Code: <strong className="font-mono text-[#0F766E] text-sm tracking-widest">{devOtp}</strong>
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const digits = devOtp.split('').slice(0, 6);
                                            setOtpDigits(digits);
                                            otpInputRefs.current[5]?.focus();
                                        }}
                                        className="text-xs bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition-all"
                                    >
                                        Auto-Fill
                                    </button>
                                </div>
                            )}

                            <form onSubmit={handleVerifyOTP} className="space-y-5">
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
                                        Code expires: <strong className="text-slate-900 tabular-nums">{formatTimer(expiryTimer)}</strong>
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
                                        {resendLoading ? 'Resending...' : canResend ? 'Resend' : `${resendTimer}s`}
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    disabled={verifyLoading}
                                    className="w-full bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-teal-900/15 disabled:opacity-50 cursor-pointer text-sm"
                                >
                                    {verifyLoading ? 'Verifying Code...' : 'Verify & Create Account'}
                                </button>
                            </form>
                        </div>
                    )}

                    {/* STEP 3: REGISTRATION COMPLETE */}
                    {step === 3 && (
                        <div className="text-center space-y-5 py-4 max-w-md mx-auto">
                            <div className="mx-auto w-16 h-16 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl flex items-center justify-center">
                                <Check className="w-8 h-8 stroke-[2.8]" />
                            </div>

                            <div>
                                <h2 className="text-xl font-bold text-slate-900 tracking-tight">Account Verified!</h2>
                                <p className="text-slate-500 text-xs mt-1">
                                    Your email <strong className="text-slate-800">{formData.email}</strong> has been successfully verified.
                                </p>
                            </div>

                            <button
                                onClick={() => navigate('/login')}
                                className="w-full bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-teal-900/15 cursor-pointer text-sm"
                            >
                                Continue to Sign In →
                            </button>
                        </div>
                    )}

                    {/* FOOTER REDIRECT */}
                    {step === 1 && (
                        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
                            <p className="text-xs font-medium text-slate-500">
                                Already registered?{' '}
                                <Link to="/login" className="text-[#0F766E] font-semibold hover:underline">
                                    Sign In to Portal
                                </Link>
                            </p>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};

export default Register;
