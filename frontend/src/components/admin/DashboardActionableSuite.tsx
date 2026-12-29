import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import {
    AlertCircle,
    ChevronRight,
    Clock,
    FileCheck2,
    Inbox,
    CheckSquare,
    UserPlus,
    Plus,
    ClipboardList,
    FileText,
    BarChart3,
    Award,
    ShieldCheck,
} from 'lucide-react';
import { CHART_TOOLTIP_STYLE } from '../ui/DashboardWidgets';

interface DashboardUser {
    id: number;
    full_name: string;
    student_id?: string;
    course?: string;
    ojt_hours_required?: number;
    role?: string;
}

interface DashboardAttendanceLog {
    id: number;
    user_id?: number;
    student_name: string;
    date?: string;
    clock_in: string;
    clock_out: string | null;
    status: 'Present' | 'Late' | 'Absent' | 'Excused';
    total_hours?: number;
}

interface DashboardDocument {
    id: number;
    status?: string;
    document_type?: string;
}

interface DashboardActionableSuiteProps {
    students: DashboardUser[];
    logs: DashboardAttendanceLog[];
    documents: DashboardDocument[];
    pendingTasksCount: number;
    pendingRequestsCount: number;
    atRiskCount: number;
    lateCount: number;
    absentCount: number;
}

const PROGRAM_COLORS = [
    '#0F766E', // Ocean Teal
    '#6366F1', // Indigo
    '#F59E0B', // Amber
    '#0EA5E9', // Sky
    '#EC4899', // Pink
    '#10B981', // Emerald
    '#8B5CF6', // Violet
];

