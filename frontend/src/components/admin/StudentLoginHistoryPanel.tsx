import React, { useState, useEffect, useMemo } from 'react';
import {
    History,
    ChevronDown,
    ChevronUp,
    Clock,
    CheckCircle2,
    AlertTriangle,
    XCircle,
    X,
    Download,
    RefreshCw,
    Search,
    Calendar,
} from 'lucide-react';
import api from '../../services/api';
import { exportToCSV } from '../../utils/exportCsv';

export interface AttendanceHistoryLog {
    id: number;
    user_id?: number;
    student_name?: string;
    student_id?: string | number;
    course?: string;
    date?: string;
    clock_in?: string | null;
    clock_out?: string | null;
    total_hours?: number | string | null;
    status?: string;
    approval_status?: string;
    admin_remarks?: string | null;
    is_active?: boolean | number;
}

// ==========================================
// Shared in-memory cache for /attendance/all
// ==========================================
let cachedAttendanceLogs: AttendanceHistoryLog[] | null = null;
let cachedAt = 0;
let inflightPromise: Promise<AttendanceHistoryLog[]> | null = null;
const CACHE_TTL_MS = 60_000;

async function fetchAttendanceLogsCached(force = false): Promise<AttendanceHistoryLog[]> {
    const now = Date.now();
    if (!force && cachedAttendanceLogs && now - cachedAt < CACHE_TTL_MS) {
        return cachedAttendanceLogs;
    }
    if (!force && inflightPromise) {
        return inflightPromise;
    }

    inflightPromise = api
        .get('/attendance/all')
        .then((res) => {
            const data = res.data?.success
                ? res.data.data || []
                : Array.isArray(res.data)
                ? res.data
                : [];
            cachedAttendanceLogs = data;
            cachedAt = Date.now();
            inflightPromise = null;
            return data;
        })
        .catch((err) => {
            console.error('Failed to fetch student login/attendance history:', err);
            inflightPromise = null;
            return cachedAttendanceLogs || [];
        });

    return inflightPromise;
}

export function useStudentHistoryCache(externalLogs?: AttendanceHistoryLog[]) {
    const [logs, setLogs] = useState<AttendanceHistoryLog[]>(
        externalLogs && externalLogs.length > 0 ? externalLogs : cachedAttendanceLogs || []
    );
    const [loading, setLoading] = useState<boolean>(false);

    useEffect(() => {
        if (externalLogs && externalLogs.length > 0) {
            setLogs(externalLogs);
            return;
        }
        let active = true;
        setLoading(true);
        fetchAttendanceLogsCached().then((data) => {
            if (active) {
                setLogs(data);
                setLoading(false);
            }
        });
        return () => {
            active = false;
        };
    }, [externalLogs]);

    const refresh = async () => {
        setLoading(true);
        const data = await fetchAttendanceLogsCached(true);
        setLogs(data);
        setLoading(false);
    };

    return { logs, loading, refresh };
}

export function filterLogsForStudent(
    logs: AttendanceHistoryLog[],
    userId?: number | string | null,
    studentName?: string | null
): AttendanceHistoryLog[] {
    const normalizedName = (studentName || '').trim().toLowerCase();
    const numericId =
        userId !== undefined && userId !== null && userId !== '' && !isNaN(Number(userId))
            ? Number(userId)
            : null;

    const matched = logs.filter((log) => {
        if (numericId !== null && log.user_id !== undefined && Number(log.user_id) === numericId) {
            return true;
        }
        if (normalizedName && (log.student_name || '').trim().toLowerCase() === normalizedName) {
            return true;
        }
        return false;
    });

    return matched.sort((a, b) => {
        const da = new Date(a.date || 0).getTime();
        const db = new Date(b.date || 0).getTime();
        if (db !== da) return db - da;
        return (b.id || 0) - (a.id || 0);
    });
}

const formatTimeStr = (timeStr?: string | null) => {
    if (!timeStr) return '—';
    try {
        if (timeStr.includes('T')) {
            return new Date(timeStr).toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
            });
        }
        const parts = timeStr.split(':');
        if (parts.length >= 2) {
            const h = parseInt(parts[0], 10);
            const m = parts[1].slice(0, 2);
            if (!isNaN(h)) {
                const ampm = h >= 12 ? 'PM' : 'AM';
                const hour12 = h % 12 || 12;
                return `${String(hour12).padStart(2, '0')}:${m} ${ampm}`;
            }
        }
        return timeStr;
    } catch {
        return timeStr;
    }
};

