import { Fragment, useState, useEffect } from 'react';
import api from '../../services/api';
import { Activity, Download } from 'lucide-react';
import { exportToCSV } from '../../utils/exportCsv';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter } from '../../components/admin/TablePaginationFooter';
import { KpiCard, ModernBarChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';

interface InternProgress {
    student_id: string;
    full_name: string;
    total_hours_rendered: number;
    required_hours: number;
    latest_log_date: string;
    status: 'On Track' | 'At Risk' | 'Completed';
}

const AdminProgressTracker = () => {
    const [interns, setInterns] = useState<InternProgress[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'All' | 'On Track' | 'Completed' | 'At Risk'>('All');
    const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

    useEffect(() => {
        const fetchProgress = async () => {
            try {
                const response = await api.get('/admin/intern-progress');
                const data = Array.isArray(response.data) ? response.data : response.data?.data || [];
                setInterns(data);
            } catch (err) {
                console.error('Failed to load progress data', err);
            } finally {
                setLoading(false);
            }
        };
        fetchProgress();
    }, []);

    const filteredInterns = interns.filter((i) => {
        const matchesSearch =
            i.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            String(i.student_id).toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = statusFilter === 'All' || i.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const tableCtrl = useTableControls<InternProgress>(filteredInterns, {
        initialPageSize: 10,
        initialSortKey: 'percent',
        initialSortDir: 'desc',
        getSortValue: (i, key) => {
            if (key === 'full_name') return i.full_name;
            if (key === 'rendered') return Number(i.total_hours_rendered) || 0;
            if (key === 'percent') return (Number(i.total_hours_rendered) || 0) / (Number(i.required_hours) || 1);
            if (key === 'latest_log_date') return i.latest_log_date ? new Date(i.latest_log_date).getTime() : 0;
            if (key === 'status') return i.status;
            return '';
        },
    });

    const getInitials = (name: string) => {
        const parts = (name || 'UN').trim().split(' ');
        return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
    };

    const handleExportCSV = () => {
        if (!filteredInterns.length) return;
        const rows = filteredInterns.map((i) => {
            const rem = Math.max(0, Number(i.required_hours || 0) - Number(i.total_hours_rendered || 0));
            const pct = Math.min(Math.round((Number(i.total_hours_rendered || 0) / (Number(i.required_hours) || 1)) * 100), 100);
            return {
                'Student ID': i.student_id,
                'Full Name': i.full_name,
                'Rendered Hours': i.total_hours_rendered,
                'Required Hours': i.required_hours,
                'Remaining Hours': rem.toFixed(1),
                'Completion %': `${pct}%`,
                'Est. Work Days Left': rem > 0 ? Math.ceil(rem / 8) : 0,
                'Last Activity': i.latest_log_date ? new Date(i.latest_log_date).toLocaleDateString() : 'None',
                Status: i.status,
            };
        });
        exportToCSV(`intern_progress_tracker_${new Date().toISOString().split('T')[0]}`, rows);
    };

    const totalInterns = interns.length;
    const completedInterns = interns.filter((i) => i.status === 'Completed').length;
    const onTrackInterns = interns.filter((i) => i.status === 'On Track').length;
    const atRiskInterns = interns.filter((i) => i.status === 'At Risk').length;
    const completionRate = totalInterns > 0 ? Math.round((completedInterns / totalInterns) * 100) : 0;

    const hoursBarData = filteredInterns.slice(0, 10).map((i) => ({
        name: i.full_name.split(' ')[0],
        Rendered: Number(i.total_hours_rendered || 0),
        Required: Number(i.required_hours || 0),
    }));

    const statusDonutData = [
        { name: 'On Track', value: onTrackInterns, color: '#2563EB' },
        { name: 'Completed', value: completedInterns, color: '#10B981' },
        { name: 'At Risk', value: atRiskInterns, color: '#F59E0B' },
    ];

    return (
        <div className="max-w-7xl mx-auto space-y-6 text-slate-800">
            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Activity className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Student OJT Hours Tracker
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Live Progress
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Monitor hourly progress, completion benchmarks, and attendance alerts.
                        </p>
                    </div>
                </div>
                <button
                    onClick={handleExportCSV}
                    disabled={filteredInterns.length === 0}
                    className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 w-fit"
                >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Progress CSV</span>
                </button>
            </div>

            {/* 4 DORA-Style KPI Cards */}
            <div className="ml-stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard title="Active Interns" value={totalInterns} trendText="Tracked" trendSubtext="in progress ledger" trendTone="blue" active={statusFilter === 'All'} onClick={() => setStatusFilter('All')} />
                <KpiCard title="Completion Rate" value={`${completionRate}%`} trendText={`${completedInterns} finished`} trendSubtext="target hours met" trendTone="positive" active={statusFilter === 'Completed'} onClick={() => setStatusFilter(statusFilter === 'Completed' ? 'All' : 'Completed')} />
                <KpiCard title="On Track" value={onTrackInterns} trendText="Steady pace" trendSubtext="meeting weekly hours" trendTone="blue" active={statusFilter === 'On Track'} onClick={() => setStatusFilter(statusFilter === 'On Track' ? 'All' : 'On Track')} />
                <KpiCard title="At-Risk Interns" value={atRiskInterns} trendText={atRiskInterns > 0 ? 'Needs attention' : 'All clear'} trendSubtext="behind schedule" trendTone={atRiskInterns > 0 ? 'negative' : 'positive'} active={statusFilter === 'At Risk'} onClick={() => setStatusFilter(statusFilter === 'At Risk' ? 'All' : 'At Risk')} />
            </div>

            {/* Analytics Row: Rendered vs Required Hours Bar Graph + Status Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <ModernBarChartCard
                    className="lg:col-span-8"
                    title="Rendered vs. Required OJT Hours"
                    subtitle="Comparison across active interns"
                    data={hoursBarData}
                    xKey="name"
                    yAxisSuffix="h"
                    series={[
                        { dataKey: 'Rendered', name: 'Rendered', color: '#2563EB' },
                        { dataKey: 'Required', name: 'Required', color: '#CBD5E1' },
                    ]}
                    height={220}
                    emptyText="No intern progress records available."
                />
                <DonutBreakdownCard
                    className="lg:col-span-4"
                    title="Pace Status Breakdown"
                    subtitle="Completion standing"
                    data={statusDonutData}
                    centerLabel={totalInterns}
                    centerCaption="Interns"
                    height={180}
                />
            </div>

            {/* Executive Progress Table */}
            <div className="exec-table-card ml-page-enter">
                {loading ? (
                    <div className="p-20 text-center text-xs text-slate-400 animate-pulse font-medium">
                        Synchronizing Intern Progress Data...
                    </div>
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex items-center gap-1.5 flex-wrap">
                                {(
                                    [
                                        { key: 'All', label: 'All Interns', count: totalInterns },
                                        { key: 'On Track', label: 'On Track', count: onTrackInterns },
                                        { key: 'Completed', label: 'Completed', count: completedInterns },
                                        { key: 'At Risk', label: 'At Risk', count: atRiskInterns },
                                    ] as const
                                ).map((tab) => {
                                    const active = statusFilter === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setStatusFilter(tab.key)}
                                            className={`exec-filter-pill ${active ? 'exec-filter-pill-active' : ''}`}
                                        >
                                            <span>{tab.label}</span>
                                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${active ? 'bg-white/15 text-teal-50' : 'bg-teal-50 text-[#0F766E]'}`}>
                                                {tab.count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        }
                        searchValue={searchQuery}
                        onSearchChange={setSearchQuery}
                        searchPlaceholder="Search intern name..."
                    >
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th onClick={() => tableCtrl.toggleSort('full_name')} className="cursor-pointer select-none hover:text-teal-200">
                                        Student Name <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('full_name')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('rendered')} className="cursor-pointer select-none hover:text-teal-200">
                                        Rendered Hours <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('rendered')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('percent')} className="cursor-pointer select-none hover:text-teal-200">
                                        Completion Progress <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('percent')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('latest_log_date')} className="cursor-pointer select-none hover:text-teal-200">
                                        Last Activity <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('latest_log_date')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('status')} className="cursor-pointer select-none hover:text-teal-200">
                                        Status <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('status')}</span>
                                    </th>
                                    <th className="text-right">Login History</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {tableCtrl.paginatedItems.length > 0 ? (
                                    tableCtrl.paginatedItems.map((intern) => {
                                        const percent = Math.min(
                                            (intern.total_hours_rendered / (intern.required_hours || 1)) * 100,
                                            100
                                        );
                                        const remHours = Math.max(0, (intern.required_hours || 0) - (intern.total_hours_rendered || 0));
                                        const estDays = remHours > 0 ? Math.ceil(remHours / 8) : 0;
                                        const barColor =
                                            intern.status === 'Completed' || percent >= 85
                                                ? 'bg-emerald-500'
                                                : intern.status === 'At Risk'
                                                ? 'bg-rose-500'
                                                : 'bg-[#0F766E]';
                                        const isHistoryOpen = expandedHistoryId === intern.student_id;

                                        return (
                                            <Fragment key={intern.student_id}>
                                            <tr className="transition-colors">
                                                <td className="py-3.5 px-5">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] font-bold text-[11px] flex items-center justify-center shrink-0">
                                                            {getInitials(intern.full_name)}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-slate-900">{intern.full_name}</p>
                                                            <p className="text-[11px] text-slate-400 font-mono">ID: #{intern.student_id}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-5 font-mono tabular-nums">
                                                    <span className="text-[#0F766E] font-bold">{intern.total_hours_rendered}h</span>
                                                    <span className="text-slate-400"> / {intern.required_hours}h</span>
                                                    <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                                                        {estDays > 0 ? `Est. ~${estDays} work day(s) left` : 'Target reached ✓'}
                                                    </p>
                                                </td>
                                                <td className="py-3.5 px-5 w-64">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full ${barColor} rounded-full transition-all duration-700`}
                                                                style={{ width: `${percent}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                                                            {Math.round(percent)}%
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-5 text-slate-500 text-xs tabular-nums">
                                                    {intern.latest_log_date
                                                        ? new Date(intern.latest_log_date).toLocaleDateString()
                                                        : 'No recent logs'}
                                                </td>
                                                <td className="py-3.5 px-5">
                                                    <span
                                                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-full ${
                                                            intern.status === 'On Track'
                                                                ? 'text-emerald-700 bg-emerald-50'
                                                                : intern.status === 'At Risk'
                                                                ? 'text-rose-700 bg-rose-50'
                                                                : 'text-[#2563EB] bg-[#EBF3FF]'
                                                        }`}
                                                    >
                                                        {intern.status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-5 text-right">
                                                    <HistoryToggleButton
                                                        isOpen={isHistoryOpen}
                                                        onClick={() =>
                                                            setExpandedHistoryId(
                                                                isHistoryOpen ? null : intern.student_id
                                                            )
                                                        }
                                                    />
                                                </td>
                                            </tr>
                                            {isHistoryOpen && (
                                                <StudentHistoryExpandableRow
                                                    colSpan={6}
                                                    userId={intern.student_id}
                                                    studentName={intern.full_name}
                                                    studentRef={`ID #${intern.student_id}`}
                                                />
                                            )}
                                            </Fragment>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="p-16 text-center text-xs text-slate-400 italic">
                                            No intern records found matching "{searchQuery}"
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </ZoomableTable>
                )}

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
        </div>
    );
};

export default AdminProgressTracker;
