import { Fragment, useState, useEffect } from 'react';
import api from '../../services/api';
import { Activity } from 'lucide-react';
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

    const filteredInterns = interns.filter((i) =>
        i.full_name.toLowerCase().includes(searchQuery.toLowerCase())
    );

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
            <div className="exec-header-bar flex flex-col md:flex-row md:items-center justify-between gap-4">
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
            </div>

            {/* 4 DORA-Style KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard title="Active Interns" value={totalInterns} trendText="Tracked" trendSubtext="in progress ledger" trendTone="blue" />
                <KpiCard title="Completion Rate" value={`${completionRate}%`} trendText={`${completedInterns} finished`} trendSubtext="target hours met" trendTone="positive" />
                <KpiCard title="On Track" value={onTrackInterns} trendText="Steady pace" trendSubtext="meeting weekly hours" trendTone="blue" />
                <KpiCard title="At-Risk Interns" value={atRiskInterns} trendText={atRiskInterns > 0 ? 'Needs attention' : 'All clear'} trendSubtext="behind schedule" trendTone={atRiskInterns > 0 ? 'negative' : 'positive'} />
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
            <div className="exec-table-card">
                {loading ? (
                    <div className="p-20 text-center text-xs text-slate-400 animate-pulse font-medium">
                        Synchronizing Intern Progress Data...
                    </div>
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="exec-filter-pill exec-filter-pill-active cursor-default">
                                    <span>All Intern Progress</span>
                                    <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold tabular-nums">
                                        {filteredInterns.length}
                                    </span>
                                </span>
                                <span className="exec-filter-pill cursor-default">
                                    <span>On Track</span>
                                    <span className="px-1.5 py-0.5 rounded-full bg-teal-50 text-[#0F766E] text-[10px] font-bold tabular-nums">
                                        {onTrackInterns}
                                    </span>
                                </span>
                                <span className="exec-filter-pill cursor-default">
                                    <span>Completed</span>
                                    <span className="px-1.5 py-0.5 rounded-full bg-teal-50 text-[#0F766E] text-[10px] font-bold tabular-nums">
                                        {completedInterns}
                                    </span>
                                </span>
                            </div>
                        }
                        searchValue={searchQuery}
                        onSearchChange={setSearchQuery}
                        searchPlaceholder="Search intern name..."
                    >
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th>Student Name</th>
                                    <th>Rendered Hours</th>
                                    <th>Completion Progress</th>
                                    <th>Last Activity</th>
                                    <th>Status</th>
                                    <th className="text-right">Login History</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {filteredInterns.length > 0 ? (
                                    filteredInterns.map((intern) => {
                                        const percent = Math.min(
                                            (intern.total_hours_rendered / (intern.required_hours || 1)) * 100,
                                            100
                                        );
                                        const isHistoryOpen = expandedHistoryId === intern.student_id;

                                        return (
                                            <Fragment key={intern.student_id}>
                                            <tr className="transition-colors">
                                                <td className="py-3.5 px-5">
                                                    <p className="font-semibold text-slate-900">{intern.full_name}</p>
                                                    <p className="text-[11px] text-slate-400 font-mono">ID: #{intern.student_id}</p>
                                                </td>
                                                <td className="py-3.5 px-5 font-mono tabular-nums">
                                                    <span className="text-[#2563EB] font-bold">{intern.total_hours_rendered}h</span>
                                                    <span className="text-slate-400"> / {intern.required_hours}h</span>
                                                </td>
                                                <td className="py-3.5 px-5 w-64">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                            <div
                                                                className="h-full bg-[#2563EB] rounded-full transition-all duration-700"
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

                <div className="exec-table-footer flex items-center justify-between text-xs text-slate-500">
                    <span>
                        Displaying <strong className="text-slate-700">{filteredInterns.length}</strong> of{' '}
                        <strong className="text-slate-700">{totalInterns}</strong> interns
                    </span>
                    <div className="flex items-center gap-1.5">
                        <button className="px-3 py-1 rounded-full border border-slate-200 bg-white text-slate-500 font-medium text-xs disabled:opacity-45" disabled>
                            Previous
                        </button>
                        <button className="w-7 h-7 rounded-full bg-[#0F766E] text-white font-bold text-xs flex items-center justify-center shadow-xs">
                            1
                        </button>
                        <button className="px-3 py-1 rounded-full border border-slate-200 bg-white text-slate-500 font-medium text-xs disabled:opacity-45" disabled>
                            Next
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminProgressTracker;