const formatDateLabel = (dateStr?: string) => {
    if (!dateStr) return { main: '—', day: '' };
    try {
        const clean = dateStr.split('T')[0];
        const d = new Date(clean + 'T00:00:00');
        if (isNaN(d.getTime())) return { main: dateStr, day: '' };
        return {
            main: d.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
            }),
            day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        };
    } catch {
        return { main: dateStr, day: '' };
    }
};

const renderStatusPill = (status?: string) => {
    const s = (status || 'Present').toLowerCase();
    if (s === 'present') {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3" /> Present
            </span>
        );
    }
    if (s === 'late') {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                <AlertTriangle className="w-3 h-3" /> Late
            </span>
        );
    }
    if (s === 'absent') {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                <XCircle className="w-3 h-3" /> Absent
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            {status || 'Recorded'}
        </span>
    );
};

// ==========================================
// 1. History / Hide Pill Toggle Button
// ==========================================
interface HistoryToggleButtonProps {
    isOpen: boolean;
    onClick: () => void;
    count?: number;
}

export const HistoryToggleButton: React.FC<HistoryToggleButtonProps> = ({
    isOpen,
    onClick,
    count,
}) => {
    return (
        <button
            type="button"
            onClick={(e) => {
                e.stopPropagation();
                onClick();
            }}
            title={isOpen ? 'Hide login & attendance history' : 'View login & attendance history'}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                isOpen
                    ? 'ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white shadow-xs'
                    : 'bg-teal-50/90 hover:bg-[#0F766E] text-[#0F766E] hover:text-white border border-teal-200/90 hover:border-[#0F766E]'
            }`}
        >
            {isOpen ? (
                <>
                    <span>Hide</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                </>
            ) : (
                <>
                    <History className="w-3 h-3" />
                    <span>History{typeof count === 'number' && count > 0 ? ` (${count})` : ''}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                </>
            )}
        </button>
    );
};

// ==========================================
// 2. Expandable Nested History Row + Full Drawer
// ==========================================
interface StudentHistoryExpandableRowProps {
    colSpan: number;
    userId?: number | string | null;
    studentName: string;
    studentRef?: string | number | null;
    externalLogs?: AttendanceHistoryLog[];
}

export const StudentHistoryExpandableRow: React.FC<StudentHistoryExpandableRowProps> = ({
    colSpan,
    userId,
    studentName,
    studentRef,
    externalLogs,
}) => {
    const { logs, loading, refresh } = useStudentHistoryCache(externalLogs);
    const [viewMode, setViewMode] = useState<'logins' | 'all'>('logins');
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [drawerFilter, setDrawerFilter] = useState<'All' | 'Present' | 'Late' | 'Absent'>('All');
    const [drawerSearch, setDrawerSearch] = useState('');

    const studentLogs = useMemo(
        () => filterLogsForStudent(logs, userId, studentName),
        [logs, userId, studentName]
    );

    const loginOnlyLogs = useMemo(
        () => studentLogs.filter((l) => Boolean(l.clock_in) || (l.status || '').toLowerCase() !== 'absent'),
        [studentLogs]
    );

    const activeInlineList = viewMode === 'logins' ? loginOnlyLogs : studentLogs;
    const inlinePreview = activeInlineList.slice(0, 8);

    const summary = useMemo(() => {
        let present = 0;
        let late = 0;
        let absent = 0;
        let totalHours = 0;
        studentLogs.forEach((l) => {
            const s = (l.status || '').toLowerCase();
            if (s === 'present') present++;
            else if (s === 'late') late++;
            else if (s === 'absent') absent++;
            if (l.approval_status !== 'Rejected') {
                totalHours += Number(l.total_hours || 0);
            }
        });
        return { present, late, absent, totalHours, logins: loginOnlyLogs.length };
    }, [studentLogs, loginOnlyLogs.length]);

    const drawerFilteredLogs = useMemo(() => {
        return studentLogs.filter((l) => {
            if (drawerFilter !== 'All' && (l.status || '').toLowerCase() !== drawerFilter.toLowerCase()) {
                return false;
            }
            if (drawerSearch.trim()) {
                const q = drawerSearch.trim().toLowerCase();
                const dateFmt = formatDateLabel(l.date).main.toLowerCase();
                return (
                    dateFmt.includes(q) ||
                    (l.status || '').toLowerCase().includes(q) ||
                    (l.approval_status || '').toLowerCase().includes(q) ||
                    (l.admin_remarks || '').toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [studentLogs, drawerFilter, drawerSearch]);

    const handleExportStudentHistory = () => {
        if (studentLogs.length === 0) return;
        const rows = studentLogs.map((l, idx) => ({
            '#': idx + 1,
            Student: studentName,
            Date: formatDateLabel(l.date).main,
            'Clock In (Login)': formatTimeStr(l.clock_in),
            'Clock Out (Logout)': l.clock_out ? formatTimeStr(l.clock_out) : l.clock_in ? 'Active' : '—',
            'Hours Rendered': l.total_hours ? Number(l.total_hours).toFixed(2) : '0.00',
            Status: l.status || 'Recorded',
            Approval: l.approval_status || 'Approved',
            Remarks: l.admin_remarks || '',
        }));
        exportToCSV(`MentorLog_LoginHistory_${studentName.replace(/\s+/g, '_')}.csv`, rows);
    };

    return (
        <>
            <tr className="exec-expand-row">
                <td colSpan={colSpan} className="exec-expand-cell">
                    <div className="rounded-xl border border-teal-200/90 bg-white overflow-hidden shadow-xs">
                        {/* Ocean Teal Breakdown Header Bar */}
                        <div className="bg-teal-50/75 border-b border-teal-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-6 h-6 rounded-md bg-teal-100/90 text-[#0F766E] flex items-center justify-center shrink-0">
                                    <History className="w-3.5 h-3.5" />
                                </div>
                                <span className="text-xs font-bold text-[#134E4A] truncate">
                                    Login &amp; Attendance History — {studentName}
                                    {studentRef ? ` (${studentRef})` : ''}
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                                {/* Quick View Filter */}
                                <div className="inline-flex items-center bg-white border border-teal-200/80 rounded-full p-0.5 text-[10.5px] font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('logins')}
                                        className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                                            viewMode === 'logins'
                                                ? 'bg-[#0F766E] text-white'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        Logins ({summary.logins})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('all')}
                                        className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                                            viewMode === 'all'
                                                ? 'bg-[#0F766E] text-white'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        All ({studentLogs.length})
                                    </button>
                                </div>

                                <span className="text-[11px] font-medium text-slate-500 tabular-nums hidden sm:inline">
                                    Present: <strong className="text-emerald-700">{summary.present}</strong> · Late:{' '}
                                    <strong className="text-amber-600">{summary.late}</strong>
                                </span>

                                <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                                    Total:{' '}
                                    <strong className="text-[#0F766E] font-extrabold">
                                        {summary.totalHours.toFixed(1)} hrs
                                    </strong>
                                </span>

                                <button
                                    type="button"
                                    onClick={() => setDrawerOpen(true)}
                                    className="px-3 py-1 bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-slate-700 hover:text-[#0F766E] rounded-full text-[11px] font-semibold transition-all cursor-pointer shadow-2xs"
                                >
                                    Full Drawer
                                </button>
                            </div>
                        </div>

                        {/* Nested Dark Forest-Green Table */}
                        {loading && logs.length === 0 ? (
                            <div className="py-8 text-center text-xs text-slate-400 animate-pulse">
                                Loading login history for {studentName}...
                            </div>
                        ) : inlinePreview.length === 0 ? (
                            <div className="py-7 text-center text-xs text-slate-400">
                                {viewMode === 'logins' && studentLogs.length > 0 ? (
                                    <span>
                                        No clock-in sessions recorded yet.{' '}
                                        <button
                                            type="button"
                                            onClick={() => setViewMode('all')}
                                            className="text-[#0F766E] font-semibold underline cursor-pointer"
                                        >
                                            Show all {studentLogs.length} attendance records
                                        </button>
                                    </span>
                                ) : (
                                    'No login or attendance history recorded yet for this intern.'
                                )}
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="exec-table text-left text-xs">
                                    <thead>
                                        <tr>
                                            <th className="w-10">#</th>
                                            <th>Date</th>
                                            <th>Clock In (Login)</th>
                                            <th>Clock Out (Logout)</th>
                                            <th>Hours Rendered</th>
                                            <th>Status</th>
                                            <th>Approval &amp; Remarks</th>
                                        </tr>
                                    </thead>
                                    <tbody className="text-slate-700">
                                        {inlinePreview.map((log, idx) => {
                                            const d = formatDateLabel(log.date);
                                            const hrs = Number(log.total_hours || 0);
                                            return (
                                                <tr key={`${log.id}-${idx}`}>
                                                    <td className="text-slate-400 font-semibold tabular-nums">
                                                        {idx + 1}
                                                    </td>
                                                    <td className="whitespace-nowrap">
                                                        <span className="font-bold text-slate-900">{d.main}</span>
                                                        {d.day && (
                                                            <span className="ml-1.5 text-[10px] font-semibold text-slate-400 uppercase">
                                                                {d.day}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="tabular-nums">
                                                        {log.clock_in ? (
                                                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                                                                {formatTimeStr(log.clock_in)}
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-400">—</span>
                                                        )}
                                                    </td>
                                                    <td className="tabular-nums">
                                                        {log.clock_out ? (
                                                            <span className="font-medium text-slate-700">
                                                                {formatTimeStr(log.clock_out)}
                                                            </span>
                                                        ) : log.clock_in ? (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-bold">
                                                                Active Shift
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-400">—</span>
                                                        )}
                                                    </td>
                                                    <td className="tabular-nums">
                                                        <span
                                                            className={`font-bold ${
                                                                hrs > 0 ? 'text-[#0F766E]' : 'text-slate-400'
                                                            }`}
                                                        >
                                                            {hrs > 0 ? `${hrs.toFixed(2)} hrs` : '0.00 hrs'}
                                                        </span>
                                                    </td>
                                                    <td>{renderStatusPill(log.status)}</td>
                                                    <td className="max-w-[220px]">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span
                                                                className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${
                                                                    log.approval_status === 'Rejected'
                                                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                                        : log.approval_status === 'Pending'
                                                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                        : 'bg-slate-50 text-slate-600 border-slate-200'
                                                                }`}
                                                            >
                                                                {log.approval_status || 'Approved'}
                                                            </span>
                                                            {log.admin_remarks && (
                                                                <span
                                                                    className="text-[10.5px] text-slate-400 truncate max-w-[140px]"
                                                                    title={log.admin_remarks}
                                                                >
                                                                    · {log.admin_remarks}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>

                                {activeInlineList.length > inlinePreview.length && (
                                    <div className="bg-slate-50/80 border-t border-slate-100 px-4 py-2 flex items-center justify-between text-[11px] text-slate-500">
                                        <span>
                                            Showing latest <strong>{inlinePreview.length}</strong> of{' '}
                                            <strong>{activeInlineList.length}</strong> records
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setDrawerOpen(true)}
                                            className="font-bold text-[#0F766E] hover:underline cursor-pointer"
                                        >
                                            Open Full Drawer ({studentLogs.length} total) →
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </td>
            </tr>

            {/* Full History Slide-Over Drawer */}
            {drawerOpen && (
                <div
                    className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[2px] animate-in fade-in duration-150"
                    onClick={() => setDrawerOpen(false)}
                >
                    <div
                        className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Drawer Top Header */}
                        <div className="bg-[#134E4A] text-white px-6 py-4 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-teal-800/80 border border-teal-700 flex items-center justify-center shrink-0">
                                    <History className="w-4.5 h-4.5 text-teal-100" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-sm font-bold truncate">
                                        {studentName} — Full Login &amp; Attendance History
                                    </h3>
                                    <p className="text-[11px] text-teal-200/90 truncate">
                                        {studentRef ? `Ref: ${studentRef} · ` : ''}
                                        Complete chronological shift clock-ins, clock-outs, and credited hours
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDrawerOpen(false)}
                                className="p-1.5 rounded-lg text-teal-100 hover:bg-teal-800 transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Drawer KPI Summary Row */}
                        <div className="grid grid-cols-4 gap-2.5 p-4 bg-[#F6F8FB] border-b border-slate-200/80">
                            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Total Logins
                                </p>
                                <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                                    {summary.logins}
                                </p>
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                                    Present
                                </p>
                                <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                                    {summary.present}
                                </p>
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                                    Late
                                </p>
                                <p className="text-lg font-extrabold text-amber-600 tabular-nums mt-0.5">
                                    {summary.late}
                                </p>
                            </div>
                            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                                    Total Hours
                                </p>
                                <p className="text-lg font-extrabold text-[#0F766E] tabular-nums mt-0.5">
                                    {summary.totalHours.toFixed(1)}h
                                </p>
                            </div>
                        </div>

                        {/* Drawer Filter & Actions Toolbar */}
                        <div className="px-4 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                            <div className="flex items-center gap-1.5">
                                {(['All', 'Present', 'Late', 'Absent'] as const).map((tab) => (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => setDrawerFilter(tab)}
                                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                                            drawerFilter === tab
                                                ? 'bg-[#0F766E] text-white'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {tab}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-2">
                                <div className="relative">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={drawerSearch}
                                        onChange={(e) => setDrawerSearch(e.target.value)}
                                        placeholder="Filter date or remark..."
                                        className="pl-8 pr-3 py-1 bg-[#F6F8FB] border border-slate-200 rounded-full text-xs text-slate-700 outline-none focus:bg-white focus:border-teal-600 w-44"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={refresh}
                                    title="Refresh history"
                                    className="p-1.5 rounded-full border border-slate-200 text-slate-500 hover:text-[#0F766E] hover:bg-teal-50 cursor-pointer"
                                >
                                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                                </button>
                                <button
                                    type="button"
                                    onClick={handleExportStudentHistory}
                                    disabled={studentLogs.length === 0}
                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-teal-50 hover:bg-[#0F766E] text-[#0F766E] hover:text-white border border-teal-200 text-[11px] font-semibold transition-all disabled:opacity-40 cursor-pointer"
                                >
                                    <Download className="w-3 h-3" />
                                    <span>CSV</span>
                                </button>
                            </div>
                        </div>

                        {/* Drawer Table Body */}
                        <div className="flex-1 overflow-y-auto p-4 bg-[#F6F8FB]">
                            <div className="exec-table-card ml-page-enter">
                                {drawerFilteredLogs.length === 0 ? (
                                    <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                                        <Calendar className="w-7 h-7 text-slate-300" />
                                        <span>No matching login history entries found.</span>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="exec-table text-left text-xs">
                                            <thead>
                                                <tr>
                                                    <th className="w-10">#</th>
                                                    <th>Date</th>
                                                    <th>Clock In</th>
                                                    <th>Clock Out</th>
                                                    <th>Hours</th>
                                                    <th>Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="text-slate-700">
                                                {drawerFilteredLogs.map((log, idx) => {
                                                    const d = formatDateLabel(log.date);
                                                    const hrs = Number(log.total_hours || 0);
                                                    return (
                                                        <tr key={`drawer-${log.id}-${idx}`}>
                                                            <td className="text-slate-400 font-semibold tabular-nums">
                                                                {idx + 1}
                                                            </td>
                                                            <td className="whitespace-nowrap">
                                                                <p className="font-bold text-slate-900">{d.main}</p>
                                                                <p className="text-[10px] text-slate-400 uppercase">
                                                                    {d.day}
                                                                    {log.approval_status ? ` · ${log.approval_status}` : ''}
                                                                </p>
                                                            </td>
                                                            <td className="tabular-nums font-medium text-slate-800">
                                                                {formatTimeStr(log.clock_in)}
                                                            </td>
                                                            <td className="tabular-nums text-slate-700">
                                                                {log.clock_out
                                                                    ? formatTimeStr(log.clock_out)
                                                                    : log.clock_in
                                                                    ? 'Active'
                                                                    : '—'}
                                                            </td>
                                                            <td className="tabular-nums font-bold text-[#0F766E]">
                                                                {hrs > 0 ? `${hrs.toFixed(2)}h` : '—'}
                                                            </td>
                                                            <td>
                                                                <div className="space-y-0.5">
                                                                    {renderStatusPill(log.status)}
                                                                    {log.admin_remarks && (
                                                                        <p className="text-[10px] text-slate-400 italic truncate max-w-[140px]">
                                                                            {log.admin_remarks}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Drawer Footer */}
                        <div className="px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-[#0F766E]" />
                                Showing <strong className="text-slate-800">{drawerFilteredLogs.length}</strong> of{' '}
                                <strong className="text-slate-800">{studentLogs.length}</strong> records
                            </span>
                            <button
                                type="button"
                                onClick={() => setDrawerOpen(false)}
                                className="px-4 py-1.5 rounded-full bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold text-xs transition-colors cursor-pointer"
                            >
                                Close Drawer
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};
