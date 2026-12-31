import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../ui/ToastProvider';
import {
    AlertTriangle,
    BookOpen,
    CalendarCheck,
    CalendarOff,
    CheckCircle2,
    Clock,
    Coffee,
    Flame,
    Play,
    Save,
    Sparkles,
    Upload,
    X,
    ArrowRight,
    CheckSquare,
    Plus,
    Trash2,
    ListChecks,
} from 'lucide-react';

interface AttendanceItem {
    id: number;
    date: string;
    clock_in: string;
    clock_out: string | null;
    status: string;
    total_hours: number;
    on_break?: boolean | number;
    break_start?: string | null;
    break_minutes?: number;
}

interface PendingTaskItem {
    id: number;
    title: string;
    due_date: string;
    status: string;
}

interface DailyWorkLog {
    id: number;
    log_date: string;
    summary: string;
    mood: string;
    blockers?: string | null;
}

interface LeaveItem {
    id: number;
    leave_date: string;
    leave_type: string;
    reason: string;
    status: 'Pending' | 'Approved' | 'Rejected';
    admin_remarks?: string | null;
}

interface UnclosedShift {
    id: number;
    date: string;
    clock_in: string;
    status: string;
}

interface AbsenceSummaryData {
    account_created_at?: string;
    total_absences: number;
    this_month_absences: number;
    current_month_key?: string;
    monthly_breakdown: {
        monthKey: string;
        monthLabel: string;
        count: number;
        dates: string[];
    }[];
}

interface StudentDailyWorkspaceProps {
    logs: AttendanceItem[];
    pendingTasks: PendingTaskItem[];
    renderedHours: number;
    requiredHours: number;
    isClockedIn: boolean;
    hasCompletedShift?: boolean;
    activeLogItem: AttendanceItem | null;
    currentTime: Date;
    accountCreatedAt?: string;
    absenceSummary?: AbsenceSummaryData | null;
    onRefreshDashboard: () => void;
    onEndShiftClick: () => void;
    onFocusClockIn?: () => void;
    onWorkLogStatusChange?: (saved: boolean) => void;
}

const MOODS = ['Productive', 'Great', 'Focused', 'Challenging'] as const;
const LEAVE_TYPES = ['Sick Leave', 'Academic / School', 'Half-Day', 'Emergency'] as const;

const addWeekdays = (startDate: Date, weekdaysToAdd: number): Date => {
    const result = new Date(startDate);
    let added = 0;
    while (added < weekdaysToAdd) {
        result.setDate(result.getDate() + 1);
        const day = result.getDay();
        if (day !== 0 && day !== 6) added += 1;
    }
    return result;
};

