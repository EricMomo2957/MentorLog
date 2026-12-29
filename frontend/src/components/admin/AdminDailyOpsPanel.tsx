import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useToast } from '../ui/ToastProvider';
import { getAssetUrl } from '../../utils/assetUrl';
import { OJTClearancePackModal } from '../OJTClearancePackModal';
import {
    BellRing,
    CalendarOff,
    Check,
    Clock,
    Coffee,
    ExternalLink,
    FolderCheck,
    GraduationCap,
    Mail,
    MessageSquareText,
    Phone,
    RefreshCw,
    Send,
    User,
    Users,
    X,
} from 'lucide-react';

interface RollCallIntern {
    id: number;
    full_name: string;
    email: string;
    phone?: string;
    student_id?: string;
    course?: string;
    ojt_batch?: string;
    ojt_hours_required?: number;
    supervisor_name?: string;
    profile_pic?: string;
    clock_in?: string;
    clock_out?: string | null;
    status?: string;
    duty_state: 'On Duty' | 'On Break' | 'Clocked Out' | 'Excused' | 'Missing';
    break_minutes?: number;
    leave_type?: string;
    today_work_log?: { summary: string; mood?: string; blockers?: string | null } | null;
}

interface RollCallResponse {
    today: string;
    summary: {
        totalInterns: number;
        onDutyCount: number;
        onBreakCount: number;
        lateCount: number;
        completedCount: number;
        excusedCount: number;
        missingCount: number;
    };
    data: {
        onDuty: RollCallIntern[];
        onBreak: RollCallIntern[];
        lateToday: RollCallIntern[];
        completedToday: RollCallIntern[];
        excusedToday: RollCallIntern[];
        missingToday: RollCallIntern[];
    };
}

interface StandupEntry {
    id: number;
    student_id: number;
    student_name: string;
    course?: string;
    profile_pic?: string;
    log_date: string;
    summary: string;
    mood: string;
    blockers?: string | null;
    is_today?: boolean;
}

interface AdminLeaveItem {
    id: number;
    student_id: number;
    student_name: string;
    course?: string;
    leave_date: string;
    leave_type: string;
    reason: string;
    attachment_url?: string | null;
    status: 'Pending' | 'Approved' | 'Rejected';
}

interface AdminDailyOpsPanelProps {
    onDataChanged?: () => void;
}

