import { Fragment, useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Users, CheckSquare, Clock,
    RefreshCw, Plus, Megaphone,
    Calendar as CalendarIcon, MessageSquare, Inbox,
    Hourglass, AlertTriangle, ExternalLink
} from 'lucide-react';
import TaskFeed from './TaskFeed';
import api from '../../services/api';
import {
    KpiCard,
    SmoothLineChartCard,
    ModernBarChartCard,
    DonutBreakdownCard,
} from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { DashboardActionableSuite } from '../../components/admin/DashboardActionableSuite';
import { AdminDailyOpsPanel } from '../../components/admin/AdminDailyOpsPanel';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter } from '../../components/admin/TablePaginationFooter';

// --- TYPES ---
interface User {
    id: number;
    full_name: string;
    email: string;
    student_id?: string;
    course?: string;
    profile_pic?: string;
    ojt_hours_required?: number;
    role: 'admin' | 'student';
    created_at: string;
}

const getFullPicUrl = (path?: string) => getAssetUrl(path);

interface AttendanceLog {
    id: number;
    user_id?: number;
    student_name: string;
    date?: string;
    clock_in: string;
    clock_out: string | null;
    status: 'Present' | 'Late' | 'Absent' | 'Excused';
    total_hours?: number;
    is_active: boolean | number;
}

interface TaskLog {
    id: number;
    user_id: number;
    student_name?: string;
    profile_pic?: string;
    title: string;
    task_description: string;
    status: 'Pending' | 'In-Progress' | 'Completed';
    due_date: string;
}

interface AtRiskStudent {
    id: number;
    student_name: string;
    student_number: string;
    email: string;
    course: string;
    company_name: string;
    total_hours: number;
    required_hours: number;
    progress_percentage: number;
    absent_count: number;
    late_count: number;
    weekly_velocity: number;
    days_since_last_log: string;
    pace_status: 'On Track' | 'Behind Pace' | 'At-Risk' | 'Completed';
    risk_reason: string;
}

interface SystemStats {
    announcements: number;
    attendance: number;
    events: number;
    feedbacks: number;
    requests: number;
    tasks: number;
    users: number;
    attendanceDetails?: {
        present: number;
        late: number;
        absent: number;
    };
    taskDetails?: {
        pending: number;
        inProcess: number;
        completed: number;
    };
    requestDetails?: {
        pending: number;
        processing: number;
        accepted: number;
        rejected: number;
    };
    atRiskStudents?: AtRiskStudent[];
    atRiskCount?: number;
    studentPaceList?: AtRiskStudent[];
}

