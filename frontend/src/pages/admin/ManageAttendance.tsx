import { Fragment, useEffect, useState, useMemo } from 'react';
import api from '../../services/api';
import { PrintableDTRModal } from '../../components/PrintableDTRModal';
import { exportToCSV } from '../../utils/exportCsv';
import {
    Clock, CheckCircle2, AlertCircle, XCircle,
    Download, RefreshCw, Printer, Calendar, Plus, X
} from 'lucide-react';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter, BulkActionBar } from '../../components/admin/TablePaginationFooter';
import {
    KpiCard,
    SmoothLineChartCard,
    DonutBreakdownCard,
    ModernBarChartCard,
} from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { TableSkeleton, EmptyState } from '../../components/ui/UiFeedback';

interface AttendanceRecord {
    id: number;
    user_id?: number;
    student_name: string;
    date: string;
    clock_in: string;
    clock_out: string | null;
    total_hours: number;
    status: 'Present' | 'Late' | 'Absent';
    profile_pic?: string;
    approval_status?: 'Approved' | 'Pending' | 'Rejected';
    admin_remarks?: string;
}

const getFullPicUrl = (path?: string) => getAssetUrl(path);

const pastelAvatarStyles = [
    'bg-blue-100 text-blue-700 border-blue-200',
    'bg-purple-100 text-purple-700 border-purple-200',
    'bg-emerald-100 text-emerald-700 border-emerald-200',
    'bg-amber-100 text-amber-700 border-amber-200',
    'bg-rose-100 text-rose-700 border-rose-200',
    'bg-indigo-100 text-indigo-700 border-indigo-200',
];
const getAvatarStyle = (id: number) => pastelAvatarStyles[Math.abs(id) % pastelAvatarStyles.length];

const getInitials = (name?: string) => {
    if (!name) return 'UN';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
};

const formatTimeString = (timeStr: string | null | undefined): string => {
    if (!timeStr) return '--';
    if (timeStr.includes('T')) {
        const d = new Date(timeStr);
        if (!isNaN(d.getTime())) {
            return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
        }
    }
    const parts = timeStr.trim().split(':');
    if (parts.length >= 2) {
        let hours = parseInt(parts[0], 10);
        const minutes = parts[1];
        const seconds = parts[2] ? parts[2].split(' ')[0] : undefined;
        if (timeStr.toUpperCase().includes('AM') || timeStr.toUpperCase().includes('PM')) {
            return timeStr;
        }
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        const pad = (n: number) => n.toString().padStart(2, '0');
        return seconds ? `${pad(hours)}:${minutes}:${seconds} ${ampm}` : `${pad(hours)}:${minutes} ${ampm}`;
    }
    return timeStr;
};