export const AdminDailyOpsPanel: React.FC<AdminDailyOpsPanelProps> = ({ onDataChanged }) => {
    const navigate = useNavigate();
    const { toast } = useToast();
    const [rollCall, setRollCall] = useState<RollCallResponse | null>(null);
    const [standups, setStandups] = useState<StandupEntry[]>([]);
    const [leaves, setLeaves] = useState<AdminLeaveItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'missing' | 'onDuty' | 'onBreak' | 'late' | 'excused' | 'completed'>('missing');
    const [nudgedIds, setNudgedIds] = useState<Set<number>>(new Set());
    const [nudgingAll, setNudgingAll] = useState(false);
    const [reviewingLeaveId, setReviewingLeaveId] = useState<number | null>(null);
    const [drawerIntern, setDrawerIntern] = useState<RollCallIntern | null>(null);
    const [clearanceStudentId, setClearanceStudentId] = useState<number | null>(null);
    const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
    const [batchFilter, setBatchFilter] = useState<string>('All');
    const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

    const fetchDailyOps = useCallback(async () => {
        setLoading(true);
        try {
            const batchParam = batchFilter && batchFilter !== 'All' ? `?batch=${encodeURIComponent(batchFilter)}` : '';
            const [rcRes, stRes, lvRes] = await Promise.allSettled([
                api.get(`/daily/roll-call${batchParam}`),
                api.get('/daily/work-logs/today'),
                api.get('/daily/leaves/all'),
            ]);

            if (rcRes.status === 'fulfilled' && rcRes.value.data?.success) {
                setRollCall(rcRes.value.data);
            }
            if (stRes.status === 'fulfilled' && stRes.value.data?.success) {
                setStandups(stRes.value.data.data || []);
            }
            if (lvRes.status === 'fulfilled' && lvRes.value.data?.success) {
                setLeaves(lvRes.value.data.data || []);
            }
            setLastSyncedAt(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
        } catch (err) {
            console.error('AdminDailyOpsPanel fetch error:', err);
        } finally {
            setLoading(false);
        }
    }, [batchFilter]);

    useEffect(() => {
        fetchDailyOps();
    }, [fetchDailyOps]);

    useEffect(() => {
        if (!autoRefresh) return;
        const timer = window.setInterval(fetchDailyOps, 60_000);
        return () => window.clearInterval(timer);
    }, [autoRefresh, fetchDailyOps]);

    useEffect(() => {
        if (!drawerIntern) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setDrawerIntern(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [drawerIntern]);

    const handleNudgeOne = async (student: RollCallIntern) => {
        try {
            const res = await api.post('/daily/nudge', { studentId: student.id });
            if (res.data?.success) {
                setNudgedIds((prev) => new Set(prev).add(student.id));
                toast({
                    type: 'success',
                    title: 'Reminder Sent',
                    message: `Clock-in reminder delivered to ${student.full_name}.`,
                });
            }
        } catch (err: any) {
            toast({ type: 'error', message: err.response?.data?.message || 'Failed to send reminder.' });
        }
    };

    const handleNudgeAllMissing = async () => {
        const missing = rollCall?.data.missingToday || [];
        if (missing.length === 0) return;
        setNudgingAll(true);
        try {
            const ids = missing.map((m) => m.id);
            const res = await api.post('/daily/nudge', { studentIds: ids });
            if (res.data?.success) {
                setNudgedIds(new Set(ids));
                toast({
                    type: 'success',
                    title: 'Morning Reminders Sent',
                    message: res.data.message,
                });
            }
        } catch (err: any) {
            toast({ type: 'error', message: err.response?.data?.message || 'Bulk nudge failed.' });
        } finally {
            setNudgingAll(false);
        }
    };

    const handleReviewLeave = async (leaveId: number, status: 'Approved' | 'Rejected') => {
        setReviewingLeaveId(leaveId);
        try {
            const res = await api.put(`/daily/leaves/${leaveId}/review`, { status });
            if (res.data?.success) {
                toast({
                    type: status === 'Approved' ? 'success' : 'info',
                    title: `Leave ${status}`,
                    message: res.data.message,
                });
                await fetchDailyOps();
                onDataChanged?.();
            }
        } catch (err: any) {
            toast({ type: 'error', message: err.response?.data?.message || 'Failed to review leave slip.' });
        } finally {
            setReviewingLeaveId(null);
        }
    };

    const currentList: RollCallIntern[] = (() => {
        if (!rollCall) return [];
        switch (activeTab) {
            case 'onDuty':
                return rollCall.data.onDuty;
            case 'onBreak':
                return rollCall.data.onBreak;
            case 'late':
                return rollCall.data.lateToday;
            case 'excused':
                return rollCall.data.excusedToday;
            case 'completed':
                return rollCall.data.completedToday;
            default:
                return rollCall.data.missingToday;
        }
    })();

    const pendingLeaves = leaves.filter((l) => l.status === 'Pending');

    const getDutyPill = (intern: RollCallIntern) => {
        switch (intern.duty_state) {
            case 'On Duty':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        On Duty
                    </span>
                );
            case 'On Break':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">
                        <Coffee className="w-2.5 h-2.5" />
                        On Break
                    </span>
                );
            case 'Excused':
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                        Excused
                    </span>
                );
            case 'Clocked Out':
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-bold">
                        Clocked Out
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold">
                        Missing Today
                    </span>
                );
        }
    };

    return (
        <div className="space-y-5">
            {/* 2 + 4. MORNING ROLL-CALL BOARD & LIVE DUTY STATUS */}
            <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                            <Users className="w-4.5 h-4.5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                                    Live Morning Roll-Call &amp; Duty Board
                                </h3>
                                <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[10px] font-bold tabular-nums">
                                    {rollCall?.today || 'Today'}
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                                See who is On Duty, On Break, Late, Excused, or Missing — and nudge missing interns in 1 click
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                        <select
                            value={batchFilter}
                            onChange={(e) => setBatchFilter(e.target.value)}
                            aria-label="Filter roll-call by semester batch"
                            className="px-2.5 py-1.5 rounded-full border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 focus:border-[#0F766E] outline-none"
                        >
                            <option value="All">All Active Batches</option>
                            {Array.from(
                                new Set(
                                    [
                                        ...(rollCall?.data.onDuty || []),
                                        ...(rollCall?.data.onBreak || []),
                                        ...(rollCall?.data.missingToday || []),
                                        ...(rollCall?.data.excusedToday || []),
                                        ...(rollCall?.data.completedToday || []),
                                    ]
                                        .map((i) => i.ojt_batch)
                                        .filter((b): b is string => Boolean(b))
                                )
                            ).map((b) => (
                                <option key={b} value={b}>{b}</option>
                            ))}
                        </select>

                        <button
                            type="button"
                            onClick={() => setAutoRefresh((v) => !v)}
                            title="Toggle 60-second automatic live refresh"
                            className={`ml-btn-press inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer transition-all ${
                                autoRefresh
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-white border-slate-200 text-slate-500'
                            }`}
                        >
                            <span className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-500 ml-live-beacon' : 'bg-slate-300'}`} />
                            <span>{autoRefresh ? 'Live 60s' : 'Paused'}</span>
                            {lastSyncedAt && <span className="hidden md:inline opacity-75">· {lastSyncedAt}</span>}
                        </button>

                        {(rollCall?.summary.missingCount || 0) > 0 && (
                            <button
                                type="button"
                                disabled={nudgingAll}
                                onClick={handleNudgeAllMissing}
                                className="ml-btn-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-60"
                            >
                                <BellRing className="w-3.5 h-3.5" />
                                <span>
                                    {nudgingAll
                                        ? 'Sending...'
                                        : `Nudge All Missing (${rollCall?.summary.missingCount})`}
                                </span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={fetchDailyOps}
                            className="p-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-[#0F766E] transition-colors cursor-pointer"
                            title="Refresh roll-call"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0F766E]' : ''}`} />
                        </button>
                    </div>
                </div>

                {/* Status Filter Pills */}
                <div className="px-5 py-3 bg-[#F6F8FB] border-b border-slate-100 flex flex-wrap items-center gap-1.5">
                    {[
                        { key: 'missing', label: 'Not Clocked In', count: rollCall?.summary.missingCount || 0 },
                        { key: 'onDuty', label: 'On Duty', count: rollCall?.summary.onDutyCount || 0 },
                        { key: 'onBreak', label: 'On Break', count: rollCall?.summary.onBreakCount || 0 },
                        { key: 'late', label: 'Late Today', count: rollCall?.summary.lateCount || 0 },
                        { key: 'excused', label: 'Excused / Leave', count: rollCall?.summary.excusedCount || 0 },
                        { key: 'completed', label: 'Clocked Out', count: rollCall?.summary.completedCount || 0 },
                    ].map((tab) => {
                        const isActive = activeTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setActiveTab(tab.key as any)}
                                className={`exec-filter-pill ${isActive ? 'exec-filter-pill-active' : ''}`}
                            >
                                <span>{tab.label}</span>
                                <span
                                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                                        isActive ? 'bg-white/20 text-white' : 'bg-teal-50 text-[#0F766E]'
                                    }`}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {/* Intern Roll-Call Grid */}
                <div className="p-4">
                    {currentList.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[280px] overflow-y-auto pr-0.5">
                            {currentList.map((intern) => {
                                const alreadyNudged = nudgedIds.has(intern.id);
                                return (
                                    <div
                                        key={`${activeTab}-${intern.id}`}
                                        onClick={() => setDrawerIntern(intern)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => e.key === 'Enter' && setDrawerIntern(intern)}
                                        className="p-3 rounded-xl bg-[#F6F8FB] hover:bg-teal-50/70 border border-slate-200/80 hover:border-teal-300 flex items-center justify-between gap-2.5 cursor-pointer transition-all"
                                        title="Click to open Intern Quick-Drawer"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            {intern.profile_pic ? (
                                                <img
                                                    src={getAssetUrl(intern.profile_pic)}
                                                    alt={intern.full_name}
                                                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                                                />
                                            ) : (
                                                <div className="w-8 h-8 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] font-bold text-[11px] flex items-center justify-center shrink-0">
                                                    {intern.full_name.slice(0, 2).toUpperCase()}
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-slate-900 truncate">
                                                    {intern.full_name}
                                                </p>
                                                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                                    {getDutyPill(intern)}
                                                    {intern.clock_in && intern.clock_in !== '--' && (
                                                        <span className="text-[10px] font-mono text-slate-400">
                                                            {intern.clock_in}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {activeTab === 'missing' && (
                                            <button
                                                type="button"
                                                disabled={alreadyNudged}
                                                onClick={() => handleNudgeOne(intern)}
                                                className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition-all shrink-0 cursor-pointer ${
                                                    alreadyNudged
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                                        : 'bg-white hover:bg-[#0F766E] text-[#0F766E] hover:text-white border border-teal-200'
                                                }`}
                                            >
                                                {alreadyNudged ? (
                                                    <>
                                                        <Check className="w-3 h-3" />
                                                        <span>Sent</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Send className="w-3 h-3" />
                                                        <span>Remind</span>
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="py-8 text-center text-xs text-slate-400">
                            No interns in this status group right now.
                        </div>
                    )}
                </div>
            </div>

            {/* 1 + 3. TODAY'S INTERN STANDUP FEED & LEAVE APPROVAL QUEUE */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Today's Intern Standup Feed */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5">
                    <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center">
                                <MessageSquareText className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">Today&apos;s Intern Standup Feed</h3>
                                <p className="text-[11px] text-slate-400">
                                    Live daily accomplishment micro-logs submitted by student interns
                                </p>
                            </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[10.5px] font-bold tabular-nums">
                            {standups.filter((s) => s.is_today).length} today
                        </span>
                    </div>

                    {standups.length > 0 ? (
                        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                            {standups.slice(0, 8).map((entry) => (
                                <div
                                    key={entry.id}
                                    className="p-3.5 rounded-xl bg-[#F6F8FB] border border-slate-200/80 space-y-1.5"
                                >
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-slate-900">
                                                {entry.student_name}
                                            </span>
                                            <span className="text-[10.5px] text-slate-400">
                                                {entry.course || 'OJT Intern'}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[10px] font-bold">
                                                {entry.mood || 'Productive'}
                                            </span>
                                            <span className="text-[10px] font-mono text-slate-400">
                                                {entry.is_today ? 'Today' : entry.log_date}
                                            </span>
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                                        {entry.summary}
                                    </p>
                                    {entry.blockers && (
                                        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/70 rounded-lg px-2.5 py-1">
                                            <strong>Note / Blocker:</strong> {entry.blockers}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="py-10 text-center text-xs text-slate-400">
                            Daily standup updates will appear here as interns log today&apos;s work on their dashboard.
                        </div>
                    )}
                </div>

                {/* Official Leave & Excuse Slip Approval Queue */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5">
                    <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-600 flex items-center justify-center">
                                <CalendarOff className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">Excuse &amp; Leave Approvals</h3>
                                <p className="text-[11px] text-slate-400">
                                    1-click approval marks date as Excused on DTR
                                </p>
                            </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10.5px] font-bold tabular-nums">
                            {pendingLeaves.length} pending
                        </span>
                    </div>

                    {leaves.length > 0 ? (
                        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                            {leaves.slice(0, 8).map((lv) => (
                                <div
                                    key={lv.id}
                                    className="p-3 rounded-xl bg-[#F6F8FB] border border-slate-200/80 space-y-2"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-900 truncate">
                                                {lv.student_name}
                                            </p>
                                            <p className="text-[10.5px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                                <Clock className="w-3 h-3 text-[#0F766E]" />
                                                <span>
                                                    {lv.leave_date} • <strong>{lv.leave_type}</strong>
                                                </span>
                                            </p>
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
                                            {lv.status}
                                        </span>
                                    </div>

                                    <p className="text-[11.5px] text-slate-600 leading-relaxed">{lv.reason}</p>

                                    <div className="flex items-center justify-between gap-2 pt-1">
                                        {lv.attachment_url ? (
                                            <a
                                                href={getAssetUrl(lv.attachment_url)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline"
                                            >
                                                <ExternalLink className="w-3 h-3" />
                                                <span>View Proof</span>
                                            </a>
                                        ) : (
                                            <span className="text-[10.5px] text-slate-400">No attachment</span>
                                        )}

                                        {lv.status === 'Pending' && (
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    disabled={reviewingLeaveId === lv.id}
                                                    onClick={() => handleReviewLeave(lv.id, 'Approved')}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#134E4A] text-white text-[10.5px] font-bold cursor-pointer disabled:opacity-50"
                                                >
                                                    <Check className="w-3 h-3" />
                                                    <span>Approve</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={reviewingLeaveId === lv.id}
                                                    onClick={() => handleReviewLeave(lv.id, 'Rejected')}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-[10.5px] font-bold cursor-pointer disabled:opacity-50"
                                                >
                                                    <X className="w-3 h-3" />
                                                    <span>Decline</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="py-10 text-center text-xs text-slate-400">
                            No student excuse or leave slips filed yet.
                        </div>
                    )}
                </div>
            </div>

            {/* Clickable Roll-Call Intern Quick-Drawer */}
            {drawerIntern && (
                <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex justify-end" onClick={() => setDrawerIntern(null)}>
                    <div
                        role="dialog"
                        aria-modal="true"
                        className="ml-drawer-enter w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                            <div className="flex items-center gap-3 min-w-0">
                                {drawerIntern.profile_pic ? (
                                    <img
                                        src={getAssetUrl(drawerIntern.profile_pic)}
                                        alt={drawerIntern.full_name}
                                        className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                                    />
                                ) : (
                                    <div className="w-10 h-10 rounded-full bg-teal-50 text-[#0F766E] border border-teal-200 flex items-center justify-center font-extrabold text-sm shrink-0">
                                        {drawerIntern.full_name.slice(0, 2).toUpperCase()}
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <h4 className="text-sm font-extrabold text-slate-900 truncate">{drawerIntern.full_name}</h4>
                                    <p className="text-[11px] text-slate-500 truncate">{drawerIntern.student_id || 'OJT Intern'} • {drawerIntern.ojt_batch || 'Active Batch'}</p>
                                </div>
                            </div>
                            <button onClick={() => setDrawerIntern(null)} className="p-2 rounded-xl hover:bg-slate-200/70 text-slate-500">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                            <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                                <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-400">Today&apos;s Duty Status</p>
                                    <div className="mt-1">{getDutyPill(drawerIntern)}</div>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] font-bold uppercase text-slate-400">Shift Log</p>
                                    <p className="font-bold text-slate-800 mt-0.5">
                                        {drawerIntern.clock_in ? `In ${drawerIntern.clock_in}` : 'Not clocked in'}
                                        {drawerIntern.clock_out ? ` • Out ${drawerIntern.clock_out}` : ''}
                                    </p>
                                    {(drawerIntern.break_minutes || 0) > 0 && (
                                        <p className="text-[10px] text-amber-700 font-semibold">Break: {drawerIntern.break_minutes} mins</p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2 p-4 rounded-xl border border-slate-200">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Intern Snapshot</p>
                                <div className="space-y-1.5 text-slate-700">
                                    <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-400" /> {drawerIntern.email}</p>
                                    {drawerIntern.phone && <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /> {drawerIntern.phone}</p>}
                                    <p className="flex items-center gap-2"><GraduationCap className="w-3.5 h-3.5 text-slate-400" /> {drawerIntern.course || 'OJT Program'} ({drawerIntern.ojt_hours_required || 400} hrs target)</p>
                                    {drawerIntern.supervisor_name && <p className="flex items-center gap-2"><User className="w-3.5 h-3.5 text-slate-400" /> Supervisor: {drawerIntern.supervisor_name}</p>}
                                </div>
                            </div>

                            <div className="space-y-2 p-4 rounded-xl border border-slate-200 bg-teal-50/30">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] flex items-center gap-1.5">
                                    <MessageSquareText className="w-3.5 h-3.5" /> Today&apos;s Daily Standup Note
                                </p>
                                {drawerIntern.today_work_log ? (
                                    <div className="space-y-1.5">
                                        <p className="text-slate-800 whitespace-pre-line leading-relaxed">{drawerIntern.today_work_log.summary}</p>
                                        {drawerIntern.today_work_log.blockers && (
                                            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                                                <strong>Blocker:</strong> {drawerIntern.today_work_log.blockers}
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-slate-400 italic">No daily work note logged yet today.</p>
                                )}
                            </div>
                        </div>

                        <div className="p-4 border-t border-slate-200 bg-slate-50 grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                disabled={nudgedIds.has(drawerIntern.id)}
                                onClick={() => handleNudgeOne(drawerIntern)}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                                <Send className="w-3.5 h-3.5" /> {nudgedIds.has(drawerIntern.id) ? 'Reminder Sent' : 'Send Nudge'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setClearanceStudentId(drawerIntern.id);
                                    setDrawerIntern(null);
                                }}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                            >
                                <FolderCheck className="w-3.5 h-3.5 text-[#0F766E]" /> Clearance Pack
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setDrawerIntern(null);
                                    navigate('/manage-students');
                                }}
                                className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer"
                            >
                                <ExternalLink className="w-3.5 h-3.5" /> Open Full Intern Directory
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <OJTClearancePackModal
                isOpen={clearanceStudentId !== null}
                onClose={() => setClearanceStudentId(null)}
                studentId={clearanceStudentId || 'mine'}
            />
        </div>
    );
};