export const StudentDailyWorkspace: React.FC<StudentDailyWorkspaceProps> = ({
    logs,
    pendingTasks,
    renderedHours,
    requiredHours,
    isClockedIn,
    hasCompletedShift = false,
    activeLogItem,
    currentTime,
    accountCreatedAt,
    absenceSummary,
    onRefreshDashboard,
    onEndShiftClick,
    onFocusClockIn,
    onWorkLogStatusChange,
}) => {
    const navigate = useNavigate();
    const { toast } = useToast();
    const [isAbsencePreviewOpen, setIsAbsencePreviewOpen] = useState(false);

    // Lightweight per-day personal checklist stored locally (resets automatically each morning)
    const todayLocalKey = useMemo(() => {
        const d = new Date();
        return `mentorlog_daily_todos_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }, []);
    const [personalTodos, setPersonalTodos] = useState<{ id: string; text: string; done: boolean }[]>(() => {
        try {
            const raw = localStorage.getItem(todayLocalKey);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });
    const [newTodoText, setNewTodoText] = useState('');
    const [showPersonalTodos, setShowPersonalTodos] = useState(false);
    const [reviewedTasksToday, setReviewedTasksToday] = useState<boolean>(() => {
        try {
            return localStorage.getItem(`${todayLocalKey}_tasks_checked`) === '1';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(todayLocalKey, JSON.stringify(personalTodos));
        } catch {
            // Storage unavailable
        }
    }, [personalTodos, todayLocalKey]);

    const handleAddPersonalTodo = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newTodoText.trim();
        if (!trimmed) return;
        setPersonalTodos((prev) => [...prev, { id: String(Date.now()), text: trimmed, done: false }]);
        setNewTodoText('');
    };

    const handleTogglePersonalTodo = (id: string) => {
        setPersonalTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
    };

    const handleDeletePersonalTodo = (id: string) => {
        setPersonalTodos((prev) => prev.filter((t) => t.id !== id));
    };

    // 1. Daily Micro-Log state
    const [workLogs, setWorkLogs] = useState<DailyWorkLog[]>([]);
    const [summary, setSummary] = useState('');
    const [mood, setMood] = useState<string>('Productive');
    const [blockers, setBlockers] = useState('');
    const [savingLog, setSavingLog] = useState(false);
    const [savedToday, setSavedToday] = useState(false);

    // 3. Leave & Excuse Slip state
    const [leaves, setLeaves] = useState<LeaveItem[]>([]);
    const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
    const [leaveDate, setLeaveDate] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    });
    const [leaveType, setLeaveType] = useState<string>('Sick Leave');
    const [leaveReason, setLeaveReason] = useState('');
    const [leaveFile, setLeaveFile] = useState<File | null>(null);
    const [submittingLeave, setSubmittingLeave] = useState(false);

    // 4. Break Timer state
    const [onBreak, setOnBreak] = useState<boolean>(Boolean(activeLogItem?.on_break));
    const [breakStartIso, setBreakStartIso] = useState<string | null>(activeLogItem?.break_start || null);
    const [breakMinutesToday, setBreakMinutesToday] = useState<number>(Number(activeLogItem?.break_minutes) || 0);
    const [togglingBreak, setTogglingBreak] = useState(false);

    // 6. Missed Clock-Out Guard state
    const [unclosedShifts, setUnclosedShifts] = useState<UnclosedShift[]>([]);
    const [fixingShift, setFixingShift] = useState<UnclosedShift | null>(null);
    const [fixClockOutTime, setFixClockOutTime] = useState('17:00');
    const [fixReason, setFixReason] = useState('Forgot to click End Shift before leaving');
    const [submittingFix, setSubmittingFix] = useState(false);

    useEffect(() => {
        setOnBreak(Boolean(activeLogItem?.on_break));
        setBreakStartIso(activeLogItem?.break_start || null);
        setBreakMinutesToday(Number(activeLogItem?.break_minutes) || 0);
    }, [activeLogItem]);

    const loadDailyData = useCallback(async () => {
        try {
            const [workRes, leavesRes, unclosedRes] = await Promise.allSettled([
                api.get('/daily/work-logs/mine'),
                api.get('/daily/leaves/mine'),
                api.get('/daily/unclosed-shifts'),
            ]);

            if (workRes.status === 'fulfilled' && workRes.value.data?.success) {
                const list: DailyWorkLog[] = workRes.value.data.data || [];
                setWorkLogs(list);
                const todayEntry: DailyWorkLog | null = workRes.value.data.todayLog || null;
                if (todayEntry) {
                    setSummary(todayEntry.summary || '');
                    setMood(todayEntry.mood || 'Productive');
                    setBlockers(todayEntry.blockers || '');
                    setSavedToday(true);
                    onWorkLogStatusChange?.(true);
                } else {
                    setSavedToday(false);
                    onWorkLogStatusChange?.(false);
                }
            }

            if (leavesRes.status === 'fulfilled' && leavesRes.value.data?.success) {
                setLeaves(leavesRes.value.data.data || []);
            }

            if (unclosedRes.status === 'fulfilled' && unclosedRes.value.data?.success) {
                setUnclosedShifts(unclosedRes.value.data.data || []);
            }
        } catch (err) {
            console.error('loadDailyData error:', err);
        }
    }, []);

    useEffect(() => {
        loadDailyData();
    }, [loadDailyData]);

    // 5. Projected OJT Completion Date & On-Time Streak calculations
    const projection = useMemo(() => {
        const remaining = Math.max(0, requiredHours - renderedHours);
        if (remaining <= 0) {
            return { completed: true, weekdaysLeft: 0, finishLabel: 'Completed!' };
        }
        const weekdaysLeft = Math.ceil(remaining / 8);
        const estDate = addWeekdays(new Date(), weekdaysLeft);
        const finishLabel = estDate.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
        return { completed: false, weekdaysLeft, finishLabel };
    }, [renderedHours, requiredHours]);

    const onTimeStreak = useMemo(() => {
        const sorted = [...logs]
            .filter((l) => l.status !== 'Excused')
            .sort((a, b) => String(b.date).localeCompare(String(a.date)));
        let streak = 0;
        for (const row of sorted) {
            if (row.status === 'Present') streak += 1;
            else break;
        }
        return streak;
    }, [logs]);

    // Lifetime & Current-Month Absences Preview (from account creation to today)
    const computedAbsences = useMemo(() => {
        const now = new Date();
        const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const currentMonthShort = now.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

        if (absenceSummary) {
            return {
                total: absenceSummary.total_absences,
                thisMonth: absenceSummary.this_month_absences,
                currentMonthShort,
                sinceDate: absenceSummary.account_created_at || accountCreatedAt || '',
                monthlyBreakdown: absenceSummary.monthly_breakdown || [],
            };
        }

        // Client-side fallback directly from attendance history logs
        const absentDates = logs
            .filter((l) => String(l.status || '').toLowerCase() === 'absent' && l.date)
            .map((l) => String(l.date).split('T')[0]);

        const map = new Map<string, string[]>();
        absentDates.forEach((d) => {
            const mk = d.slice(0, 7);
            if (!map.has(mk)) map.set(mk, []);
            map.get(mk)!.push(d);
        });

        const monthlyBreakdown = Array.from(map.entries())
            .sort((a, b) => b[0].localeCompare(a[0]))
            .map(([monthKey, dates]) => {
                const [y, m] = monthKey.split('-').map(Number);
                const labelDate = new Date(y || now.getFullYear(), (m || 1) - 1, 15);
                return {
                    monthKey,
                    monthLabel: labelDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
                    count: dates.length,
                    dates: dates.sort((a, b) => b.localeCompare(a)),
                };
            });

        return {
            total: absentDates.length,
            thisMonth: absentDates.filter((d) => d.startsWith(currentMonthKey)).length,
            currentMonthShort,
            sinceDate: accountCreatedAt ? String(accountCreatedAt).split('T')[0] : '',
            monthlyBreakdown,
        };
    }, [absenceSummary, logs, accountCreatedAt]);

    const formatReadableDate = (ymd?: string) => {
        if (!ymd) return 'Account Start';
        const clean = String(ymd).split('T')[0];
        const parsed = new Date(`${clean}T00:00:00`);
        if (isNaN(parsed.getTime())) return clean;
        return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    // Live Break elapsed MM:SS
    const breakElapsedLabel = useMemo(() => {
        if (!onBreak || !breakStartIso) return '00:00';
        const diffSec = Math.max(0, Math.floor((currentTime.getTime() - new Date(breakStartIso).getTime()) / 1000));
        const mins = Math.floor(diffSec / 60);
        const secs = diffSec % 60;
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }, [onBreak, breakStartIso, currentTime]);

    // 5:00 PM shift-end reminder trigger
    const showShiftEndReminder = isClockedIn && currentTime.getHours() >= 17;

    // Handlers
    const handleSaveDailyLog = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!summary.trim()) {
            toast({ type: 'warning', message: 'Write a quick note about what you worked on today.' });
            return;
        }
        setSavingLog(true);
        try {
            const res = await api.post('/daily/work-logs', {
                summary: summary.trim(),
                mood,
                blockers: blockers.trim(),
            });
            if (res.data?.success) {
                setSavedToday(true);
                onWorkLogStatusChange?.(true);
                toast({ type: 'success', title: 'Daily Work Log Saved', message: 'You can auto-fill your Weekly Journal from this note on Friday.' });
                loadDailyData();
            }
        } catch (err: any) {
            toast({ type: 'error', message: err.response?.data?.message || 'Failed to save daily log.' });
        } finally {
            setSavingLog(false);
        }
    };

    const handleToggleBreak = async () => {
        setTogglingBreak(true);
        try {
            const res = await api.post('/daily/break/toggle');
            if (res.data?.success) {
                setOnBreak(Boolean(res.data.on_break));
                setBreakStartIso(res.data.break_start || null);
                setBreakMinutesToday(Number(res.data.break_minutes) || 0);
                toast({ type: 'info', message: res.data.message });
                onRefreshDashboard();
            }
        } catch (err: any) {
            toast({ type: 'error', message: err.response?.data?.message || 'Could not update break status.' });
        } finally {
            setTogglingBreak(false);
        }
    };

    const handleSubmitLeave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!leaveReason.trim()) {
            toast({ type: 'warning', message: 'Please enter a brief reason for your leave/excuse slip.' });
            return;
        }
        setSubmittingLeave(true);
        try {
            const formData = new FormData();
            formData.append('leave_date', leaveDate);
            formData.append('leave_type', leaveType);
            formData.append('reason', leaveReason.trim());
            if (leaveFile) formData.append('attachment', leaveFile);

            const res = await api.post('/daily/leaves', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            if (res.data?.success) {
                toast({ type: 'success', title: 'Leave Notice Filed', message: res.data.message });
                setIsLeaveModalOpen(false);
                setLeaveReason('');
                setLeaveFile(null);
                loadDailyData();
            }
        } catch (err: any) {
            toast({ type: 'error', message: err.response?.data?.message || 'Failed to file leave notice.' });
        } finally {
            setSubmittingLeave(false);
        }
    };

    const handleResolveUnclosed = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!fixingShift) return;
        setSubmittingFix(true);
        try {
            const res = await api.post(`/daily/unclosed-shifts/${fixingShift.id}/resolve`, {
                clock_out_time: fixClockOutTime,
                reason: fixReason,
            });
            if (res.data?.success) {
                toast({ type: 'success', title: 'Shift Closed', message: res.data.message });
                setFixingShift(null);
                loadDailyData();
                onRefreshDashboard();
            }
        } catch (err: any) {
            toast({ type: 'error', message: err.response?.data?.message || 'Failed to close shift.' });
        } finally {
            setSubmittingFix(false);
        }
    };

    // Auto-checking 4-step Today's OJT Routine steps
    const routineSteps = useMemo(() => {
        const clockedInDone = isClockedIn || hasCompletedShift;
        const tasksDone = pendingTasks.length === 0 || reviewedTasksToday;
        const workLogDone = savedToday;
        const clockedOutDone = hasCompletedShift;
        const items = [
            {
                id: 'clock-in',
                label: 'Clock In',
                done: clockedInDone,
                onClick: () => {
                    if (!clockedInDone) onFocusClockIn?.();
                },
            },
            {
                id: 'check-tasks',
                label: pendingTasks.length > 0 ? `Check Tasks (${pendingTasks.length})` : 'Tasks Up to Date',
                done: tasksDone,
                onClick: () => {
                    try {
                        localStorage.setItem(`${todayLocalKey}_tasks_checked`, '1');
                    } catch {
                        // ignore
                    }
                    setReviewedTasksToday(true);
                    navigate('/tasks');
                },
            },
            {
                id: 'work-log',
                label: 'Save Work Log',
                done: workLogDone,
                onClick: () => {
                    const el = document.getElementById('ml-daily-work-log');
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                },
            },
            {
                id: 'clock-out',
                label: 'Clock Out',
                done: clockedOutDone,
                onClick: () => {
                    if (isClockedIn) onEndShiftClick();
                },
            },
        ];
        const doneCount = items.filter((i) => i.done).length;
        return { items, doneCount, pct: Math.round((doneCount / items.length) * 100) };
    }, [isClockedIn, hasCompletedShift, pendingTasks.length, reviewedTasksToday, savedToday, todayLocalKey, navigate, onFocusClockIn, onEndShiftClick]);

    return (
        <div className="ml-page-enter space-y-4">
            {/* 0. AUTO-CHECKING TODAY'S OJT ROUTINE STRIP + OPTIONAL QUICK PERSONAL TO-DOS */}
            <div className="bg-white rounded-2xl border border-slate-200/85 p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                            <ListChecks className="w-4 h-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-xs font-extrabold text-slate-900 tracking-tight">
                                    Today&apos;s OJT Routine
                                </h3>
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                                        routineSteps.doneCount === 4
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : 'bg-teal-50 text-[#0F766E] border border-teal-200/80'
                                    }`}
                                >
                                    {routineSteps.doneCount} / 4 Done ({routineSteps.pct}%)
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                                Auto-checks as you complete your daily shift workflow
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowPersonalTodos((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F6F8FB] hover:bg-teal-50 border border-slate-200 hover:border-teal-200 text-[11px] font-semibold text-slate-700 hover:text-[#0F766E] transition-all cursor-pointer"
                    >
                        <Plus className="w-3 h-3" />
                        <span>
                            My To-Dos{personalTodos.length > 0 ? ` (${personalTodos.filter((t) => t.done).length}/${personalTodos.length})` : ''}
                        </span>
                    </button>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-[#0F766E] rounded-full transition-all duration-500"
                        style={{ width: `${routineSteps.pct}%` }}
                    />
                </div>

                {/* 4 Auto-Checking Step Pills */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    {routineSteps.items.map((step, idx) => (
                        <button
                            key={step.id}
                            type="button"
                            onClick={step.onClick}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-[11.5px] font-semibold transition-all cursor-pointer ${
                                step.done
                                    ? 'bg-emerald-50/70 border-emerald-200/90 text-emerald-800'
                                    : 'bg-[#F6F8FB] hover:bg-teal-50/50 border-slate-200/80 text-slate-700 hover:border-teal-200'
                            }`}
                        >
                            <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                                    step.done
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-white border border-slate-300 text-slate-500'
                                }`}
                            >
                                {step.done ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                            </span>
                            <span className={`truncate ${step.done ? 'line-through opacity-80' : ''}`}>
                                {step.label}
                            </span>
                        </button>
                    ))}
                </div>

                {/* Optional Collapsible Personal Quick To-Dos for Today */}
                {showPersonalTodos && (
                    <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                        <form onSubmit={handleAddPersonalTodo} className="flex items-center gap-2">
                            <input
                                type="text"
                                value={newTodoText}
                                onChange={(e) => setNewTodoText(e.target.value)}
                                placeholder="Add a quick personal reminder for today (e.g. 9:00 AM standup, ask supervisor to review PR)..."
                                className="flex-1 rounded-xl border border-slate-200 bg-[#F6F8FB] focus:bg-white focus:border-[#0F766E] px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none"
                            />
                            <button
                                type="submit"
                                className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold cursor-pointer shrink-0"
                            >
                                Add
                            </button>
                        </form>
                        {personalTodos.length > 0 ? (
                            <div className="space-y-1.5">
                                {personalTodos.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#F6F8FB] border border-slate-200/75"
                                    >
                                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer min-w-0 flex-1">
                                            <input
                                                type="checkbox"
                                                checked={item.done}
                                                onChange={() => handleTogglePersonalTodo(item.id)}
                                                className="rounded accent-[#0F766E] cursor-pointer"
                                            />
                                            <span className={`truncate ${item.done ? 'line-through text-slate-400' : 'font-medium'}`}>
                                                {item.text}
                                            </span>
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => handleDeletePersonalTodo(item.id)}
                                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                                            aria-label="Remove to-do"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-[11px] text-slate-400">
                                No personal notes for today yet. Items reset automatically every morning.
                            </p>
                        )}
                    </div>
                )}
            </div>

            {/* 6A. MISSED CLOCK-OUT GUARD BANNER */}
            {unclosedShifts.length > 0 && (
                <div className="bg-amber-50 border border-amber-300/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-start sm:items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                            <AlertTriangle className="w-4.5 h-4.5" />
                        </div>
                        <div>
                            <p className="text-xs font-extrabold text-amber-900">
                                Forgot to Clock Out? ({unclosedShifts.length} Unclosed Previous Shift{unclosedShifts.length > 1 ? 's' : ''})
                            </p>
                            <p className="text-[11.5px] text-amber-800/90 mt-0.5">
                                Your shift on <strong>{unclosedShifts[0].date}</strong> (clocked in at {unclosedShifts[0].clock_in}) is still open. Close it so your DTR hours stay accurate.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setFixingShift(unclosedShifts[0])}
                        className="px-4 py-2 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0 self-start sm:self-center"
                    >
                        Fix Unclosed Shift
                    </button>
                </div>
            )}

            {/* 6B. 5:00 PM SHIFT-END REMINDER BANNER */}
            {showShiftEndReminder && (
                <div className="bg-teal-50 border border-teal-300/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                            <Clock className="w-4.5 h-4.5" />
                        </div>
                        <div>
                            <p className="text-xs font-extrabold text-[#134E4A]">
                                5:00 PM Shift-End Reminder
                            </p>
                            <p className="text-[11.5px] text-slate-600 mt-0.5">
                                Standard shift hours have ended. Save your Daily Work Log below and click <strong>End Shift</strong> when you wrap up!
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onEndShiftClick}
                        className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0 self-start sm:self-center"
                    >
                        End Shift Now
                    </button>
                </div>
            )}

            {/* 4. LIVE BREAK TIMER BAR (Visible While Clocked In) */}
            {isClockedIn && (
                <div className="bg-white rounded-2xl border border-slate-200/85 p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                onBreak
                                    ? 'bg-amber-50 border border-amber-200 text-amber-600'
                                    : 'bg-teal-50 border border-teal-200 text-[#0F766E]'
                            }`}
                        >
                            <Coffee className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                                        onBreak
                                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    }`}
                                >
                                    <span
                                        className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                                            onBreak ? 'bg-amber-500' : 'bg-emerald-500'
                                        }`}
                                    />
                                    {onBreak ? 'On Break' : 'On Duty'}
                                </span>
                                {onBreak && (
                                    <span className="font-mono text-xs font-extrabold text-amber-700 tabular-nums">
                                        {breakElapsedLabel}
                                    </span>
                                )}
                            </div>
                            <p className="text-[11.5px] text-slate-500 mt-0.5">
                                {onBreak
                                    ? 'Your coordinator sees you are on break. Click Resume Shift when you return.'
                                    : `Track lunch or official breaks live (${breakMinutesToday} min logged today).`}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        disabled={togglingBreak}
                        onClick={handleToggleBreak}
                        className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                            onBreak
                                ? 'bg-[#0F766E] hover:bg-[#134E4A] text-white shadow-xs'
                                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                        }`}
                    >
                        {onBreak ? <Play className="w-3.5 h-3.5 fill-current" /> : <Coffee className="w-3.5 h-3.5" />}
                        <span>{togglingBreak ? 'Updating...' : onBreak ? 'Resume Shift' : 'Take Break'}</span>
                    </button>
                </div>
            )}

            {/* 5. PROJECTED FINISH DATE + ON-TIME STREAK + LIFETIME ABSENCES + TODAY'S PRIORITY TASKS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {/* Estimated OJT Graduation / Finish Date */}
                <div className="bg-white rounded-2xl border border-slate-200/85 p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <CalendarCheck className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                            Projected OJT Finish
                        </p>
                        <p className="text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                            {projection.finishLabel}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            {projection.completed
                                ? 'You reached 100% of your required OJT hours!'
                                : `~${projection.weekdaysLeft} weekdays left at 8 hrs/day`}
                        </p>
                    </div>
                </div>

                {/* On-Time Present Streak */}
                <div className="bg-white rounded-2xl border border-slate-200/85 p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center shrink-0">
                        <Flame className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                            On-Time Present Streak
                        </p>
                        <p className="text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                            {onTimeStreak} {onTimeStreak === 1 ? 'Day' : 'Days'} On Time
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            {onTimeStreak >= 5
                                ? 'Awesome consistency! Keep clocking in by 8:00 AM.'
                                : 'Clock in between 7:30–8:00 AM to build your streak.'}
                        </p>
                    </div>
                </div>

                {/* Lifetime & Monthly Absences Preview Card (From Account Start) */}
                <div className="bg-white rounded-2xl border border-slate-200/85 p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                            <div
                                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                                    computedAbsences.total > 0
                                        ? 'bg-rose-50 border-rose-200/80 text-rose-600'
                                        : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
                                }`}
                            >
                                <CalendarOff className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                                    Total Absences
                                </p>
                                <p className="text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                                    {computedAbsences.total}{' '}
                                    <span className="text-xs font-bold text-slate-500">
                                        {computedAbsences.total === 1 ? 'Day' : 'Days'} All-Time
                                    </span>
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsAbsencePreviewOpen(true)}
                            className="text-[11px] font-bold text-[#0F766E] hover:underline shrink-0 cursor-pointer"
                        >
                            Preview →
                        </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-slate-100">
                        <span className="text-slate-600 font-medium truncate">
                            {computedAbsences.currentMonthShort}:{' '}
                            <strong className={computedAbsences.thisMonth > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                                {computedAbsences.thisMonth}
                            </strong>
                        </span>
                        <span className="text-slate-500 truncate">
                            Since {formatReadableDate(computedAbsences.sinceDate)}
                        </span>
                    </div>
                </div>

                {/* Today's Priority Tasks Due Soon */}
                <div className="bg-white rounded-2xl border border-slate-200/85 p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <CheckSquare className="w-3.5 h-3.5 text-[#0F766E]" />
                            Priority Tasks ({pendingTasks.length})
                        </span>
                        <button
                            type="button"
                            onClick={() => navigate('/tasks')}
                            className="text-[11px] font-semibold text-[#0F766E] hover:underline cursor-pointer"
                        >
                            View All →
                        </button>
                    </div>
                    {pendingTasks.length > 0 ? (
                        <div className="space-y-1.5">
                            {pendingTasks.slice(0, 2).map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => navigate('/tasks')}
                                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#F6F8FB] hover:bg-teal-50/70 text-left text-[11px] transition-colors cursor-pointer"
                                >
                                    <span className="font-semibold text-slate-800 truncate">{t.title}</span>
                                    <span className="text-[10px] font-bold text-amber-700 shrink-0">
                                        {t.status}
                                    </span>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <p className="text-[11.5px] text-emerald-700 font-semibold flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            All assigned tasks are up to date!
                        </p>
                    )}
                </div>
            </div>

            {/* 1 + 3. DAILY ACCOMPLISHMENT MICRO-LOG & OFFICIAL EXCUSE/LEAVE PANEL */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* 1. Today's Work Log (30-Second Micro-Log) */}
                <div id="ml-daily-work-log" className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center">
                                <Sparkles className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-sm font-bold text-slate-900">Today&apos;s Work Log</h3>
                                    {savedToday && (
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                                            Logged Today ✓
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] text-slate-400">
                                    Jot 1–3 bullets today — auto-fills your Friday Weekly Journal in 1 click
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => navigate('/weekly-journal')}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E] hover:underline cursor-pointer"
                        >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Weekly Journal</span>
                            <ArrowRight className="w-3 h-3" />
                        </button>
                    </div>

                    <form onSubmit={handleSaveDailyLog} className="space-y-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                                Today&apos;s Mood:
                            </span>
                            {MOODS.map((m) => (
                                <button
                                    key={m}
                                    type="button"
                                    onClick={() => setMood(m)}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                                        mood === m
                                            ? 'bg-[#0F766E] text-white border-[#0F766E]'
                                            : 'bg-[#F6F8FB] text-slate-600 border-slate-200 hover:border-teal-300'
                                    }`}
                                >
                                    {m}
                                </button>
                            ))}
                        </div>

                        <textarea
                            rows={3}
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                            placeholder="What did you work on today?&#10;• Assisted with network diagnostics&#10;• Updated OJT project UI components"
                            className="w-full rounded-xl border border-slate-200 bg-[#F6F8FB] focus:bg-white focus:border-[#0F766E] focus:ring-2 focus:ring-teal-500/15 px-3.5 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 outline-none transition-all"
                        />

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                            <input
                                type="text"
                                value={blockers}
                                onChange={(e) => setBlockers(e.target.value)}
                                placeholder="Optional blocker or note for mentor..."
                                className="flex-1 rounded-xl border border-slate-200 bg-[#F6F8FB] focus:bg-white focus:border-[#0F766E] px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none"
                            />
                            <button
                                type="submit"
                                disabled={savingLog}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-60 shrink-0"
                            >
                                <Save className="w-3.5 h-3.5" />
                                <span>{savingLog ? 'Saving...' : savedToday ? 'Update Today’s Log' : 'Save Daily Log'}</span>
                            </button>
                        </div>
                    </form>

                    {workLogs.length > 0 && (
                        <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                            <span>
                                <strong className="text-slate-800">{workLogs.length}</strong> recent daily note
                                {workLogs.length === 1 ? '' : 's'} ready for Weekly Journal auto-fill.
                            </span>
                            <span className="text-[10.5px] font-semibold text-[#0F766E]">
                                Latest: {workLogs[0].log_date}
                            </span>
                        </div>
                    )}
                </div>

                {/* 3. Official Leave & Excuse Slip Filing */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2 mb-3.5">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-600 flex items-center justify-center">
                                    <CalendarOff className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Excuse &amp; Leave Slips</h3>
                                    <p className="text-[11px] text-slate-400">
                                        File sick, school exam, or half-day notices
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsLeaveModalOpen(true)}
                                className="px-3 py-1.5 rounded-full bg-[#0F766E] hover:bg-[#134E4A] text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer shrink-0"
                            >
                                + File Leave
                            </button>
                        </div>

                        {leaves.length > 0 ? (
                            <div className="space-y-2 max-h-[195px] overflow-y-auto pr-0.5">
                                {leaves.slice(0, 4).map((lv) => (
                                    <div
                                        key={lv.id}
                                        className="p-2.5 rounded-xl bg-[#F6F8FB] border border-slate-200/80 flex items-start justify-between gap-2"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span className="text-xs font-bold text-slate-900">{lv.leave_type}</span>
                                                <span className="text-[10.5px] font-mono text-slate-400">{lv.leave_date}</span>
                                            </div>
                                            <p className="text-[11px] text-slate-500 truncate mt-0.5">{lv.reason}</p>
                                        </div>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                                lv.status === 'Approved'
                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                    : lv.status === 'Rejected'
                                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                            }`}
                                        >
                                            {lv.status === 'Approved' ? 'Excused ✓' : lv.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="py-8 px-4 text-center rounded-xl bg-[#F6F8FB] border border-dashed border-slate-200">
                                <p className="text-xs font-semibold text-slate-700">No leave notices filed yet</p>
                                <p className="text-[11px] text-slate-400 mt-1">
                                    Have a school defense, exam, or sick day? File an official excuse slip so your DTR marks it <strong>Excused</strong> instead of Absent.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* MODAL: File Excuse / Leave Notice (Portaled to document.body so backdrop covers full viewport) */}
            {isLeaveModalOpen && createPortal(
                <div
                    className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setIsLeaveModalOpen(false)}
                >
                    <div
                        className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-4 bg-[#134E4A] text-white flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold">File Official Excuse / Leave Notice</h3>
                                <p className="text-[11px] text-teal-100/80">Approved leaves automatically mark your DTR as Excused</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsLeaveModalOpen(false)}
                                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitLeave} className="p-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Leave Date</label>
                                    <input
                                        type="date"
                                        required
                                        value={leaveDate}
                                        onChange={(e) => setLeaveDate(e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Category</label>
                                    <select
                                        value={leaveType}
                                        onChange={(e) => setLeaveType(e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                    >
                                        {LEAVE_TYPES.map((t) => (
                                            <option key={t} value={t}>
                                                {t}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Reason / Details</label>
                                <textarea
                                    rows={3}
                                    required
                                    value={leaveReason}
                                    onChange={(e) => setLeaveReason(e.target.value)}
                                    placeholder="e.g. Scheduled capstone thesis defense at university campus..."
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                    Supporting Proof (Optional — Medical Cert / Excuse Letter)
                                </label>
                                <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-teal-300 bg-teal-50/50 hover:bg-teal-50 text-xs font-semibold text-[#0F766E] cursor-pointer transition-colors">
                                    <Upload className="w-3.5 h-3.5" />
                                    <span className="truncate">{leaveFile ? leaveFile.name : 'Choose PDF or Image (max 5MB)'}</span>
                                    <input
                                        type="file"
                                        accept=".pdf,image/*"
                                        className="hidden"
                                        onChange={(e) => setLeaveFile(e.target.files?.[0] || null)}
                                    />
                                </label>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsLeaveModalOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingLeave}
                                    className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                                >
                                    {submittingLeave ? 'Submitting...' : 'Submit Leave Notice'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL: Fix Yesterday's Unclosed Shift (Portaled to document.body) */}
            {fixingShift && createPortal(
                <div
                    className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setFixingShift(null)}
                >
                    <div
                        className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-4 bg-amber-600 text-white flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold">Fix Unclosed Shift ({fixingShift.date})</h3>
                                <p className="text-[11px] text-amber-100">Clocked in at {fixingShift.clock_in}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setFixingShift(null)}
                                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleResolveUnclosed} className="p-5 space-y-4">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                    Actual Time Out
                                </label>
                                <input
                                    type="time"
                                    required
                                    value={fixClockOutTime}
                                    onChange={(e) => setFixClockOutTime(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                    Short Note for Coordinator
                                </label>
                                <textarea
                                    rows={2}
                                    required
                                    value={fixReason}
                                    onChange={(e) => setFixReason(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setFixingShift(null)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingFix}
                                    className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
                                >
                                    {submittingFix ? 'Closing Shift...' : 'Submit & Close Shift'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* LIFETIME & MONTHLY ABSENCES PREVIEW MODAL (Portaled to document.body) */}
            {isAbsencePreviewOpen && createPortal(
                <div
                    className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setIsAbsencePreviewOpen(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Lifetime Absence History Preview"
                        onClick={(e) => e.stopPropagation()}
                        className="ml-modal-enter bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden max-h-[85vh] flex flex-col"
                    >
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-[#F6F8FB]">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                                    <CalendarOff className="w-4.5 h-4.5" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Absence Preview (Since Account Start)
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Tracked from {formatReadableDate(computedAbsences.sinceDate)} to today (weekdays only)
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsAbsencePreviewOpen(false)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
                                aria-label="Close absence preview"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4">
                            {/* Summary Strip */}
                            <div className="grid grid-cols-3 gap-2.5">
                                <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/80 text-center">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                                        All-Time
                                    </p>
                                    <p className="text-xl font-black text-rose-700 mt-0.5 tabular-nums">
                                        {computedAbsences.total}
                                    </p>
                                    <p className="text-[10px] text-rose-600">Total Absent</p>
                                </div>
                                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-center">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                                        {computedAbsences.currentMonthShort}
                                    </p>
                                    <p className="text-xl font-black text-amber-700 mt-0.5 tabular-nums">
                                        {computedAbsences.thisMonth}
                                    </p>
                                    <p className="text-[10px] text-amber-700">This Month</p>
                                </div>
                                <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200/80 text-center">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                                        Account Since
                                    </p>
                                    <p className="text-xs font-extrabold text-[#0F766E] mt-1.5">
                                        {formatReadableDate(computedAbsences.sinceDate)}
                                    </p>
                                    <p className="text-[10px] text-slate-600 mt-0.5">Start Date</p>
                                </div>
                            </div>

                            {/* Month-by-Month Breakdown */}
                            {computedAbsences.monthlyBreakdown.length === 0 ? (
                                <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-center space-y-1.5">
                                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                                    <p className="text-sm font-bold text-emerald-900">Zero Absences Recorded!</p>
                                    <p className="text-xs text-emerald-700">
                                        Perfect attendance since {formatReadableDate(computedAbsences.sinceDate)}. Keep up the great work!
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {computedAbsences.monthlyBreakdown.map((group) => (
                                        <div
                                            key={group.monthKey}
                                            className="p-3.5 rounded-xl bg-[#F6F8FB] border border-slate-200/85 space-y-2.5"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-bold text-slate-900">
                                                    {group.monthLabel}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10.5px] font-bold tabular-nums">
                                                    {group.count} {group.count === 1 ? 'absent' : 'absents'}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                {group.dates.map((dStr) => (
                                                    <button
                                                        key={dStr}
                                                        type="button"
                                                        onClick={() => {
                                                            setLeaveDate(dStr);
                                                            setIsAbsencePreviewOpen(false);
                                                            setIsLeaveModalOpen(true);
                                                        }}
                                                        title="Click to file an Excuse / Leave Slip for this date"
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200/80 hover:border-[#0F766E] text-[11px] font-semibold text-slate-700 hover:text-[#0F766E] transition-colors cursor-pointer"
                                                    >
                                                        <span>{formatReadableDate(dStr)}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                    <p className="text-[11px] text-slate-500 text-center">
                                        Tip: Click any absent date above to file an official Excuse / Leave Slip for that day.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="px-5 py-3 border-t border-slate-100 bg-white flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setIsAbsencePreviewOpen(false)}
                                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};
