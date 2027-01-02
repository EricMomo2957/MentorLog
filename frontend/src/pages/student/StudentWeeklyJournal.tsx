import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { getStudentSettings } from './StudentSettings';
import { playPortalChime } from '../../utils/soundEffects';
import { 
    BookOpen, Calendar, Clock, CheckCircle2, AlertCircle, 
    Star, Send, RefreshCw, FileText, ChevronRight, Award, MessageSquare, AlertTriangle, Printer, Sparkles
} from 'lucide-react';

interface DailyNoteItem {
    id: number;
    log_date: string;
    summary: string;
    mood?: string;
    blockers?: string | null;
}

interface JournalEntry {
    id: number;
    week_number: number;
    start_date: string;
    end_date: string;
    total_hours_rendered: number;
    tasks_completed: string;
    skills_acquired: string | null;
    challenges_and_solutions: string | null;
    plan_next_week: string | null;
    attachment_url: string | null;
    status: 'Submitted' | 'Approved' | 'Needs Revision';
    mentor_feedback: string | null;
    mentor_rating: number | null;
    submitted_at: string;
    reviewed_at: string | null;
}

const JOURNAL_DRAFT_KEY = 'mentorlog_draft_journal';

const readJournalDraft = () => {
    if (!getStudentSettings().autoSaveDrafts) return null;
    try {
        const raw = localStorage.getItem(JOURNAL_DRAFT_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const StudentWeeklyJournal = () => {
    const initialDraft = readJournalDraft();
    const [journals, setJournals] = useState<JournalEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [selectedJournal, setSelectedJournal] = useState<JournalEntry | null>(null);

    // Form states
    const [weekNumber, setWeekNumber] = useState<number>(1);
    const [startDate, setStartDate] = useState<string>(() => {
        const d = new Date();
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
        return new Date(d.setDate(diff)).toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState<string>(() => {
        const d = new Date();
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1) + 4; // Friday
        return new Date(d.setDate(diff)).toISOString().split('T')[0];
    });
    const [hoursRendered, setHoursRendered] = useState<number>(40);
    const [tasksCompleted, setTasksCompleted] = useState<string>(initialDraft?.tasksCompleted || '');
    const [skillsAcquired, setSkillsAcquired] = useState<string>(initialDraft?.skillsAcquired || '');
    const [challengesSolutions, setChallengesSolutions] = useState<string>(initialDraft?.challengesSolutions || '');
    const [planNextWeek, setPlanNextWeek] = useState<string>(initialDraft?.planNextWeek || '');

    useEffect(() => {
        if (!getStudentSettings().autoSaveDrafts) {
            localStorage.removeItem(JOURNAL_DRAFT_KEY);
            return;
        }
        if (tasksCompleted.trim() || skillsAcquired.trim() || challengesSolutions.trim() || planNextWeek.trim()) {
            localStorage.setItem(
                JOURNAL_DRAFT_KEY,
                JSON.stringify({ tasksCompleted, skillsAcquired, challengesSolutions, planNextWeek })
            );
        } else {
            localStorage.removeItem(JOURNAL_DRAFT_KEY);
        }
    }, [tasksCompleted, skillsAcquired, challengesSolutions, planNextWeek]);
    const [statusFilter, setStatusFilter] = useState<'All' | 'Submitted' | 'Approved' | 'Needs Revision'>('All');
    const [dailyNotes, setDailyNotes] = useState<DailyNoteItem[]>([]);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);

    const fetchJournals = useCallback(async () => {
        try {
            setLoading(true);
            const [res, notesRes] = await Promise.allSettled([
                api.get('/journals/my-journals'),
                api.get('/daily/work-logs/mine'),
            ]);
            if (res.status === 'fulfilled' && res.value.data?.success && Array.isArray(res.value.data.data)) {
                setJournals(res.value.data.data);
                if (res.value.data.data.length > 0) {
                    const nextWeek = Math.max(...res.value.data.data.map((j: JournalEntry) => Number(j.week_number))) + 1;
                    setWeekNumber(nextWeek <= 24 ? nextWeek : 24);
                }
            }
            if (notesRes.status === 'fulfilled' && notesRes.value.data?.success) {
                setDailyNotes(notesRes.value.data.data || []);
            }
        } catch (err) {
            console.error("Failed to fetch journals", err);
        } finally {
            setLoading(false);
        }
    }, []);

    const handleAutoFillFromDailyNotes = () => {
        if (dailyNotes.length === 0) {
            setToast({
                message: 'No Daily Work Logs found yet. Save quick daily notes on your Student Dashboard first!',
                type: 'warning',
            });
            return;
        }

        const inRange = dailyNotes
            .filter((n) => n.log_date >= startDate && n.log_date <= endDate)
            .sort((a, b) => a.log_date.localeCompare(b.log_date));

        const chosen = inRange.length > 0
            ? inRange
            : [...dailyNotes].slice(0, 5).sort((a, b) => a.log_date.localeCompare(b.log_date));

        const compiledTasks = chosen
            .map((n) => {
                const d = new Date(n.log_date + 'T00:00:00');
                const dayLabel = isNaN(d.getTime())
                    ? n.log_date
                    : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                return `[${dayLabel}]\n${n.summary.trim()}`;
            })
            .join('\n\n');

        const compiledBlockers = chosen
            .filter((n) => n.blockers && n.blockers.trim())
            .map((n) => `• (${n.log_date}) ${n.blockers!.trim()}`)
            .join('\n');

        setTasksCompleted((prev) => (prev.trim() ? `${prev.trim()}\n\n${compiledTasks}` : compiledTasks));
        if (compiledBlockers) {
            setChallengesSolutions((prev) => (prev.trim() ? `${prev.trim()}\n${compiledBlockers}` : compiledBlockers));
        }

        setToast({
            message: `Auto-filled from ${chosen.length} daily work note${chosen.length === 1 ? '' : 's'}! Review and submit when ready.`,
            type: 'success',
        });
    };

    useEffect(() => {
        fetchJournals();
    }, [fetchJournals]);

    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => setToast(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    const handleLoadForEdit = (journal: JournalEntry) => {
        setSelectedJournal(journal);
        setWeekNumber(journal.week_number);
        setStartDate(journal.start_date.split('T')[0]);
        setEndDate(journal.end_date.split('T')[0]);
        setHoursRendered(Number(journal.total_hours_rendered) || 0);
        setTasksCompleted(journal.tasks_completed || '');
        setSkillsAcquired(journal.skills_acquired || '');
        setChallengesSolutions(journal.challenges_and_solutions || '');
        setPlanNextWeek(journal.plan_next_week || '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleResetForm = () => {
        localStorage.removeItem(JOURNAL_DRAFT_KEY);
        setSelectedJournal(null);
        setTasksCompleted('');
        setSkillsAcquired('');
        setChallengesSolutions('');
        setPlanNextWeek('');
        const nextWeek = journals.length > 0 ? Math.max(...journals.map(j => Number(j.week_number))) + 1 : 1;
        setWeekNumber(nextWeek <= 24 ? nextWeek : 24);
    };

    const handleSubmitJournal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!tasksCompleted.trim()) {
            setToast({ message: "Please describe the tasks and activities you completed this week.", type: 'warning' });
            return;
        }

        try {
            setSubmitting(true);
            const res = await api.post('/journals/submit', {
                week_number: weekNumber,
                start_date: startDate,
                end_date: endDate,
                total_hours_rendered: hoursRendered,
                tasks_completed: tasksCompleted.trim(),
                skills_acquired: skillsAcquired.trim(),
                challenges_and_solutions: challengesSolutions.trim(),
                plan_next_week: planNextWeek.trim()
            });

            if (res.data?.success) {
                playPortalChime('success');
                setToast({ message: res.data.message || "Accomplishment Journal submitted successfully!", type: 'success' });
                handleResetForm();
                fetchJournals();
            } else {
                setToast({ message: res.data?.message || "Submission failed", type: 'error' });
            }
        } catch (err: any) {
            setToast({ message: err.response?.data?.message || err.message || "Failed to submit journal.", type: 'error' });
        } finally {
            setSubmitting(false);
        }
    };

    const formatDate = (dateStr?: string | null) => {
        if (!dateStr) return '--';
        const clean = dateStr.split('T')[0];
        const d = new Date(clean + 'T00:00:00');
        return isNaN(d.getTime()) ? clean : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const handlePrintJournal = (j: JournalEntry) => {
        const w = window.open('', '_blank', 'width=760,height=680');
        if (!w) return;
        w.document.write(`
            <html><head><title>Weekly Journal #${j.week_number}</title>
            <style>
                body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #0f172a; line-height: 1.5; }
                h1 { color: #134E4A; font-size: 20px; margin: 0 0 6px; }
                .meta { color: #64748b; font-size: 12px; margin-bottom: 18px; }
                .sec { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin-bottom: 12px; background: #f8fafc; }
                .sec h3 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; color: #0F766E; }
                .sec p { margin: 0; font-size: 13px; white-space: pre-wrap; }
            </style></head><body>
            <h1>MentorLog Weekly Accomplishment Journal — Week #${j.week_number}</h1>
            <div class="meta">Period: ${formatDate(j.start_date)} to ${formatDate(j.end_date)} • Rendered: ${j.total_hours_rendered} hrs • Status: ${j.status}${j.mentor_rating ? ` • Rating: ${j.mentor_rating}/5` : ''}</div>
            <div class="sec"><h3>1. Detailed Tasks &amp; Activities Completed</h3><p>${j.tasks_completed || '—'}</p></div>
            <div class="sec"><h3>2. Technical Skills &amp; Tools Acquired</h3><p>${j.skills_acquired || '—'}</p></div>
            <div class="sec"><h3>3. Challenges &amp; Solutions</h3><p>${j.challenges_and_solutions || '—'}</p></div>
            <div class="sec"><h3>4. Plan for Next Week</h3><p>${j.plan_next_week || '—'}</p></div>
            ${j.mentor_feedback ? `<div class="sec"><h3>Mentor Sign-Off Remarks</h3><p>${j.mentor_feedback}</p></div>` : ''}
            </body></html>
        `);
        w.document.close();
        w.focus();
        w.print();
    };

    const filteredJournals = journals.filter((j) => statusFilter === 'All' || j.status === statusFilter);

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Toast System */}
            {toast && (
                <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 ${
                    toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 
                    toast.type === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-800' :
                    'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                    {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : 
                     toast.type === 'warning' ? <AlertTriangle className="w-4 h-4 text-amber-600" /> :
                     <AlertCircle className="w-4 h-4 text-rose-600" />}
                    <span>{toast.message}</span>
                </div>
            )}

            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <BookOpen className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Weekly Accomplishment Journal
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                OJT Documentation
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Document weekly tasks, technical competencies, challenges, and receive formal mentor sign-offs &amp; star ratings.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <span className="px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-xs font-bold tabular-nums">
                        {journals.length} Submitted Entries
                    </span>
                </div>
            </div>

            {/* 2-Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Form: Draft / Submit Journal (7 cols) */}
                <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div>
                            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                                <FileText className="w-4 h-4 text-[#0F766E]" />
                                {selectedJournal ? `Edit Week #${selectedJournal.week_number} Accomplishment Journal` : 'New Weekly Accomplishment Journal'}
                            </h2>
                            <p className="text-[11px] text-slate-500">Record your weekly achievements and progress for OJT faculty review.</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleAutoFillFromDailyNotes}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 hover:bg-[#0F766E] text-[#0F766E] hover:text-white border border-teal-200 hover:border-[#0F766E] text-[11px] font-bold transition-all cursor-pointer shadow-2xs"
                                title="Compile your Mon–Fri Daily Work Logs into this weekly journal"
                            >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Auto-Fill Daily Notes ({dailyNotes.length})</span>
                            </button>
                            {selectedJournal && (
                                <button
                                    type="button"
                                    onClick={handleResetForm}
                                    className="text-xs text-[#0F766E] hover:text-[#134E4A] font-semibold underline cursor-pointer"
                                >
                                    Clear Selection
                                </button>
                            )}
                        </div>
                    </div>

                    <form onSubmit={handleSubmitJournal} className="space-y-4">
                        {/* Row 1: Week Number & Hours Rendered */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                                    Week Number <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    value={weekNumber}
                                    onChange={(e) => setWeekNumber(Number(e.target.value))}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:border-[#0F766E]"
                                >
                                    {Array.from({ length: 24 }, (_, i) => i + 1).map((w) => (
                                        <option key={w} value={w}>Week #{w}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                                    Start Date (Mon) <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <Calendar className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="date"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        required
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                                    End Date (Fri/Sat) <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <Calendar className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        required
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Hours Rendered */}
                        <div>
                            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                                Total Hours Rendered This Week
                            </label>
                            <div className="relative">
                                <Clock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="number"
                                    min="0"
                                    max="80"
                                    step="0.5"
                                    value={hoursRendered}
                                    onChange={(e) => setHoursRendered(Number(e.target.value))}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:border-[#0F766E]"
                                    placeholder="e.g. 40.0"
                                />
                            </div>
                        </div>

                        {/* Section 1: Tasks Completed */}
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-[11px] font-bold text-slate-700 uppercase flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-[#0F766E]"></span>
                                    1. Detailed Tasks & Activities Completed <span className="text-rose-500">*</span>
                                </label>
                                <span className="text-[10px] text-slate-400 font-mono">{tasksCompleted.length} chars</span>
                            </div>
                            <textarea
                                rows={4}
                                value={tasksCompleted}
                                onChange={(e) => setTasksCompleted(e.target.value)}
                                required
                                placeholder="Describe daily duties, modules developed, support tickets resolved, reports drafted, or client meetings attended..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-[#0F766E] leading-relaxed"
                            />
                        </div>

                        {/* Section 2: Skills & Competencies */}
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-[11px] font-bold text-slate-700 uppercase flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                                    2. Technical Skills & Tools Acquired
                                </label>
                                <span className="text-[10px] text-slate-400 font-mono">{skillsAcquired.length} chars</span>
                            </div>
                            <textarea
                                rows={3}
                                value={skillsAcquired}
                                onChange={(e) => setSkillsAcquired(e.target.value)}
                                placeholder="e.g. React.js Hooks, MySQL query indexing, Git rebase workflows, Linux server management..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-[#0F766E] leading-relaxed"
                            />
                        </div>

                        {/* Section 3: Challenges & Solutions */}
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-[11px] font-bold text-slate-700 uppercase flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                                    3. Challenges Encountered & Solutions Applied
                                </label>
                                <span className="text-[10px] text-slate-400 font-mono">{challengesSolutions.length} chars</span>
                            </div>
                            <textarea
                                rows={3}
                                value={challengesSolutions}
                                onChange={(e) => setChallengesSolutions(e.target.value)}
                                placeholder="e.g. Encountered CORS issues on API endpoint; solved by configuring proxy and verifying JWT tokens..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-[#0F766E] leading-relaxed"
                            />
                        </div>

                        {/* Section 4: Plan Next Week */}
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-[11px] font-bold text-slate-700 uppercase flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                                    4. Objectives & Learning Directives for Next Week
                                </label>
                                <span className="text-[10px] text-slate-400 font-mono">{planNextWeek.length} chars</span>
                            </div>
                            <textarea
                                rows={3}
                                value={planNextWeek}
                                onChange={(e) => setPlanNextWeek(e.target.value)}
                                placeholder="e.g. Complete User Profile modal, conduct integration tests, and shadow senior database admin..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-[#0F766E] leading-relaxed"
                            />
                        </div>

                        {/* Submit Button */}
                        <div className="pt-2 flex justify-end">
                            <button
                                type="submit"
                                disabled={submitting}
                                className="px-6 py-2.5 ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
                            >
                                {submitting ? (
                                    <>
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                        <span>Saving Journal...</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-3.5 h-3.5" />
                                        <span>{selectedJournal ? 'Update Journal Entry' : 'Submit Accomplishment Journal'}</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Right Column: Submitted Journals Timeline & Mentor Sign-Offs (5 cols) */}
                <div className="lg:col-span-5 space-y-4">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 gap-2 flex-wrap">
                            <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                <Award className="w-4 h-4 text-amber-500" />
                                Journal History &amp; Sign-Offs
                            </h3>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Submitted' | 'Approved' | 'Needs Revision')}
                                className="bg-slate-50 border border-slate-200 rounded-full px-2.5 py-1 text-[10px] font-semibold text-slate-700 outline-none focus:border-[#0F766E] cursor-pointer"
                            >
                                <option value="All">All ({journals.length})</option>
                                <option value="Submitted">Pending Review</option>
                                <option value="Approved">Approved</option>
                                <option value="Needs Revision">Needs Revision</option>
                            </select>
                        </div>

                        {loading ? (
                            <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                                <RefreshCw className="w-5 h-5 animate-spin text-[#0F766E]" />
                                <span className="text-xs">Loading journal history...</span>
                            </div>
                        ) : filteredJournals.length === 0 ? (
                            <div className="py-12 text-center text-slate-400 space-y-2">
                                <BookOpen className="w-10 h-10 mx-auto text-slate-300" />
                                <p className="text-xs font-semibold text-slate-600">No accomplishment journals match this filter.</p>
                                <p className="text-[11px] text-slate-400">Fill out the form on the left to submit your weekly narrative.</p>
                            </div>
                        ) : (
                            <div className="space-y-4 pt-3 max-h-[600px] overflow-y-auto pr-1">
                                {filteredJournals.map((journal) => (
                                    <div 
                                        key={journal.id} 
                                        className={`p-4 rounded-xl border transition-all ${
                                            journal.status === 'Approved' 
                                                ? 'bg-emerald-50/50 border-emerald-200' 
                                                : journal.status === 'Needs Revision'
                                                    ? 'bg-amber-50/50 border-amber-200'
                                                    : 'bg-slate-50/80 border-slate-200'
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-black text-slate-900">
                                                        Week #{journal.week_number}
                                                    </span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                                                        journal.status === 'Approved'
                                                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                                            : journal.status === 'Needs Revision'
                                                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                                                : 'bg-blue-100 text-blue-800 border border-blue-300'
                                                    }`}>
                                                        {journal.status}
                                                    </span>
                                                </div>
                                                <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                                                    {formatDate(journal.start_date)} - {formatDate(journal.end_date)} ({journal.total_hours_rendered}h)
                                                </p>
                                            </div>

                                            {/* Rating Stars */}
                                            {journal.mentor_rating ? (
                                                <div className="flex items-center gap-0.5 bg-amber-50 px-2 py-1 rounded-lg border border-amber-200">
                                                    {Array.from({ length: 5 }).map((_, i) => (
                                                        <Star 
                                                            key={i} 
                                                            className={`w-3 h-3 ${i < (journal.mentor_rating || 0) ? 'text-amber-500 fill-amber-500' : 'text-slate-300'}`} 
                                                        />
                                                    ))}
                                                </div>
                                            ) : null}
                                        </div>

                                        {/* Tasks snippet */}
                                        <div className="mt-2.5 pt-2 border-t border-slate-200/60">
                                            <p className="text-[11px] text-slate-700 line-clamp-2 leading-relaxed">
                                                <strong className="text-slate-900">Accomplishments: </strong>
                                                {journal.tasks_completed}
                                            </p>
                                        </div>

                                        {/* Mentor Feedback Bubble */}
                                        {journal.mentor_feedback && (
                                            <div className="mt-3 bg-white p-3 rounded-lg border border-slate-200/80 shadow-2xs space-y-1">
                                                <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-900 uppercase">
                                                    <MessageSquare className="w-3 h-3 text-[#0F766E]" />
                                                    Mentor Evaluation Remarks:
                                                </div>
                                                <p className="text-xs text-slate-700 italic leading-relaxed">
                                                    "{journal.mentor_feedback}"
                                                </p>
                                                {journal.reviewed_at && (
                                                    <p className="text-[9px] text-slate-400 text-right font-mono">
                                                        Reviewed: {formatDate(journal.reviewed_at)}
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        {/* Action link to print or edit / re-submit */}
                                        <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center justify-between">
                                            <button
                                                type="button"
                                                onClick={() => handlePrintJournal(journal)}
                                                className="text-[11px] font-semibold text-slate-500 hover:text-[#0F766E] flex items-center gap-1 cursor-pointer"
                                            >
                                                <Printer className="w-3 h-3" />
                                                <span>Print</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleLoadForEdit(journal)}
                                                className="text-[11px] font-bold text-[#0F766E] hover:text-[#134E4A] flex items-center gap-1 cursor-pointer"
                                            >
                                                <span>View &amp; Edit</span>
                                                <ChevronRight className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentWeeklyJournal;