const ManageAttendance = () => {
    const [records, setRecords] = useState<AttendanceRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState<string>('All');
    const [selectedRecords, setSelectedRecords] = useState<number[]>([]);
    const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);

    const [dateRange, setDateRange] = useState<string>('All');
    const [isDTRModalOpen, setIsDTRModalOpen] = useState(false);

    // Reject Modal state
    const [rejectingId, setRejectingId] = useState<number | null>(null);
    const [rejectRemarks, setRejectRemarks] = useState('');
    const [isActionLoading, setIsActionLoading] = useState(false);

    // Add Manual Log Modal state
    const [isManualModalOpen, setIsManualModalOpen] = useState(false);
    const [studentOptions, setStudentOptions] = useState<{ id: number; full_name: string }[]>([]);
    const [manualForm, setManualForm] = useState({
        user_id: '',
        date: new Date().toISOString().split('T')[0],
        clock_in: '07:30',
        clock_out: '17:00',
        status: 'Present',
        admin_remarks: '',
    });
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    const fetchAllAttendance = async () => {
        setLoading(true);
        try {
            const [attRes, stuRes] = await Promise.allSettled([
                api.get('/attendance/all'),
                api.get('/admin/students'),
            ]);
            if (attRes.status === 'fulfilled' && attRes.value.data?.success) {
                setRecords(attRes.value.data.data);
            }
            if (stuRes.status === 'fulfilled' && stuRes.value.data?.success) {
                setStudentOptions(stuRes.value.data.data || []);
            }
        } catch (error) {
            console.error('Error fetching attendance:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddManualLog = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!manualForm.user_id) {
            showToast('Please select an OJT student.', 'error');
            return;
        }
        setIsActionLoading(true);
        try {
            const res = await api.post('/attendance/manual-log', {
                user_id: Number(manualForm.user_id),
                date: manualForm.date,
                clock_in: manualForm.clock_in,
                clock_out: manualForm.clock_out,
                status: manualForm.status,
                admin_remarks: manualForm.admin_remarks || 'Logged by Admin',
            });
            if (res.data?.success) {
                setIsManualModalOpen(false);
                setManualForm((prev) => ({ ...prev, admin_remarks: '' }));
                showToast('Manual attendance log recorded!');
                fetchAllAttendance();
            } else {
                showToast(res.data?.message || 'Failed to add manual log.', 'error');
            }
        } catch (err: any) {
            showToast(err?.response?.data?.message || 'Failed to record manual log.', 'error');
        } finally {
            setIsActionLoading(false);
        }
    };

    useEffect(() => {
        fetchAllAttendance();
    }, []);

    const handleSingleApprove = async (id: number) => {
        setIsActionLoading(true);
        try {
            const response = await api.put(`/attendance/${id}/approve`);
            if (response.data?.success) {
                fetchAllAttendance();
            }
        } catch (err) {
            console.error('Approve error:', err);
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleSingleReject = async () => {
        if (!rejectingId) return;
        setIsActionLoading(true);
        try {
            const response = await api.put(`/attendance/${rejectingId}/reject`, {
                admin_remarks: rejectRemarks || 'Not approved by supervisor',
            });
            if (response.data?.success) {
                setRejectingId(null);
                setRejectRemarks('');
                fetchAllAttendance();
            }
        } catch (err) {
            console.error('Reject error:', err);
        } finally {
            setIsActionLoading(false);
        }
    };

    const getStatusBadge = (status: string, approvalStatus?: string) => {
        if (approvalStatus === 'Pending') {
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 rounded-full">
                    <Clock className="w-3 h-3 text-amber-600" /> Pending
                </span>
            );
        }
        if (approvalStatus === 'Rejected') {
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 rounded-full">
                    <XCircle className="w-3 h-3 text-rose-600" /> Rejected
                </span>
            );
        }

        switch (status) {
            case 'Present':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> Present
                    </span>
                );
            case 'Late':
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 rounded-full">
                        <AlertCircle className="w-3 h-3" /> Late
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 rounded-full">
                        <XCircle className="w-3 h-3" /> Absent
                    </span>
                );
        }
    };

    const getTodayYMD = () => {
        const today = new Date();
        const y = today.getFullYear();
        const m = String(today.getMonth() + 1).padStart(2, '0');
        const d = String(today.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    };

    const parseYMD = (dateStr: string) => {
        const clean = dateStr.split('T')[0];
        const parts = clean.split('-');
        if (parts.length === 3) {
            return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        }
        return new Date(dateStr);
    };

    const checkMatchesDate = (rDate: string, range: string) => {
        if (!rDate || range === 'All') return true;
        const cleanDate = rDate.split('T')[0];
        const todayYMD = getTodayYMD();

        if (range === 'Today') {
            return cleanDate === todayYMD;
        }

        const recordDate = parseYMD(rDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (range === 'ThisWeek') {
            const sevenDaysAgo = new Date(today);
            sevenDaysAgo.setDate(today.getDate() - 7);
            return recordDate >= sevenDaysAgo;
        } else if (range === 'ThisMonth') {
            return recordDate.getMonth() === today.getMonth() && recordDate.getFullYear() === today.getFullYear();
        }

        return true;
    };

    const filteredRecords = records.filter((r) => {
        const matchesSearch =
            r.student_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (r.date && r.date.includes(searchTerm)) ||
            (r.admin_remarks && r.admin_remarks.toLowerCase().includes(searchTerm.toLowerCase()));

        let matchesStatus = true;
        if (filterStatus === 'Pending') {
            matchesStatus = r.approval_status === 'Pending';
        } else if (filterStatus !== 'All') {
            matchesStatus = r.status === filterStatus;
        }

        const matchesDate = checkMatchesDate(r.date, dateRange);
        return matchesSearch && matchesStatus && matchesDate;
    });

    const tableCtrl = useTableControls<AttendanceRecord>(filteredRecords, {
        initialPageSize: 10,
        initialSortKey: 'date',
        initialSortDir: 'desc',
        getSortValue: (rec, key) => {
            if (key === 'student_name') return rec.student_name;
            if (key === 'date') return rec.date ? new Date(rec.date).getTime() : 0;
            if (key === 'clock_in') return rec.clock_in || '';
            if (key === 'total_hours') return Number(rec.total_hours) || 0;
            if (key === 'status') return rec.approval_status === 'Pending' ? 'Pending' : rec.status;
            return '';
        },
    });

    const handleBulkApproveSelected = async () => {
        const pendingIds = selectedRecords.filter((id) => {
            const r = records.find((rec) => rec.id === id);
            return r && r.approval_status === 'Pending';
        });
        if (pendingIds.length === 0) {
            showToast('No pending logs in current selection.', 'error');
            return;
        }
        setIsActionLoading(true);
        try {
            await Promise.all(
                pendingIds.map((id) => api.put(`/attendance/${id}/approval`, { approval_status: 'Approved' }))
            );
            setSelectedRecords([]);
            showToast(`Approved ${pendingIds.length} attendance log(s).`);
            fetchAllAttendance();
        } catch (err) {
            showToast('Some logs failed to approve.', 'error');
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleExportSelectedCSV = () => {
        const chosen = filteredRecords.filter((r) => selectedRecords.includes(r.id));
        if (!chosen.length) return;
        const data = chosen.map((r) => ({
            Student: r.student_name,
            Date: r.date ? new Date(r.date).toLocaleDateString() : '',
            'Clock In': formatTimeString(r.clock_in),
            'Clock Out': r.clock_out ? formatTimeString(r.clock_out) : 'Active',
            'Total Hours': r.total_hours ? Number(r.total_hours).toFixed(2) : '0.00',
            Status: r.status,
            Approval: r.approval_status || 'Approved',
            Remarks: r.admin_remarks || '',
        }));
        exportToCSV(`attendance_selected_${new Date().toISOString().split('T')[0]}`, data);
        showToast(`Exported ${chosen.length} selected log(s) to CSV.`);
    };

    const toggleSelectAll = () => {
        if (selectedRecords.length === filteredRecords.length) {
            setSelectedRecords([]);
        } else {
            setSelectedRecords(filteredRecords.map((r) => r.id));
        }
    };

    const toggleSelectRecord = (id: number) => {
        if (selectedRecords.includes(id)) {
            setSelectedRecords((prev) => prev.filter((item) => item !== id));
        } else {
            setSelectedRecords((prev) => [...prev, id]);
        }
    };

    const dateScopedRecords = records.filter((r) => checkMatchesDate(r.date, dateRange));
    const presentCount = dateScopedRecords.filter((r) => r.status === 'Present').length;
    const lateCount = dateScopedRecords.filter((r) => r.status === 'Late').length;
    const absentCount = dateScopedRecords.filter((r) => r.status === 'Absent').length;
    const pendingCount = records.filter((r) => r.approval_status === 'Pending').length;
    const totalCount = dateScopedRecords.length;

    const attendanceRate = totalCount > 0 ? Math.round(((presentCount + lateCount) / totalCount) * 100) : 0;
    const totalHours = dateScopedRecords.reduce((sum, r) => sum + (Number(r.total_hours) || 0), 0);
    const avgHours = totalCount > 0 ? (totalHours / totalCount).toFixed(1) : '0.0';

    // Line & Bar chart series computed from date-scoped records
    const { trendData, dailyHoursData } = useMemo(() => {
        const map: Record<string, { sortKey: string; label: string; Present: number; Late: number; Absent: number; Hours: number }> = {};
        dateScopedRecords.forEach((r) => {
            if (!r.date) return;
            const ymd = String(r.date).split('T')[0];
            if (!map[ymd]) {
                const d = parseYMD(ymd);
                const label = isNaN(d.getTime())
                    ? ymd
                    : d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
                map[ymd] = { sortKey: ymd, label, Present: 0, Late: 0, Absent: 0, Hours: 0 };
            }
            if (r.status === 'Present') map[ymd].Present += 1;
            else if (r.status === 'Late') map[ymd].Late += 1;
            else if (r.status === 'Absent') map[ymd].Absent += 1;
            map[ymd].Hours = Number((map[ymd].Hours + (Number(r.total_hours) || 0)).toFixed(1));
        });
        const sorted = Object.values(map)
            .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
            .slice(-14);
        return { trendData: sorted, dailyHoursData: sorted.slice(-10) };
    }, [dateScopedRecords]);

    const donutData = [
        { name: 'Present', value: presentCount, color: '#2563EB' },
        { name: 'Late', value: lateCount, color: '#38BDF8' },
        { name: 'Absent', value: absentCount, color: '#F59E0B' },
    ];

    const handleBulkApprove = async () => {
        if (!selectedRecords.length) return;
        try {
            const response = await api.post('/attendance/bulk-approve', {
                ids: selectedRecords,
                status: 'Present',
            });
            if (response.data?.success) {
                setSelectedRecords([]);
                fetchAllAttendance();
            }
        } catch (err) {
            console.error('Bulk approve error:', err);
        }
    };

    const handleExportCSV = () => {
        exportToCSV('mentorlog_attendance_logs.csv', filteredRecords, [
            { header: 'ID', key: 'id' },
            { header: 'Student Name', key: 'student_name' },
            { header: 'Date', key: 'date', formatter: (val: any) => (val ? String(val).split('T')[0] : '') },
            { header: 'Clock In', key: 'clock_in', formatter: (val: any) => formatTimeString(val) },
            { header: 'Clock Out', key: 'clock_out', formatter: (val: any) => formatTimeString(val) },
            { header: 'Total Hours', key: 'total_hours', formatter: (val: any) => (val ? Number(val).toFixed(2) : '0.00') },
            { header: 'Status', key: 'status' },
            { header: 'Approval Status', key: 'approval_status' },
            { header: 'Remarks', key: 'admin_remarks' },
        ]);
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {toast && (
                <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
                    toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                    {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                    <span>{toast.message}</span>
                </div>
            )}
            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Clock className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Attendance &amp; Time Logs
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Live Logs
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Track intern attendance, clock-in/out logs, work hours, and manual approvals
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {selectedRecords.length > 0 && (
                        <button
                            onClick={handleBulkApprove}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 rounded-full shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve ({selectedRecords.length})</span>
                        </button>
                    )}

                    <div className="relative">
                        <select
                            value={dateRange}
                            onChange={(e) => setDateRange(e.target.value)}
                            className="appearance-none bg-slate-50 border border-slate-200/90 rounded-full pl-8 pr-7 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#0F766E] cursor-pointer"
                        >
                            <option value="All">All Time</option>
                            <option value="Today">Today</option>
                            <option value="ThisWeek">Past 7 Days</option>
                            <option value="ThisMonth">This Month</option>
                        </select>
                        <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <button
                        onClick={fetchAllAttendance}
                        disabled={loading}
                        title="Refresh Logs"
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-600 p-2 rounded-full shadow-2xs transition-all cursor-pointer"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0F766E]' : ''}`} />
                    </button>

                    <button
                        onClick={() => setIsManualModalOpen(true)}
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-3.5 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Manual Log</span>
                    </button>

                    <button
                        onClick={handleExportCSV}
                        disabled={filteredRecords.length === 0}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Export CSV</span>
                    </button>

                    <button
                        onClick={() => setIsDTRModalOpen(true)}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Printer className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Print DTR</span>
                    </button>
                </div>
            </div>

            {/* 4 DORA-Style Top KPI Cards */}
            <div className="ml-stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                    title="Avg. Attendance Rate"
                    value={`${attendanceRate}%`}
                    trendText={`${presentCount} present`}
                    trendSubtext={`out of ${totalCount} logs`}
                    trendTone="positive"
                    active={filterStatus === 'Present'}
                    onClick={() => setFilterStatus(filterStatus === 'Present' ? 'All' : 'Present')}
                />
                <KpiCard
                    title="Avg. Working Hours"
                    value={avgHours}
                    unit="hrs"
                    trendText="Per shift"
                    trendSubtext="after lunch deduction"
                    trendTone="blue"
                    active={filterStatus === 'All'}
                    onClick={() => setFilterStatus('All')}
                />
                <KpiCard
                    title="Total Credited Hours"
                    value={totalHours.toFixed(1)}
                    unit="hrs"
                    trendText={`${lateCount} late`}
                    trendSubtext="clock-ins recorded"
                    trendTone={lateCount > 0 ? 'warning' : 'positive'}
                    active={filterStatus === 'Late'}
                    onClick={() => setFilterStatus(filterStatus === 'Late' ? 'All' : 'Late')}
                />
                <KpiCard
                    title="Absences & Pending"
                    value={absentCount + pendingCount}
                    trendText={`${pendingCount} pending`}
                    trendSubtext={`• ${absentCount} absent logs`}
                    trendTone={absentCount + pendingCount > 0 ? 'negative' : 'positive'}
                    active={filterStatus === 'Pending' || filterStatus === 'Absent'}
                    onClick={() => setFilterStatus(filterStatus === 'Pending' ? 'All' : 'Pending')}
                />
            </div>

            {/* DORA Graphs Row: Attendance Trend Line Graph + Status Breakdown Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <SmoothLineChartCard
                    className="lg:col-span-8"
                    title="Attendance Trend"
                    subtitle="Present, Late, and Absent counts over time"
                    data={trendData}
                    xKey="label"
                    height={240}
                    series={[
                        { dataKey: 'Present', name: 'Present', color: '#2563EB' },
                        { dataKey: 'Late', name: 'Late', color: '#38BDF8' },
                        { dataKey: 'Absent', name: 'Absent', color: '#F59E0B' },
                    ]}
                    emptyText="No attendance trend data in this date range."
                />

                <DonutBreakdownCard
                    className="lg:col-span-4"
                    title="Status Breakdown"
                    subtitle={dateRange === 'All' ? 'All Recorded Logs' : dateRange}
                    data={donutData}
                    centerLabel={totalCount}
                    centerCaption="Total"
                    height={200}
                />
            </div>

            {/* Daily Rendered Hours Bar Graph */}
            <ModernBarChartCard
                title="Daily Credited OJT Hours"
                subtitle="Total intern hours logged per shift day"
                data={dailyHoursData}
                xKey="label"
                series={[{ dataKey: 'Hours', name: 'Hours Rendered', color: '#2563EB' }]}
                yAxisSuffix="h"
                height={200}
                emptyText="No daily hours recorded yet."
            />

            {/* Executive Attendance Table Container */}
            <div className="exec-table-card ml-page-enter">
                <BulkActionBar
                    selectedCount={selectedRecords.length}
                    itemLabel="attendance log(s)"
                    onClear={() => setSelectedRecords([])}
                    actions={[
                        { label: 'Approve Pending', onClick: handleBulkApproveSelected, tone: 'teal' },
                        { label: 'Export Selected CSV', onClick: handleExportSelectedCSV, tone: 'neutral' },
                    ]}
                />
                {loading ? (
                    <TableSkeleton rows={6} cols={6} />
                ) : filteredRecords.length === 0 ? (
                    <EmptyState
                        title="No attendance records found"
                        description="No shift logs match your active date or status filters. Try clearing filters or log a manual entry."
                    />
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                    { key: 'All', label: 'All Logs', count: totalCount },
                                    { key: 'Present', label: 'Present', count: presentCount },
                                    { key: 'Late', label: 'Late', count: lateCount },
                                    { key: 'Absent', label: 'Absent', count: absentCount },
                                    { key: 'Pending', label: 'Pending', count: pendingCount },
                                ].map((tab) => {
                                    const activeTab = filterStatus === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setFilterStatus(tab.key)}
                                            className={`exec-filter-pill ${activeTab ? 'exec-filter-pill-active' : ''}`}
                                        >
                                            <span>{tab.label}</span>
                                            <span
                                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                                                    activeTab
                                                        ? 'bg-white/15 text-teal-50'
                                                        : 'bg-teal-50 text-[#0F766E]'
                                                }`}
                                            >
                                                {tab.count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        }
                        searchValue={searchTerm}
                        onSearchChange={setSearchTerm}
                        searchPlaceholder="Search intern name or date..."
                    >
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th className="w-10 text-center">
                                        <input
                                            type="checkbox"
                                            checked={
                                                selectedRecords.length === filteredRecords.length &&
                                                filteredRecords.length > 0
                                            }
                                            onChange={toggleSelectAll}
                                            className="rounded border-teal-400/50 accent-teal-400 cursor-pointer"
                                        />
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('student_name')} className="cursor-pointer select-none hover:text-teal-200">
                                        Intern List <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('student_name')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('date')} className="cursor-pointer select-none hover:text-teal-200">
                                        Date <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('date')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('clock_in')} className="cursor-pointer select-none hover:text-teal-200">
                                        Check In <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('clock_in')}</span>
                                    </th>
                                    <th>Check Out</th>
                                    <th onClick={() => tableCtrl.toggleSort('total_hours')} className="cursor-pointer select-none hover:text-teal-200">
                                        Work Hours <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('total_hours')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('status')} className="cursor-pointer select-none hover:text-teal-200">
                                        Status <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('status')}</span>
                                    </th>
                                    <th className="text-center">Approval</th>
                                </tr>
                            </thead>
                            <tbody className="text-[13px] text-slate-700">
                                {tableCtrl.paginatedItems.map((record) => {
                                    const avatarStyle = getAvatarStyle(record.id);
                                    const initials = getInitials(record.student_name);
                                    const isChecked = selectedRecords.includes(record.id);
                                    const isPending = record.approval_status === 'Pending';
                                    const isHistoryOpen = expandedHistoryId === record.id;

                                    return (
                                        <Fragment key={record.id}>
                                        <tr
                                            className={`transition-colors ${
                                                isChecked
                                                    ? 'bg-teal-50/50'
                                                    : isPending
                                                    ? 'bg-amber-50/35 border-l-4 border-l-amber-400'
                                                    : ''
                                            }`}
                                        >
                                            <td className="py-3.5 px-4 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelectRecord(record.id)}
                                                    className="rounded border-slate-300 accent-teal-700 cursor-pointer"
                                                />
                                            </td>

                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3">
                                                    {record.profile_pic ? (
                                                        <img
                                                            src={getFullPicUrl(record.profile_pic)}
                                                            alt={record.student_name}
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
                                                        <p className="font-semibold text-slate-900 leading-tight text-xs">
                                                            {record.student_name || 'System Student'}
                                                        </p>
                                                        <p className="text-[11px] text-slate-400">#{record.id}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums">
                                                {new Date(record.date).toLocaleDateString('en-US', {
                                                    month: 'short',
                                                    day: 'numeric',
                                                    year: 'numeric',
                                                })}
                                            </td>

                                            <td className="py-3.5 px-4 text-xs font-medium text-slate-800 tabular-nums">
                                                {formatTimeString(record.clock_in)}
                                            </td>

                                            <td className="py-3.5 px-4 text-xs tabular-nums">
                                                {record.clock_out ? (
                                                    <span className="text-slate-700 font-medium">
                                                        {formatTimeString(record.clock_out)}
                                                    </span>
                                                ) : (
                                                    <span className="text-[#2563EB] font-semibold">Active</span>
                                                )}
                                            </td>

                                            <td className="py-3.5 px-4 text-xs tabular-nums">
                                                <span className="font-semibold text-slate-800 block">
                                                    {record.total_hours
                                                        ? `${Number(record.total_hours).toFixed(2)} hrs`
                                                        : '--'}
                                                </span>
                                                {Number(record.total_hours) >= 8 && (
                                                    <span className="text-[10px] text-slate-400 block">
                                                        -1h lunch deducted
                                                    </span>
                                                )}
                                            </td>

                                            <td className="py-3.5 px-4">
                                                <div className="space-y-1">
                                                    {getStatusBadge(record.status, record.approval_status)}
                                                    {record.admin_remarks && (
                                                        <p
                                                            className="text-[10px] text-slate-400 italic max-w-[160px] truncate"
                                                            title={record.admin_remarks}
                                                        >
                                                            {record.admin_remarks}
                                                        </p>
                                                    )}
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-4 text-center">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <HistoryToggleButton
                                                        isOpen={isHistoryOpen}
                                                        onClick={() =>
                                                            setExpandedHistoryId(isHistoryOpen ? null : record.id)
                                                        }
                                                    />
                                                    {isPending ? (
                                                        <>
                                                            <button
                                                                onClick={() => handleSingleApprove(record.id)}
                                                                disabled={isActionLoading}
                                                                title="Approve"
                                                                className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg transition-colors cursor-pointer"
                                                            >
                                                                <CheckCircle2 className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setRejectingId(record.id);
                                                                    setRejectRemarks('');
                                                                }}
                                                                disabled={isActionLoading}
                                                                title="Reject"
                                                                className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg transition-colors cursor-pointer"
                                                            >
                                                                <XCircle className="w-4 h-4" />
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <span className="text-[11px] font-medium text-slate-400">
                                                            {record.approval_status || 'Approved'}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                        {isHistoryOpen && (
                                            <StudentHistoryExpandableRow
                                                colSpan={8}
                                                userId={record.user_id}
                                                studentName={record.student_name || 'System Student'}
                                                studentRef={`#${record.user_id || record.id}`}
                                                externalLogs={records}
                                            />
                                        )}
                                        </Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </ZoomableTable>
                )}

                {/* Table Footer */}
                <TablePaginationFooter
                    page={tableCtrl.page}
                    totalPages={tableCtrl.totalPages}
                    pageSize={tableCtrl.pageSize}
                    totalItems={tableCtrl.totalItems}
                    startIndex={tableCtrl.startIndex}
                    endIndex={tableCtrl.endIndex}
                    itemLabel="attendance logs"
                    onPageChange={tableCtrl.setPage}
                    onPageSizeChange={tableCtrl.setPageSize}
                />
            </div>

            {/* Toast Notification */}
            {toast && (
                <div
                    className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
                        toast.type === 'error'
                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                            : 'bg-[#134E4A] border-teal-700 text-white'
                    }`}
                >
                    {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-teal-300" />}
                    <span>{toast.message}</span>
                </div>
            )}

            {/* Add Manual Attendance Log Modal */}
            {isManualModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
                                    <Plus className="w-4.5 h-4.5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Add Manual Attendance Log</h3>
                                    <p className="text-xs text-slate-500">Record a verified shift or fieldwork log</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsManualModalOpen(false)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleAddManualLog} className="space-y-3.5 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">OJT Intern *</label>
                                <select
                                    required
                                    value={manualForm.user_id}
                                    onChange={(e) => setManualForm({ ...manualForm, user_id: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] text-slate-800 outline-none focus:border-[#0F766E]"
                                >
                                    <option value="">Select student intern...</option>
                                    {studentOptions.map((s) => (
                                        <option key={s.id} value={s.id}>{s.full_name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Shift Date *</label>
                                    <input
                                        type="date"
                                        required
                                        value={manualForm.date}
                                        onChange={(e) => setManualForm({ ...manualForm, date: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] text-slate-800 outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Attendance Status</label>
                                    <select
                                        value={manualForm.status}
                                        onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] text-slate-800 outline-none focus:border-[#0F766E]"
                                    >
                                        <option value="Present">Present</option>
                                        <option value="Late">Late</option>
                                        <option value="Absent">Absent</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Check In *</label>
                                    <input
                                        type="time"
                                        required
                                        value={manualForm.clock_in}
                                        onChange={(e) => setManualForm({ ...manualForm, clock_in: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] text-slate-800 outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Check Out *</label>
                                    <input
                                        type="time"
                                        required
                                        value={manualForm.clock_out}
                                        onChange={(e) => setManualForm({ ...manualForm, clock_out: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] text-slate-800 outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Admin Remarks</label>
                                <textarea
                                    rows={2}
                                    value={manualForm.admin_remarks}
                                    onChange={(e) => setManualForm({ ...manualForm, admin_remarks: e.target.value })}
                                    placeholder="E.g., Fieldwork deployment or verified biometric fallback..."
                                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] text-slate-800 outline-none focus:border-[#0F766E] resize-none"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsManualModalOpen(false)}
                                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isActionLoading}
                                    className="px-4 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#134E4A] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                                >
                                    {isActionLoading ? 'Saving...' : 'Save Manual Log'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Reject Reason Modal */}
            {rejectingId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                        <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                                <XCircle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Reject Attendance Request</h3>
                                <p className="text-xs text-slate-500">Provide a reason for the intern</p>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-700">Reason / Remarks</label>
                            <textarea
                                value={rejectRemarks}
                                onChange={(e) => setRejectRemarks(e.target.value)}
                                placeholder="E.g., No proof of fieldwork attached, shift timing discrepancy..."
                                rows={3}
                                className="w-full text-xs p-3 border border-slate-200 rounded-xl outline-none focus:border-rose-500 resize-none bg-[#F6F8FB]"
                            />
                        </div>

                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                onClick={() => setRejectingId(null)}
                                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSingleReject}
                                disabled={isActionLoading}
                                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-xs cursor-pointer"
                            >
                                Confirm Rejection
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Printable DTR Modal */}
            <PrintableDTRModal
                isOpen={isDTRModalOpen}
                onClose={() => setIsDTRModalOpen(false)}
                studentName="OJT Master Attendance Ledger"
                records={filteredRecords}
            />
        </div>
    );
};

export default ManageAttendance;