const PIE_COLORS = ['#2563EB', '#38BDF8', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#64748B'];

const pastelAvatarStyles = [
    'bg-blue-100 text-blue-700 border-blue-200',
    'bg-purple-100 text-purple-700 border-purple-200',
    'bg-emerald-100 text-emerald-700 border-emerald-200',
    'bg-amber-100 text-amber-700 border-amber-200',
    'bg-rose-100 text-rose-700 border-rose-200',
];
const getAvatarStyle = (id: number) => pastelAvatarStyles[id % pastelAvatarStyles.length];

const getInitials = (name?: string) => {
    if (!name) return 'UN';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
};

const AdminDashboard = () => {
    const navigate = useNavigate();
    const [users, setUsers] = useState<User[]>([]);
    const [logs, setLogs] = useState<AttendanceLog[]>([]);
    const [tasks, setTasks] = useState<TaskLog[]>([]);
    const [documents, setDocuments] = useState<Array<{ id: number; status?: string; document_type?: string }>>([]);
    const [analyticsStats, setAnalyticsStats] = useState<SystemStats | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [chartRange, setChartRange] = useState<'7D' | '30D' | 'ALL'>('ALL');
    const [isLoading, setIsLoading] = useState(false);
    const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);
    const [dashboardTab, setDashboardTab] = useState<'daily' | 'analytics' | 'roster' | 'all'>(() => {
        const saved = localStorage.getItem('mentorlog_admin_dashboard_tab');
        return saved === 'daily' || saved === 'analytics' || saved === 'roster' || saved === 'all' ? saved : 'daily';
    });

    useEffect(() => {
        localStorage.setItem('mentorlog_admin_dashboard_tab', dashboardTab);
    }, [dashboardTab]);

    const fetchAllData = useCallback(async () => {
        setIsLoading(true);
        try {
            const [userRes, attRes, taskRes, analyticsRes, docsRes] = await Promise.allSettled([
                api.get('/admin/users/all'),
                api.get('/attendance/all'),
                api.get('/tasks/all'),
                api.get('/analytics/stats'),
                api.get('/documents/all'),
            ]);

            if (userRes.status === 'fulfilled' && userRes.value.data?.success) {
                setUsers(userRes.value.data.data || []);
            } else {
                try {
                    const fallbackStudents = await api.get('/admin/students');
                    if (fallbackStudents.data?.success) {
                        setUsers(fallbackStudents.data.data || []);
                    }
                } catch (e) {
                    console.error('Fallback students fetch error:', e);
                }
            }

            if (attRes.status === 'fulfilled' && attRes.value.data?.success) {
                setLogs(attRes.value.data.data || []);
            }
            if (taskRes.status === 'fulfilled' && taskRes.value.data?.success) {
                setTasks(taskRes.value.data.data || []);
            }
            if (analyticsRes.status === 'fulfilled' && analyticsRes.value.data?.success) {
                setAnalyticsStats(analyticsRes.value.data.data);
            }
            if (docsRes.status === 'fulfilled') {
                const rawDocs = docsRes.value.data;
                setDocuments(Array.isArray(rawDocs) ? rawDocs : rawDocs?.data || []);
            }
        } catch (err) {
            console.error('Fetch Error:', err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAllData();
    }, [fetchAllData]);

    // Stats Calculations
    const totalPresentAndLate = logs.filter((l) => l.status === 'Present' || l.status === 'Late').length;
    const attendanceRate = logs.length > 0 ? ((totalPresentAndLate / logs.length) * 100).toFixed(0) : '0';
    const studentUsers = users.filter((u) => !u.role || u.role.toLowerCase() === 'student');
    const totalRenderedHours = logs.reduce((sum, l) => sum + (Number(l.total_hours) || 0), 0);
    const avgWorkingHours = logs.length > 0 ? (totalRenderedHours / logs.length).toFixed(1) : '0.0';
    const completedTasksCount = analyticsStats?.taskDetails?.completed ?? tasks.filter((t) => t.status === 'Completed').length;

    // Helper to calculate total hours rendered by an intern
    const getStudentRenderedHours = (userId: number, studentName: string) => {
        return logs
            .filter((l) => l.user_id === userId || l.student_name === studentName)
            .reduce((sum, l) => sum + (Number(l.total_hours) || 0), 0);
    };

    // Attendance Trend Line Graph Data (filtered by chartRange, grouped chronologically by date)
    const rangeScopedLogs = useMemo(() => {
        if (chartRange === 'ALL') return logs;
        const days = chartRange === '7D' ? 7 : 30;
        const cutoff = new Date();
        cutoff.setHours(0, 0, 0, 0);
        cutoff.setDate(cutoff.getDate() - days);
        return logs.filter((log) => {
            const rawDate = log.date || (log.clock_in && log.clock_in.includes('T') ? log.clock_in : '');
            if (!rawDate) return false;
            const d = new Date(String(rawDate).split('T')[0] + 'T00:00:00');
            return !isNaN(d.getTime()) && d >= cutoff;
        });
    }, [logs, chartRange]);

    const attendanceTrendData = useMemo(() => {
        const grouped: Record<string, { sortKey: string; label: string; Present: number; Late: number; Absent: number }> = {};
        rangeScopedLogs.forEach((log) => {
            const rawDate = log.date || (log.clock_in && log.clock_in.includes('T') ? log.clock_in : '');
            if (!rawDate) return;
            const ymd = String(rawDate).split('T')[0];
            if (!grouped[ymd]) {
                const d = new Date(ymd + 'T00:00:00');
                const label = isNaN(d.getTime())
                    ? ymd
                    : d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
                grouped[ymd] = { sortKey: ymd, label, Present: 0, Late: 0, Absent: 0 };
            }
            if (log.status === 'Present') grouped[ymd].Present += 1;
            else if (log.status === 'Late') grouped[ymd].Late += 1;
            else if (log.status === 'Absent') grouped[ymd].Absent += 1;
        });
        return Object.values(grouped)
            .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
            .slice(-30);
    }, [rangeScopedLogs]);

    // Chart Data
    const moduleMixData = [
        { name: 'Announcements', value: analyticsStats?.announcements || 0, color: PIE_COLORS[0] },
        { name: 'Attendance', value: analyticsStats?.attendance || logs.length, color: PIE_COLORS[1] },
        { name: 'Events', value: analyticsStats?.events || 0, color: PIE_COLORS[2] },
        { name: 'Feedbacks', value: analyticsStats?.feedbacks || 0, color: PIE_COLORS[3] },
        { name: 'Services', value: analyticsStats?.requests || 0, color: PIE_COLORS[4] },
        { name: 'Tasks', value: analyticsStats?.tasks || tasks.length, color: PIE_COLORS[5] },
        { name: 'Users', value: analyticsStats?.users || studentUsers.length, color: PIE_COLORS[6] },
    ].filter((d) => d.value > 0);

    const presentTotal = chartRange === 'ALL'
        ? (analyticsStats?.attendanceDetails?.present ?? logs.filter((l) => l.status === 'Present').length)
        : rangeScopedLogs.filter((l) => l.status === 'Present').length;
    const lateTotal = chartRange === 'ALL'
        ? (analyticsStats?.attendanceDetails?.late ?? logs.filter((l) => l.status === 'Late').length)
        : rangeScopedLogs.filter((l) => l.status === 'Late').length;
    const absentTotal = chartRange === 'ALL'
        ? (analyticsStats?.attendanceDetails?.absent ?? logs.filter((l) => l.status === 'Absent').length)
        : rangeScopedLogs.filter((l) => l.status === 'Absent').length;

    const attendanceBreakdownData = [
        { name: 'Present', value: presentTotal, color: '#2563EB' },
        { name: 'Late', value: lateTotal, color: '#38BDF8' },
        { name: 'Absent', value: absentTotal, color: '#F59E0B' },
    ];

    const taskProgressData = [
        { status: 'Pending', count: analyticsStats?.taskDetails?.pending ?? tasks.filter((t) => t.status === 'Pending').length },
        { status: 'In-Progress', count: analyticsStats?.taskDetails?.inProcess ?? tasks.filter((t) => t.status === 'In-Progress').length },
        { status: 'Completed', count: analyticsStats?.taskDetails?.completed ?? tasks.filter((t) => t.status === 'Completed').length },
    ];

    const requestStatusData = [
        { status: 'Pending', count: analyticsStats?.requestDetails?.pending || 0 },
        { status: 'Processing', count: analyticsStats?.requestDetails?.processing || 0 },
        { status: 'Accepted', count: analyticsStats?.requestDetails?.accepted || 0 },
        { status: 'Rejected', count: analyticsStats?.requestDetails?.rejected || 0 },
    ];

    const filteredStudents = studentUsers.filter(
        (u) =>
            u.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (u.student_id && u.student_id.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const tableCtrl = useTableControls<User>(filteredStudents, {
        initialPageSize: 10,
        initialSortKey: 'rendered',
        initialSortDir: 'desc',
        getSortValue: (u, key) => {
            if (key === 'full_name') return u.full_name;
            if (key === 'required') return Number(u.ojt_hours_required) || 600;
            if (key === 'rendered') return getStudentRenderedHours(u.id, u.full_name);
            if (key === 'remaining') {
                const req = Number(u.ojt_hours_required) || 600;
                return Math.max(0, req - getStudentRenderedHours(u.id, u.full_name));
            }
            return '';
        },
    });

    const moduleShortcuts = [
        { label: 'Interns', val: analyticsStats?.users ?? users.length, icon: Users, path: '/manage-students' },
        { label: 'Tasks', val: analyticsStats?.tasks ?? tasks.length, icon: CheckSquare, path: '/manage-tasks' },
        { label: 'Attendance', val: analyticsStats?.attendance ?? logs.length, icon: Clock, path: '/manage-attendance' },
        { label: 'Services', val: analyticsStats?.requests ?? 0, icon: Inbox, path: '/manage-requests' },
        { label: 'Bulletins', val: analyticsStats?.announcements ?? 0, icon: Megaphone, path: '/manage-announcements' },
        { label: 'Events', val: analyticsStats?.events ?? 0, icon: CalendarIcon, path: '/admin-calendar' },
        { label: 'Feedbacks', val: analyticsStats?.feedbacks ?? 0, icon: MessageSquare, path: '/manage-feedback' },
    ];

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Users className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Control Center Dashboard
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Live Telemetry
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Real-time telemetry, intern performance metrics, and activity summary
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center bg-[#F6F8FB] border border-slate-200/90 rounded-full p-0.5 text-[11px] font-semibold">
                        {(['7D', '30D', 'ALL'] as const).map((r) => (
                            <button
                                key={r}
                                type="button"
                                onClick={() => setChartRange(r)}
                                className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                                    chartRange === r
                                        ? 'bg-[#0F766E] text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {r === 'ALL' ? 'All Time' : r}
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={fetchAllData}
                        disabled={isLoading}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#0F766E]' : ''}`} />
                        <span>{isLoading ? 'Syncing...' : 'Refresh'}</span>
                    </button>

                    <button
                        onClick={() => navigate('/manage-tasks')}
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Assign Task</span>
                    </button>
                </div>
            </div>

            {/* 4 Primary DORA-Style KPI Cards */}
            <div className="ml-stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                    title="Avg. Attendance Rate"
                    value={`${attendanceRate}%`}
                    trendText={`${presentTotal} present`}
                    trendSubtext={`of ${logs.length} total logs`}
                    trendTone="positive"
                    onClick={() => navigate('/manage-attendance')}
                />
                <KpiCard
                    title="Avg. Working Hours"
                    value={avgWorkingHours}
                    unit="hrs"
                    trendText={`${totalRenderedHours.toFixed(1)} hrs`}
                    trendSubtext="total credited time"
                    trendTone="blue"
                    onClick={() => navigate('/weekly-reports')}
                />
                <KpiCard
                    title="Active Interns"
                    value={studentUsers.length}
                    trendText={`${analyticsStats?.atRiskStudents?.length || 0} at-risk`}
                    trendSubtext="monitored in system"
                    trendTone={(analyticsStats?.atRiskStudents?.length || 0) > 0 ? 'warning' : 'positive'}
                    onClick={() => navigate('/manage-students')}
                />
                <KpiCard
                    title="OJT Tasks Logged"
                    value={analyticsStats?.tasks ?? tasks.length}
                    trendText={`${completedTasksCount} completed`}
                    trendSubtext="across all interns"
                    trendTone="positive"
                    onClick={() => navigate('/manage-tasks')}
                />
            </div>

            {/* Compact 7-Module Quick Navigation Strip */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                    {moduleShortcuts.map((item) => {
                        const Icon = item.icon;
                        return (
                            <button
                                key={item.label}
                                onClick={() => navigate(item.path)}
                                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#F6F8FB] hover:bg-teal-50/80 border border-transparent hover:border-teal-200/80 transition-all text-left group cursor-pointer"
                            >
                                <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/70 group-hover:border-teal-200 flex items-center justify-center text-slate-500 group-hover:text-[#0F766E] shrink-0">
                                    <Icon className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] font-medium text-slate-400 group-hover:text-[#0F766E] truncate">
                                        {item.label}
                                    </p>
                                    <p className="text-sm font-bold text-slate-900 tabular-nums leading-tight">
                                        {item.val}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Clean Dashboard View Switcher Tabs (Reduces Scroll Fatigue) */}
            <div className="bg-white border border-slate-200/85 rounded-2xl p-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-wrap items-center gap-1.5">
                {[
                    { key: 'daily', label: 'Daily Operations' },
                    { key: 'analytics', label: 'Analytics & Charts' },
                    { key: 'roster', label: 'At-Risk & Intern Hours' },
                    { key: 'all', label: 'Show All' },
                ].map((tab) => {
                    const active = dashboardTab === tab.key;
                    return (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => setDashboardTab(tab.key as any)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                active
                                    ? 'bg-[#0F766E] text-white shadow-xs'
                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Live Daily Operations: Morning Roll-Call Board + 1-Click Nudge, Intern Standup Feed & Leave Approvals */}
            {(dashboardTab === 'daily' || dashboardTab === 'all') && (
                <AdminDailyOpsPanel onDataChanged={fetchAllData} />
            )}

            {/* Primary Analytics Row: Smooth Line Graph + Donut Breakdown (DORA Layout) */}
            {(dashboardTab === 'analytics' || dashboardTab === 'all') && (
                <>
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <SmoothLineChartCard
                            className="lg:col-span-8"
                            title="Attendance Trend"
                            subtitle="Daily check-in distribution across interns"
                            data={attendanceTrendData}
                            xKey="label"
                            height={250}
                            series={[
                                { dataKey: 'Present', name: 'Present', color: '#2563EB' },
                                { dataKey: 'Late', name: 'Late', color: '#38BDF8' },
                                { dataKey: 'Absent', name: 'Absent', color: '#F59E0B' },
                            ]}
                            emptyText="Attendance trend line will populate as interns log shifts."
                        />

                        <DonutBreakdownCard
                            className="lg:col-span-4"
                            title="Attendance Breakdown"
                            subtitle="Overall shift status ratio"
                            data={attendanceBreakdownData}
                            centerLabel={presentTotal + lateTotal + absentTotal}
                            centerCaption="Logs"
                            height={210}
                        />
                    </div>

                    {/* Secondary Analytics Row: Bar Graphs & Module Mix */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <ModernBarChartCard
                            title="Task Progress Status"
                            subtitle="Pending, In-Progress, Completed"
                            data={taskProgressData}
                            xKey="status"
                            series={[{ dataKey: 'count', name: 'Tasks', color: '#2563EB' }]}
                            barColors={['#F59E0B', '#38BDF8', '#10B981']}
                            height={210}
                        />

                        <ModernBarChartCard
                            title="Service Request Status"
                            subtitle="Pending, Processing, Accepted, Rejected"
                            data={requestStatusData}
                            xKey="status"
                            series={[{ dataKey: 'count', name: 'Requests', color: '#2563EB' }]}
                            barColors={['#F59E0B', '#38BDF8', '#10B981', '#F43F5E']}
                            height={210}
                        />

                        <DonutBreakdownCard
                            title="System Modules Mix"
                            subtitle="Records across all modules"
                            data={moduleMixData}
                            centerCaption="Records"
                            height={175}
                        />
                    </div>

                    {/* Actionable MentorLog Report Suite */}
                    <DashboardActionableSuite
                        students={studentUsers}
                        logs={logs}
                        documents={documents}
                        pendingTasksCount={
                            (analyticsStats?.taskDetails?.pending ?? tasks.filter((t) => t.status === 'Pending').length) +
                            (analyticsStats?.taskDetails?.inProcess ?? tasks.filter((t) => t.status === 'In-Progress').length)
                        }
                        pendingRequestsCount={analyticsStats?.requestDetails?.pending || 0}
                        atRiskCount={analyticsStats?.atRiskStudents?.length || 0}
                        lateCount={lateTotal}
                        absentCount={absentTotal}
                    />
                </>
            )}

            {/* Early Warning System & Intern Hours Roster */}
            {(dashboardTab === 'roster' || dashboardTab === 'all') && (
                <>
            {analyticsStats?.atRiskStudents && analyticsStats.atRiskStudents.length > 0 && (
                <div className="bg-white border border-rose-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                                <AlertTriangle className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <span>OJT Early Warning Monitor</span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                        {analyticsStats.atRiskStudents.length} Needs Attention
                                    </span>
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Interns flagged with low weekly velocity (&lt;25 hrs/wk), high absenteeism, or prolonged inactivity
                                </p>
                            </div>
                        </div>

                        <button
                            onClick={() => navigate('/manage-attendance')}
                            className="text-xs font-semibold text-slate-700 hover:text-[#2563EB] flex items-center gap-1.5 bg-[#F6F8FB] hover:bg-[#EBF3FF] px-3.5 py-2 rounded-xl border border-slate-200/80 transition-all cursor-pointer"
                        >
                            <span>Inspect Attendance</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {analyticsStats.atRiskStudents.slice(0, 6).map((student) => (
                            <div
                                key={student.id}
                                onClick={() => navigate('/manage-students')}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => e.key === 'Enter' && navigate('/manage-students')}
                                className="bg-[#F6F8FB] p-3.5 rounded-xl border border-slate-200/70 flex flex-col justify-between space-y-2 hover:border-rose-300 hover:shadow-xs transition-all cursor-pointer"
                            >
                                <div className="space-y-1">
                                    <div className="flex justify-between items-start">
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                student.pace_status === 'At-Risk'
                                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                            }`}
                                        >
                                            {student.pace_status}
                                        </span>
                                        <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                                            {student.total_hours.toFixed(1)} / {student.required_hours} hrs
                                        </span>
                                    </div>
                                    <h4 className="text-xs font-bold text-slate-900 truncate">{student.student_name}</h4>
                                    <p className="text-[11px] text-slate-500 truncate">
                                        {student.course || 'BSIT'} • {student.company_name || 'Host Company'}
                                    </p>
                                </div>

                                <div className="bg-white p-2.5 rounded-lg border border-rose-100 text-[11px] space-y-0.5">
                                    <p className="font-semibold text-rose-700 leading-tight">{student.risk_reason}</p>
                                    <p className="text-slate-500 text-[10px] tabular-nums">
                                        Pace: <strong className="text-slate-700">{student.weekly_velocity} hrs/wk</strong> • Absences:{' '}
                                        <strong className="text-slate-700">{student.absent_count}</strong> • Last: {student.days_since_last_log}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* OJT Intern Required Hours & Remaining Balance Table */}
            <div className="exec-table-card ml-page-enter">
                <ZoomableTable
                    toolbarLeft={
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="exec-filter-pill exec-filter-pill-active cursor-default">
                                <span>Intern OJT Hours &amp; Balance</span>
                                <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold tabular-nums">
                                    {filteredStudents.length}
                                </span>
                            </span>
                            <span className="text-xs text-slate-400 hidden md:inline">
                                Live tracking of required, rendered, and remaining OJT hours
                            </span>
                        </div>
                    }
                    searchValue={searchTerm}
                    onSearchChange={setSearchTerm}
                    searchPlaceholder="Search student name or ID..."
                >
                    <table className="exec-table text-left text-xs">
                        <thead>
                            <tr>
                                <th onClick={() => tableCtrl.toggleSort('full_name')} className="cursor-pointer select-none hover:text-teal-200">
                                    Intern List <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('full_name')}</span>
                                </th>
                                <th onClick={() => tableCtrl.toggleSort('required')} className="cursor-pointer select-none hover:text-teal-200">
                                    Required Hours <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('required')}</span>
                                </th>
                                <th onClick={() => tableCtrl.toggleSort('rendered')} className="cursor-pointer select-none hover:text-teal-200">
                                    Rendered Hours <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('rendered')}</span>
                                </th>
                                <th onClick={() => tableCtrl.toggleSort('remaining')} className="cursor-pointer select-none hover:text-teal-200">
                                    Remaining <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('remaining')}</span>
                                </th>
                                <th>Completion Progress</th>
                                <th className="text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="text-slate-700">
                            {tableCtrl.paginatedItems.length > 0 ? (
                                tableCtrl.paginatedItems.map((user) => {
                                    const avatarStyle = getAvatarStyle(user.id);
                                    const initials = getInitials(user.full_name);

                                    const requiredHours = Number(user.ojt_hours_required) || 600;
                                    const renderedHours = getStudentRenderedHours(user.id, user.full_name);
                                    const remainingHours = Math.max(0, requiredHours - renderedHours);
                                    const progressPct = Math.min(100, (renderedHours / requiredHours) * 100);

                                    const isHistoryOpen = expandedHistoryId === user.id;

                                    return (
                                        <Fragment key={user.id}>
                                        <tr className="transition-colors">
                                            <td className="py-3.5 px-5">
                                                <div className="flex items-center gap-3">
                                                    {user.profile_pic ? (
                                                        <img
                                                            src={getFullPicUrl(user.profile_pic)}
                                                            alt={user.full_name}
                                                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                                                        />
                                                    ) : (
                                                        <div
                                                            className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-[11px] shrink-0 ${avatarStyle}`}
                                                        >
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-semibold text-slate-900 leading-tight">
                                                            {user.full_name}
                                                        </p>
                                                        <p className="text-[11px] text-slate-400">
                                                            {user.course || 'OJT Intern'} • {user.student_id || `#${user.id}`}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-5 font-semibold text-slate-800 tabular-nums">
                                                {requiredHours} hrs
                                            </td>

                                            <td className="py-3.5 px-5 font-semibold text-emerald-600 tabular-nums">
                                                {renderedHours.toFixed(1)} hrs
                                            </td>

                                            <td className="py-3.5 px-5">
                                                <span
                                                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-full tabular-nums ${
                                                        remainingHours === 0
                                                            ? 'text-emerald-700 bg-emerald-50'
                                                            : 'text-amber-700 bg-amber-50'
                                                    }`}
                                                >
                                                    <Hourglass className="w-3 h-3" />
                                                    -{remainingHours.toFixed(1)} hrs
                                                </span>
                                            </td>

                                            <td className="py-3.5 px-5 min-w-[190px]">
                                                <div className="space-y-1.5">
                                                    <div className="flex justify-between items-center text-[11px]">
                                                        <span
                                                            className={`font-semibold ${
                                                                progressPct >= 90
                                                                    ? 'text-emerald-600'
                                                                    : progressPct >= 50
                                                                    ? 'text-[#0F766E]'
                                                                    : 'text-slate-500'
                                                            }`}
                                                        >
                                                            {progressPct >= 90
                                                                ? 'Near Completion'
                                                                : progressPct >= 50
                                                                ? 'On Track'
                                                                : 'In Progress'}{' '}
                                                            ({progressPct.toFixed(0)}%)
                                                        </span>
                                                        <span className="text-slate-500 font-medium tabular-nums">
                                                            {renderedHours.toFixed(0)}/{requiredHours}h
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full transition-all duration-500 ${
                                                                progressPct >= 90
                                                                    ? 'bg-emerald-500'
                                                                    : progressPct >= 50
                                                                    ? 'bg-[#0F766E]'
                                                                    : 'bg-sky-400'
                                                            }`}
                                                            style={{ width: `${progressPct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-5 text-right">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <HistoryToggleButton
                                                        isOpen={isHistoryOpen}
                                                        onClick={() =>
                                                            setExpandedHistoryId(isHistoryOpen ? null : user.id)
                                                        }
                                                    />
                                                    <button
                                                        onClick={() =>
                                                            navigate('/manage-tasks', {
                                                                state: {
                                                                    studentId: user.id,
                                                                    studentName: user.full_name,
                                                                    openModal: true,
                                                                },
                                                            })
                                                        }
                                                        className="inline-flex items-center gap-1 px-3 py-1 bg-teal-50 hover:bg-[#0F766E] text-[#0F766E] hover:text-white border border-teal-200/80 hover:border-[#0F766E] rounded-full font-semibold text-[11px] transition-all cursor-pointer"
                                                    >
                                                        <Plus className="w-3 h-3" /> Assign Task
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        {isHistoryOpen && (
                                            <StudentHistoryExpandableRow
                                                colSpan={6}
                                                userId={user.id}
                                                studentName={user.full_name}
                                                studentRef={user.student_id || `#${user.id}`}
                                                externalLogs={logs}
                                            />
                                        )}
                                        </Fragment>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400 text-xs italic">
                                        No matching OJT intern accounts found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </ZoomableTable>

                {/* Executive Table Footer */}
                <TablePaginationFooter
                    page={tableCtrl.page}
                    totalPages={tableCtrl.totalPages}
                    pageSize={tableCtrl.pageSize}
                    totalItems={tableCtrl.totalItems}
                    startIndex={tableCtrl.startIndex}
                    endIndex={tableCtrl.endIndex}
                    itemLabel="interns"
                    onPageChange={tableCtrl.setPage}
                    onPageSizeChange={tableCtrl.setPageSize}
                />
            </div>

            {/* Task Activity Feed */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
                <div className="border-b border-slate-100 pb-3">
                    <h3 className="text-[15px] font-bold text-slate-900">Task Activity Feed</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Live task status updates across all OJT interns</p>
                </div>
                <TaskFeed tasks={tasks} attendanceLogs={logs} />
            </div>
                </>
            )}
        </div>
    );
};

export default AdminDashboard;
