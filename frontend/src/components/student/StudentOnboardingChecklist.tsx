import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import {
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Compass,
    FileCheck2,
    BookOpen,
    Sparkles,
    UserCheck,
    X,
    ArrowRight,
    Smartphone,
} from 'lucide-react';

interface StudentOnboardingChecklistProps {
    studentProfile: any;
    attendanceCount: number;
    isClockedIn: boolean;
    onFocusClockIn: () => void;
    tourOpen: boolean;
    onOpenTour: () => void;
    onCloseTour: () => void;
}

interface TourSlide {
    badge: string;
    title: string;
    description: string;
    tip: string;
    routeLabel: string;
    routePath: string | null;
    icon: React.ReactNode;
}

export const StudentOnboardingChecklist = ({
    studentProfile,
    attendanceCount,
    isClockedIn,
    onFocusClockIn,
    tourOpen,
    onOpenTour,
    onCloseTour,
}: StudentOnboardingChecklistProps) => {
    const navigate = useNavigate();
    const userId = studentProfile?.id || localStorage.getItem('userId') || 'guest';
    const dismissKey = `mentorlog_onboarding_dismissed_${userId}`;

    const [dismissed, setDismissed] = useState<boolean>(() => {
        return localStorage.getItem(dismissKey) === 'true';
    });
    const [hasDocuments, setHasDocuments] = useState(false);
    const [hasJournal, setHasJournal] = useState(false);
    const [loadedExtras, setLoadedExtras] = useState(false);
    const [tourStep, setTourStep] = useState(0);

    useEffect(() => {
        setDismissed(localStorage.getItem(dismissKey) === 'true');
    }, [dismissKey]);

    useEffect(() => {
        let active = true;
        const loadOnboardingProgress = async () => {
            try {
                const [docsRes, journalsRes] = await Promise.allSettled([
                    api.get('/documents/my-submissions'),
                    api.get('/journals/my-journals'),
                ]);

                if (!active) return;

                if (docsRes.status === 'fulfilled') {
                    const list = Array.isArray(docsRes.value.data)
                        ? docsRes.value.data
                        : docsRes.value.data?.data || [];
                    setHasDocuments(list.length > 0);
                }

                if (journalsRes.status === 'fulfilled') {
                    const list = Array.isArray(journalsRes.value.data)
                        ? journalsRes.value.data
                        : journalsRes.value.data?.data || [];
                    setHasJournal(list.length > 0);
                }
            } finally {
                if (active) setLoadedExtras(true);
            }
        };

        loadOnboardingProgress();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!tourOpen) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCloseTour();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [tourOpen, onCloseTour]);

    const hasProfileComplete = useMemo(() => {
        if (!studentProfile) return false;
        const fields = [
            studentProfile.phone || studentProfile.contact_number,
            studentProfile.course || studentProfile.program,
            studentProfile.company_name || studentProfile.supervisor_name || studentProfile.emergency_contact_name,
        ];
        return fields.filter(Boolean).length >= 2;
    }, [studentProfile]);

    const hasFirstShift = attendanceCount > 0 || isClockedIn;

    const steps = useMemo(
        () => [
            {
                id: 'profile',
                stepNum: '01',
                title: 'Complete Your Profile',
                desc: 'Add your academic track, emergency contact, and supervisor info.',
                done: hasProfileComplete,
                cta: 'Open Profile',
                icon: <UserCheck className="w-4 h-4" />,
                action: () => navigate('/student-profile'),
            },
            {
                id: 'documents',
                stepNum: '02',
                title: 'Upload MOA / Waiver',
                desc: 'Submit your compliance documents in the Student Vault.',
                done: hasDocuments,
                cta: 'Open Vault',
                icon: <FileCheck2 className="w-4 h-4" />,
                action: () => navigate('/submissions'),
            },
            {
                id: 'shift',
                stepNum: '03',
                title: 'Clock Your First Shift',
                desc: 'Click Begin Shift between 7:30–8:00 AM to log Present hours.',
                done: hasFirstShift,
                cta: 'Go to Clock-In',
                icon: <Clock className="w-4 h-4" />,
                action: onFocusClockIn,
            },
            {
                id: 'journal',
                stepNum: '04',
                title: 'Submit Week 1 Journal',
                desc: 'Record your weekly tasks & skills for mentor sign-off.',
                done: hasJournal,
                cta: 'Write Journal',
                icon: <BookOpen className="w-4 h-4" />,
                action: () => navigate('/weekly-journal'),
            },
        ],
        [hasProfileComplete, hasDocuments, hasFirstShift, hasJournal, navigate, onFocusClockIn]
    );

    const completedCount = steps.filter((s) => s.done).length;
    const progressPct = Math.round((completedCount / steps.length) * 100);
    const allDone = completedCount === steps.length;

    const tourSlides: TourSlide[] = [
        {
            badge: 'Step 1 of 4 • Attendance',
            title: 'One-Tap Daily Shift Clock-In',
            description:
                'Click "Begin Shift" on your Student Dashboard at the start of your duty. Clocking in between 7:30 AM and 8:00 AM marks you Present automatically, and MentorLog computes your daily credited hours and Form 48 DTR.',
            tip: 'Need to fix a missed log? Use the Manual Attendance Request button right above your attendance table.',
            routeLabel: 'Stay on Dashboard',
            routePath: null,
            icon: <Clock className="w-6 h-6 text-[#0F766E]" />,
        },
        {
            badge: 'Step 2 of 4 • Compliance Vault',
            title: 'Track MOA, Waiver & Medical Files',
            description:
                'Upload all required pre-OJT compliance files in the Submissions Vault. You can track Pending, Approved, and Rejected statuses in real time — and immediately re-upload if your coordinator leaves feedback.',
            tip: 'Keep PDF or clear photo copies ready so your coordinator can verify them on the first pass.',
            routeLabel: 'Go to Submissions',
            routePath: '/submissions',
            icon: <FileCheck2 className="w-6 h-6 text-sky-600" />,
        },
        {
            badge: 'Step 3 of 4 • Weekly Journal',
            title: 'Weekly Narrative Accomplishment Journal',
            description:
                'At the end of every week, summarize your tasks completed, key skills learned, and challenges faced. Your OJT coordinator or mentor can review, add comments, and sign off directly in MentorLog.',
            tip: 'Jot down short daily notes so writing your weekly summary takes less than 5 minutes.',
            routeLabel: 'Open Weekly Journal',
            routePath: '/weekly-journal',
            icon: <BookOpen className="w-6 h-6 text-indigo-600" />,
        },
        {
            badge: 'Step 4 of 4 • Mobile & Shortcuts',
            title: 'Install MentorLog on Your Phone',
            description:
                'MentorLog works like a native mobile app! Tap "Add to Home Screen" on Android or Safari Share → Add to Home Screen on iPhone for instant 1-tap clock-in. On desktop, press Ctrl+K / Cmd+K anytime to jump between pages.',
            tip: 'You can replay this Quick Tour anytime from the compass icon on your Dashboard header.',
            routeLabel: 'Review My Profile',
            routePath: '/student-profile',
            icon: <Smartphone className="w-6 h-6 text-emerald-600" />,
        },
    ];

    const handleDismiss = () => {
        localStorage.setItem(dismissKey, 'true');
        setDismissed(true);
    };

    const currentSlide = tourSlides[tourStep];

    return (
        <>
            {/* Onboarding Checklist Card */}
            {loadedExtras && !dismissed && (
                <div className="bg-white rounded-2xl border border-teal-200/80 shadow-[0_1px_3px_rgba(16,24,40,0.04)] overflow-hidden">
                    <div className="px-5 py-4 bg-linear-to-r from-[#F0FDFA] via-white to-white border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shadow-xs shrink-0">
                                <Sparkles className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h2 className="text-sm font-bold text-slate-900">
                                        {allDone ? 'OJT Onboarding Complete!' : 'Getting Started with MentorLog'}
                                    </h2>
                                    <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[10px] font-bold tabular-nums">
                                        {completedCount} / {steps.length} done ({progressPct}%)
                                    </span>
                                </div>
                                <p className="text-[11.5px] text-slate-500 mt-0.5">
                                    {allDone
                                        ? 'Great job! You have completed every Day-1 OJT milestone.'
                                        : 'Complete these 4 quick steps so your OJT records stay verified from day one.'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                            <button
                                type="button"
                                onClick={() => {
                                    setTourStep(0);
                                    onOpenTour();
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50/80 hover:bg-teal-100/80 border border-teal-200/80 text-[#0F766E] text-xs font-semibold transition-colors cursor-pointer"
                            >
                                <Compass className="w-3.5 h-3.5" />
                                <span>Quick Tour</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleDismiss}
                                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                title="Hide checklist"
                                aria-label="Hide onboarding checklist"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Thin Progress Track */}
                    <div className="w-full h-1 bg-slate-100">
                        <div
                            className="h-full bg-[#0F766E] transition-all duration-500 ease-out"
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>

                    {/* 4-Step Grid */}
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                        {steps.map((step) => (
                            <button
                                key={step.id}
                                type="button"
                                onClick={step.action}
                                className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 cursor-pointer group ${
                                    step.done
                                        ? 'bg-emerald-50/50 border-emerald-200/80 hover:border-emerald-300'
                                        : 'bg-[#F6F8FB] border-slate-200/80 hover:border-teal-300 hover:bg-white hover:shadow-xs'
                                }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div
                                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                            step.done
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : 'bg-white border border-slate-200/80 text-[#0F766E]'
                                        }`}
                                    >
                                        {step.done ? <CheckCircle2 className="w-4 h-4" /> : step.icon}
                                    </div>
                                    <span
                                        className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                            step.done
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : 'bg-white border border-slate-200 text-slate-400'
                                        }`}
                                    >
                                        {step.done ? 'Done' : `Step ${step.stepNum}`}
                                    </span>
                                </div>

                                <div>
                                    <h3
                                        className={`text-xs font-bold leading-snug ${
                                            step.done ? 'text-emerald-900 line-through decoration-emerald-400/70' : 'text-slate-900'
                                        }`}
                                    >
                                        {step.title}
                                    </h3>
                                    <p className="text-[11px] text-slate-500 leading-relaxed mt-1">
                                        {step.desc}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between pt-1 text-[11px] font-semibold">
                                    <span className={step.done ? 'text-emerald-700' : 'text-[#0F766E]'}>
                                        {step.done ? 'Completed' : step.cta}
                                    </span>
                                    <ArrowRight
                                        className={`w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 ${
                                            step.done ? 'text-emerald-600' : 'text-[#0F766E]'
                                        }`}
                                    />
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Interactive 4-Step Guided Tour Modal */}
            {tourOpen && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={onCloseTour}
                    role="dialog"
                    aria-modal="true"
                    aria-label="MentorLog Interactive Quick Tour"
                >
                    <div
                        className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="px-6 py-4 bg-[#F6F8FB] border-b border-slate-100 flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50/80 border border-teal-200 text-[#0F766E] text-[11px] font-bold">
                                <Compass className="w-3.5 h-3.5" />
                                <span>{currentSlide.badge}</span>
                            </span>
                            <button
                                type="button"
                                onClick={onCloseTour}
                                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                aria-label="Close tour"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-6 sm:p-7">
                            <div className="w-12 h-12 rounded-2xl bg-teal-50/80 border border-teal-100 flex items-center justify-center mb-4">
                                {currentSlide.icon}
                            </div>

                            <h3 className="text-lg font-extrabold text-slate-900 tracking-tight mb-2">
                                {currentSlide.title}
                            </h3>
                            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mb-4">
                                {currentSlide.description}
                            </p>

                            <div className="p-3.5 rounded-xl bg-[#F6F8FB] border border-slate-200/80 text-[11.5px] text-slate-600 leading-relaxed">
                                <strong className="text-[#0F766E]">Pro Tip: </strong>
                                {currentSlide.tip}
                            </div>

                            {/* Step Indicators */}
                            <div className="flex items-center justify-center gap-1.5 mt-6">
                                {tourSlides.map((_, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => setTourStep(idx)}
                                        aria-label={`Go to tour step ${idx + 1}`}
                                        className={`h-2 rounded-full transition-all cursor-pointer ${
                                            idx === tourStep ? 'w-7 bg-[#0F766E]' : 'w-2 bg-slate-200 hover:bg-slate-300'
                                        }`}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Footer Navigation */}
                        <div className="px-6 py-4 bg-[#F6F8FB] border-t border-slate-100 flex items-center justify-between gap-3">
                            <button
                                type="button"
                                disabled={tourStep === 0}
                                onClick={() => setTourStep((s) => Math.max(0, s - 1))}
                                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                            >
                                <ChevronLeft className="w-3.5 h-3.5" />
                                <span>Back</span>
                            </button>

                            <div className="flex items-center gap-2">
                                {currentSlide.routePath && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const path = currentSlide.routePath!;
                                            onCloseTour();
                                            navigate(path);
                                        }}
                                        className="px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50/80 hover:bg-teal-100/70 text-[#0F766E] text-xs font-semibold cursor-pointer transition-colors"
                                    >
                                        {currentSlide.routeLabel}
                                    </button>
                                )}

                                {tourStep < tourSlides.length - 1 ? (
                                    <button
                                        type="button"
                                        onClick={() => setTourStep((s) => Math.min(tourSlides.length - 1, s + 1))}
                                        className="inline-flex items-center gap-1 px-4 py-2 rounded-xl ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold cursor-pointer transition-colors"
                                    >
                                        <span>Next</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={onCloseTour}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold cursor-pointer transition-colors"
                                    >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>Finish Tour</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};