const formatShortDate = (raw?: string) => {
    if (!raw) return '—';
    const clean = String(raw).split('T')[0];
    const d = new Date(clean + 'T00:00:00');
    if (isNaN(d.getTime())) return clean;
    return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatShiftClock = (raw?: string | null) => {
    if (!raw) return '--';
    if (raw.includes('T')) {
        const d = new Date(raw);
        if (!isNaN(d.getTime())) {
            return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
        }
    }
    return raw.slice(0, 8);
};

export const DashboardActionableSuite: React.FC<DashboardActionableSuiteProps> = ({
    students,
    logs,
    documents,
    pendingTasksCount,
    pendingRequestsCount,
    atRiskCount,
    lateCount,
    absentCount,
}) => {
    const navigate = useNavigate();

    // Helper: rendered hours per intern
    const hoursByStudent = useMemo(() => {
        const map = new Map<string, number>();
        logs.forEach((l) => {
            const hrs = Number(l.total_hours) || 0;
            if (l.user_id) {
                map.set(`id:${l.user_id}`, (map.get(`id:${l.user_id}`) || 0) + hrs);
            }
            if (l.student_name) {
                map.set(`name:${l.student_name}`, (map.get(`name:${l.student_name}`) || 0) + hrs);
            }
        });
        return map;
    }, [logs]);

    const getHours = (s: DashboardUser) =>
        hoursByStudent.get(`id:${s.id}`) ?? hoursByStudent.get(`name:${s.full_name}`) ?? 0;

    // 1. Pie Chart A: Intern Distribution by Program / Course
    const programStats = useMemo(() => {
        const grouped = new Map<
            string,
            { program: string; interns: number; required: number; rendered: number }
        >();

        students.forEach((s) => {
            const prog = (s.course || 'BS Information Technology').trim() || 'General OJT';
            const req = Number(s.ojt_hours_required) || 600;
            const rend = getHours(s);
            const curr = grouped.get(prog) || { program: prog, interns: 0, required: 0, rendered: 0 };
            curr.interns += 1;
            curr.required += req;
            curr.rendered += rend;
            grouped.set(prog, curr);
        });

        const list = Array.from(grouped.values()).sort((a, b) => b.interns - a.interns);
        const totalInterns = list.reduce((acc, item) => acc + item.interns, 0) || 1;

        return list.map((item, idx) => {
            const pct = (item.interns / totalInterns) * 100;
            const completionPct = item.required > 0 ? Math.min(100, (item.rendered / item.required) * 100) : 0;
            const variance = item.rendered - item.required;
            return {
                ...item,
                sharePct: pct,
                completionPct,
                variance,
                color: PROGRAM_COLORS[idx % PROGRAM_COLORS.length],
            };
        });
    }, [students, hoursByStudent]);

    // 2. Pie Chart B: Compliance Vault Overview (falls back to Attendance status if 0 docs)
    const complianceOverview = useMemo(() => {
        const approvedDocs = documents.filter((d) => (d.status || '').toLowerCase() === 'approved').length;
        const pendingDocs = documents.filter(
            (d) => !d.status || (d.status || '').toLowerCase() === 'pending'
        ).length;
        const rejectedDocs = documents.filter((d) => (d.status || '').toLowerCase() === 'rejected').length;
        const totalDocs = approvedDocs + pendingDocs + rejectedDocs;

        if (totalDocs > 0) {
            return {
                title: 'Compliance Vault Overview',
                subtitle: 'MOA, Waiver, Medical & practicum file verification',
                total: totalDocs,
                pendingCount: pendingDocs,
                slices: [
                    { name: 'Approved', value: approvedDocs, color: '#10B981' },
                    { name: 'Pending Review', value: pendingDocs, color: '#F59E0B' },
                    { name: 'Re-upload / Rejected', value: rejectedDocs, color: '#EF4444' },
                ],
            };
        }

        const presentLogs = logs.filter((l) => l.status === 'Present').length;
        const totalLogs = presentLogs + lateCount + absentCount;
        return {
            title: 'Shift Verification Overview',
            subtitle: 'Verified attendance quality across intern shifts',
            total: totalLogs,
            pendingCount: 0,
            slices: [
                { name: 'Present On-Time', value: presentLogs, color: '#10B981' },
                { name: 'Late Arrival', value: lateCount, color: '#F59E0B' },
                { name: 'Absent', value: absentCount, color: '#EF4444' },
            ],
        };
    }, [documents, logs, lateCount, absentCount]);

    // 3. Horizontal Multi-Color Attention Bars (like "Top Quality Issues" in reference photo)
    const attentionBars = useMemo(() => {
        const raw = [
            { label: 'Absent Logs', count: absentCount, color: '#EF4444', path: '/manage-attendance' },
            { label: 'Late Clock-Ins', count: lateCount, color: '#F59E0B', path: '/manage-attendance' },
            { label: 'Pending Tasks', count: pendingTasksCount, color: '#0EA5E9', path: '/manage-tasks' },
            { label: 'Pending Documents', count: complianceOverview.pendingCount, color: '#10B981', path: '/admin/manage-submissions' },
            { label: 'Pending Requests', count: pendingRequestsCount, color: '#8B5CF6', path: '/manage-requests' },
            { label: 'At-Risk Interns', count: atRiskCount, color: '#06B6D4', path: '/manage-students' },
        ];
        const total = raw.reduce((sum, r) => sum + r.count, 0);
        const max = Math.max(1, ...raw.map((r) => r.count));
        return raw.map((r) => ({
            ...r,
            pct: total > 0 ? (r.count / total) * 100 : 0,
            barWidth: r.count > 0 ? Math.max(10, Math.round((r.count / max) * 100)) : 4,
        }));
    }, [absentCount, lateCount, pendingTasksCount, complianceOverview.pendingCount, pendingRequestsCount, atRiskCount]);

    // 4. Alert Summary Items (like "Alert Summary" in reference photo)
    const alertItems = [
        {
            count: atRiskCount,
            title: 'At-Risk Interns',
            subtitle: 'Require Immediate Attention',
            iconBg: 'bg-rose-500 text-white',
            path: '/manage-students',
            icon: AlertCircle,
        },
        {
            count: complianceOverview.pendingCount,
            title: 'Pending Compliance Files',
            subtitle: 'Awaiting Vault Verification',
            iconBg: 'bg-amber-500 text-white',
            path: '/admin/manage-submissions',
            icon: FileCheck2,
        },
        {
            count: pendingRequestsCount,
            title: 'Service Requests',
            subtitle: 'Need Coordinator Review',
            iconBg: 'bg-indigo-500 text-white',
            path: '/manage-requests',
            icon: Inbox,
        },
        {
            count: pendingTasksCount,
            title: 'Open OJT Deliverables',
            subtitle: 'Pending or In-Progress',
            iconBg: 'bg-sky-500 text-white',
            path: '/manage-tasks',
            icon: CheckSquare,
        },
    ];

    // 5. Recent Attendance Logs Table (like "Recent Orders" with inline Progress bars)
    const recentShifts = useMemo(() => {
        return [...logs]
            .sort((a, b) => (b.id || 0) - (a.id || 0))
            .slice(0, 6);
    }, [logs]);

    const quickActions = [
        { label: 'Enroll New Intern', icon: UserPlus, path: '/manage-students' },
        { label: 'Assign New OJT Task', icon: Plus, path: '/manage-tasks' },
        { label: 'Review Attendance Logs', icon: Clock, path: '/manage-attendance' },
        { label: 'Verify Document Vault', icon: FileText, path: '/admin/manage-submissions' },
        { label: 'Generate Weekly Reports', icon: BarChart3, path: '/weekly-reports' },
        { label: 'Manage Rubric Evaluations', icon: Award, path: '/manage-evaluations' },
        { label: 'Inspect Security Audit Logs', icon: ShieldCheck, path: '/manage-audit-logs' },
    ];

    const hasProgramData = programStats.length > 0;
    const hasComplianceData = complianceOverview.total > 0;

    return (
        <div className="ml-page-enter space-y-5">
            {/* ROW A: Side-by-Side Vibrant Multi-Color Donut/Pie Cards (Reference Style) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Donut 1: Interns by Course / Program */}
                <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5">
                    <div className="mb-3">
                        <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                            Interns by Course &amp; Program
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Enrollment distribution across academic tracks
                        </p>
                    </div>

                    {hasProgramData ? (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                            <div className="sm:col-span-5 h-[190px] relative">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={programStats.slice(0, 6)}
                                            dataKey="interns"
                                            nameKey="program"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={48}
                                            outerRadius={78}
                                            paddingAngle={2.5}
                                            stroke="#ffffff"
                                            strokeWidth={2}
                                        >
                                            {programStats.slice(0, 6).map((entry, idx) => (
                                                <Cell key={idx} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            contentStyle={CHART_TOOLTIP_STYLE}
                                            formatter={(value: any) => [`${value} intern(s)`, 'Enrolled']}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-xl font-extrabold text-slate-900 tabular-nums leading-none">
                                        {students.length}
                                    </span>
                                    <span className="text-[10px] font-semibold text-slate-400 mt-0.5">
                                        Interns
                                    </span>
                                </div>
                            </div>

                            <div className="sm:col-span-7 space-y-2.5">
                                {programStats.slice(0, 6).map((item) => (
                                    <div
                                        key={item.program}
                                        className="flex items-center justify-between gap-2 text-xs"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span
                                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                                style={{ backgroundColor: item.color }}
                                            />
                                            <span className="text-slate-700 font-medium truncate">
                                                {item.program}
                                            </span>
                                        </div>
                                        <span className="font-bold text-slate-900 tabular-nums shrink-0">
                                            {item.sharePct.toFixed(1)}%{' '}
                                            <span className="font-medium text-slate-400">({item.interns})</span>
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="h-[190px] flex items-center justify-center text-xs text-slate-400">
                            No intern course records available yet.
                        </div>
                    )}
                </div>

                {/* Donut 2: Compliance & Verification Overview */}
                <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5">
                    <div className="mb-3">
                        <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                            {complianceOverview.title}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">{complianceOverview.subtitle}</p>
                    </div>

                    {hasComplianceData ? (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                            <div className="sm:col-span-5 h-[190px] relative">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={complianceOverview.slices.filter((s) => s.value > 0)}
                                            dataKey="value"
                                            nameKey="name"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={48}
                                            outerRadius={78}
                                            paddingAngle={2.5}
                                            stroke="#ffffff"
                                            strokeWidth={2}
                                        >
                                            {complianceOverview.slices
                                                .filter((s) => s.value > 0)
                                                .map((entry, idx) => (
                                                    <Cell key={idx} fill={entry.color} />
                                                ))}
                                        </Pie>
                                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-xl font-extrabold text-slate-900 tabular-nums leading-none">
                                        {complianceOverview.total}
                                    </span>
                                    <span className="text-[10px] font-semibold text-slate-400 mt-0.5">
                                        Total
                                    </span>
                                </div>
                            </div>

                            <div className="sm:col-span-7 space-y-3">
                                {complianceOverview.slices.map((slice) => {
                                    const pct =
                                        complianceOverview.total > 0
                                            ? ((slice.value / complianceOverview.total) * 100).toFixed(1)
                                            : '0.0';
                                    return (
                                        <div
                                            key={slice.name}
                                            className="flex items-center justify-between gap-2 text-xs"
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span
                                                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                                                    style={{ backgroundColor: slice.color }}
                                                />
                                                <span className="text-slate-700 font-medium truncate">
                                                    {slice.name}
                                                </span>
                                            </div>
                                            <span className="font-bold text-slate-900 tabular-nums shrink-0">
                                                {slice.value}{' '}
                                                <span className="font-medium text-slate-400">({pct}%)</span>
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        <div className="h-[190px] flex items-center justify-center text-xs text-slate-400">
                            Verification ratios will populate as submissions arrive.
                        </div>
                    )}
                </div>
            </div>

            {/* ROW B: Program Performance Table + Horizontal Colored Breakdown Bars + Alert Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Table 1: OJT Performance by Program */}
                <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                        <div>
                            <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                                OJT Performance by Program
                            </h3>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                                Required vs rendered hours efficiency per academic course
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate('/weekly-reports')}
                            className="text-[11px] font-semibold text-[#0F766E] hover:underline cursor-pointer shrink-0"
                        >
                            Full Report →
                        </button>
                    </div>

                    <div className="overflow-x-auto touch-scroll-x flex-1">
                        <table className="w-full text-left text-xs border-collapse tabular-nums">
                            <thead>
                                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                                    <th className="py-2.5 px-4">Program</th>
                                    <th className="py-2.5 px-3 text-right">Required</th>
                                    <th className="py-2.5 px-3 text-right">Rendered</th>
                                    <th className="py-2.5 px-3 text-right">Variance</th>
                                    <th className="py-2.5 px-3 text-right">Efficiency</th>
                                    <th className="py-2.5 px-4 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {programStats.length > 0 ? (
                                    programStats.slice(0, 6).map((row) => {
                                        const onTrack = row.completionPct >= 50;
                                        return (
                                            <tr
                                                key={row.program}
                                                className="hover:bg-teal-50/40 transition-colors"
                                            >
                                                <td className="py-3 px-4 font-semibold text-slate-900 max-w-[155px] truncate">
                                                    <div className="flex items-center gap-2">
                                                        <span
                                                            className="w-2 h-2 rounded-full shrink-0"
                                                            style={{ backgroundColor: row.color }}
                                                        />
                                                        <span className="truncate">{row.program}</span>
                                                    </div>
                                                </td>
                                                <td className="py-3 px-3 text-right text-slate-600">
                                                    {row.required.toFixed(0)}h
                                                </td>
                                                <td className="py-3 px-3 text-right font-semibold text-slate-900">
                                                    {row.rendered.toFixed(1)}h
                                                </td>
                                                <td className="py-3 px-3 text-right text-slate-500">
                                                    {row.variance >= 0 ? `+${row.variance.toFixed(0)}h` : `${row.variance.toFixed(0)}h`}
                                                </td>
                                                <td className="py-3 px-3 text-right font-bold text-slate-800">
                                                    {row.completionPct.toFixed(1)}%
                                                </td>
                                                <td className="py-3 px-4 text-right">
                                                    <span
                                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10.5px] font-bold ${
                                                            onTrack
                                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                                                : 'bg-amber-50 text-amber-700 border border-amber-200/80'
                                                        }`}
                                                    >
                                                        {onTrack ? 'On Track' : 'Needs Boost'}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center text-slate-400">
                                            No program performance records yet.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Horizontal Multi-Color Attention Bars (Reference Style) */}
                <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 flex flex-col justify-between">
                    <div className="mb-4">
                        <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                            Top OJT Attention Items
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                            Live breakdown across portal queues
                        </p>
                    </div>

                    <div className="space-y-3.5 my-auto">
                        {attentionBars.map((bar) => (
                            <button
                                key={bar.label}
                                type="button"
                                onClick={() => navigate(bar.path)}
                                className="w-full text-left group cursor-pointer"
                            >
                                <div className="flex items-center justify-between text-[11.5px] mb-1">
                                    <span className="font-semibold text-slate-700 group-hover:text-[#0F766E] transition-colors truncate pr-2">
                                        {bar.label}
                                    </span>
                                    <span className="font-bold text-slate-900 tabular-nums shrink-0">
                                        {bar.count}{' '}
                                        <span className="font-medium text-slate-400">
                                            ({bar.pct.toFixed(0)}%)
                                        </span>
                                    </span>
                                </div>
                                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full rounded-full transition-all duration-500"
                                        style={{
                                            width: `${bar.barWidth}%`,
                                            backgroundColor: bar.color,
                                        }}
                                    />
                                </div>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Alert Summary Panel (Reference Style) */}
                <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 flex flex-col">
                    <div className="mb-3.5">
                        <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                            Alert Summary
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                            Priority items requiring coordinator review
                        </p>
                    </div>

                    <div className="space-y-2.5 flex-1 flex flex-col justify-between">
                        {alertItems.map((alert) => {
                            const Icon = alert.icon;
                            return (
                                <button
                                    key={alert.title}
                                    type="button"
                                    onClick={() => navigate(alert.path)}
                                    className="w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#F6F8FB] hover:bg-teal-50/70 border border-slate-200/70 hover:border-teal-200 transition-all text-left cursor-pointer group"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div
                                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-2xs ${alert.iconBg}`}
                                        >
                                            <Icon className="w-3.5 h-3.5" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-extrabold text-slate-900 tabular-nums leading-tight">
                                                {alert.count}{' '}
                                                <span className="font-semibold text-slate-700">
                                                    {alert.title}
                                                </span>
                                            </p>
                                            <p className="text-[10.5px] text-slate-400 truncate mt-0.5">
                                                {alert.subtitle}
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#0F766E] group-hover:translate-x-0.5 transition-all shrink-0" />
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* ROW C: Recent Shift Activity Progress Table + Quick Actions Card (Reference Style) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Table 2: Recent Attendance & Shift Activity */}
                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                        <div>
                            <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                                Recent Attendance &amp; Shift Logs
                            </h3>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                                Latest intern clock-ins with 8-hour daily shift completion bars
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate('/manage-attendance')}
                            className="text-[11px] font-semibold text-[#0F766E] hover:underline cursor-pointer shrink-0"
                        >
                            View All Logs →
                        </button>
                    </div>

                    <div className="overflow-x-auto touch-scroll-x">
                        <table className="w-full text-left text-xs border-collapse tabular-nums">
                            <thead>
                                <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                                    <th className="py-2.5 px-4">Log Ref</th>
                                    <th className="py-2.5 px-3">Intern</th>
                                    <th className="py-2.5 px-3">Date</th>
                                    <th className="py-2.5 px-3">Time In / Out</th>
                                    <th className="py-2.5 px-3">Status</th>
                                    <th className="py-2.5 px-4">Shift Progress</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {recentShifts.length > 0 ? (
                                    recentShifts.map((log) => {
                                        const hrs = Number(log.total_hours) || 0;
                                        const pct = Math.min(100, Math.round((hrs / 8) * 100));
                                        const barColor =
                                            log.status === 'Absent'
                                                ? '#EF4444'
                                                : pct >= 95
                                                ? '#10B981'
                                                : pct >= 50
                                                ? '#0F766E'
                                                : '#0EA5E9';
                                        const statusStyle =
                                            log.status === 'Present'
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                                : log.status === 'Late'
                                                ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                                                : 'bg-rose-50 text-rose-700 border-rose-200/80';

                                        return (
                                            <tr key={log.id} className="hover:bg-teal-50/40 transition-colors">
                                                <td className="py-3 px-4 font-mono text-[11px] font-semibold text-slate-500">
                                                    LOG-{String(log.id).padStart(4, '0')}
                                                </td>
                                                <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                                                    {log.student_name}
                                                </td>
                                                <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                                                    {formatShortDate(log.date || log.clock_in)}
                                                </td>
                                                <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                                                    {formatShiftClock(log.clock_in)} – {formatShiftClock(log.clock_out)}
                                                </td>
                                                <td className="py-3 px-3">
                                                    <span
                                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10.5px] font-bold border ${statusStyle}`}
                                                    >
                                                        {log.status}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 min-w-[140px]">
                                                    <div className="flex items-center gap-2">
                                                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                            <div
                                                                className="h-full rounded-full transition-all duration-500"
                                                                style={{
                                                                    width: `${pct}%`,
                                                                    backgroundColor: barColor,
                                                                }}
                                                            />
                                                        </div>
                                                        <span className="text-[11px] font-bold text-slate-700 w-9 text-right">
                                                            {pct}%
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center text-slate-400">
                                            No recent attendance shifts recorded yet.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Quick Actions Panel (Reference Style) */}
                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 flex flex-col">
                    <div className="flex items-center gap-2 mb-3.5 pb-2.5 border-b border-slate-100">
                        <ClipboardList className="w-4 h-4 text-[#0F766E]" />
                        <h3 className="text-[15px] font-bold text-slate-900 tracking-tight">
                            Quick Actions
                        </h3>
                    </div>

                    <div className="space-y-1.5 flex-1">
                        {quickActions.map((act) => {
                            const Icon = act.icon;
                            return (
                                <button
                                    key={act.label}
                                    type="button"
                                    onClick={() => navigate(act.path)}
                                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl hover:bg-teal-50/80 text-xs font-semibold text-[#0F766E] hover:text-[#134E4A] transition-colors cursor-pointer group"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <Icon className="w-3.5 h-3.5 shrink-0" />
                                        <span>{act.label}</span>
                                    </span>
                                    <ChevronRight className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};
