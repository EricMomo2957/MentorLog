import { useState, useEffect } from 'react';
import api from '../../services/api';
import { exportToCSV } from '../../utils/exportCsv';
import { 
    RefreshCw, Clock, HardDrive, 
    Download, ChevronLeft, ChevronRight
} from 'lucide-react';
import { KpiCard, ModernBarChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import { ZoomableTable } from '../../components/admin/ZoomableTable';

interface AuditLog {
    id: number;
    admin_name: string;
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT';
    module: string;
    details: string;
    ip_address: string;
    created_at: string;
    profile_pic?: string;
}

const getFullPicUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    return `http://localhost:5000${path}`;
};

const pastelAvatarStyles = [
    'bg-purple-100 text-purple-700 border-purple-200',
    'bg-blue-100 text-blue-700 border-blue-200',
    'bg-pink-100 text-pink-700 border-pink-200',
    'bg-emerald-100 text-emerald-700 border-emerald-200',
    'bg-amber-100 text-amber-700 border-amber-200',
    'bg-rose-100 text-rose-700 border-rose-200',
    'bg-indigo-100 text-indigo-700 border-indigo-200',
];
const getAvatarStyle = (id: number) => pastelAvatarStyles[id % pastelAvatarStyles.length];

const getInitials = (name?: string) => {
    if (!name) return 'SYS';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
};

const ManageAuditLog = () => {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [filterAction, setFilterAction] = useState<string>("All");
    const [selectedLogs, setSelectedLogs] = useState<number[]>([]);

    const fetchLogs = async () => {
        setLoading(true);
        try {
            const response = await api.get('/admin/audit-logs');
            const logData = Array.isArray(response.data) ? response.data : (response.data?.data || []);
            setLogs(logData);
        } catch (error) {
            console.error("Error fetching logs:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, []);

    const getActionBadge = (action: string) => {
        switch (action) {
            case 'DELETE': return <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-full">DELETE</span>;
            case 'CREATE': return <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full">CREATE</span>;
            case 'UPDATE': return <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full">UPDATE</span>;
            case 'LOGIN': return <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full">LOGIN</span>;
            case 'CLOCK_IN': return <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-full">CLOCK_IN</span>;
            case 'CLOCK_OUT': return <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full">CLOCK_OUT</span>;
            default: return <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-full">{action}</span>;
        }
    };

    const filteredLogs = logs.filter(log => {
        const matchesSearch = ((log.admin_name || "System").toLowerCase()).includes(searchTerm.toLowerCase()) ||
            (log.details?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (log.module?.toLowerCase() || "").includes(searchTerm.toLowerCase());
        const matchesAction = filterAction === 'All' || log.action === filterAction;
        return matchesSearch && matchesAction;
    });

    const toggleSelectAll = () => {
        if (selectedLogs.length === filteredLogs.length) {
            setSelectedLogs([]);
        } else {
            setSelectedLogs(filteredLogs.map(l => l.id));
        }
    };

    const toggleSelectLog = (id: number) => {
        if (selectedLogs.includes(id)) {
            setSelectedLogs(prev => prev.filter(item => item !== id));
        } else {
            setSelectedLogs(prev => [...prev, id]);
        }
    };

    const createCount = logs.filter(l => l.action?.toUpperCase() === 'CREATE').length;
    const updateCount = logs.filter(l => l.action?.toUpperCase() === 'UPDATE').length;
    const deleteCount = logs.filter(l => l.action?.toUpperCase() === 'DELETE').length;

    const moduleCounts: Record<string, number> = {};
    logs.forEach(l => {
        const mod = l.module || 'System';
        moduleCounts[mod] = (moduleCounts[mod] || 0) + 1;
    });
    const moduleBarData = Object.entries(moduleCounts)
        .map(([module, count]) => ({ module, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

    const actionDonutData = [
        { name: 'CREATE', value: createCount, color: '#2563EB' },
        { name: 'UPDATE', value: updateCount, color: '#38BDF8' },
        { name: 'DELETE', value: deleteCount, color: '#F43F5E' },
        { name: 'OTHER', value: Math.max(0, logs.length - createCount - updateCount - deleteCount), color: '#F59E0B' },
    ];

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* Executive Page Header Strip */}
            <div className="exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <HardDrive className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                System Audit Logs
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Security Trail
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Security audit trail of administrator actions, module changes, and system events
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={fetchLogs}
                        disabled={loading}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0F766E]' : ''}`} />
                        <span>Refresh</span>
                    </button>

                    <button 
                        onClick={() => {
                            if (!logs.length) return;
                            const exportData = logs.map(l => ({
                                ID: l.id,
                                Admin: l.admin_name,
                                Action: l.action,
                                Module: l.module,
                                Details: l.details,
                                'IP Address': l.ip_address,
                                Timestamp: l.created_at
                            }));
                            exportToCSV('audit_logs', exportData);
                        }} 
                        className="bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                    </button>
                </div>
            </div>

            {/* 4 DORA-Style KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                    title="Total Audit Trail"
                    value={logs.length}
                    trendText={`${Object.keys(moduleCounts).length} modules`}
                    trendSubtext="monitored events"
                    trendTone="blue"
                    active={filterAction === 'All'}
                    onClick={() => setFilterAction('All')}
                />
                <KpiCard
                    title="Create Actions"
                    value={createCount}
                    trendText="New records"
                    trendSubtext="logged in system"
                    trendTone="positive"
                    active={filterAction === 'CREATE'}
                    onClick={() => setFilterAction(filterAction === 'CREATE' ? 'All' : 'CREATE')}
                />
                <KpiCard
                    title="Update Actions"
                    value={updateCount}
                    trendText="Modifications"
                    trendSubtext="status & record edits"
                    trendTone="warning"
                    active={filterAction === 'UPDATE'}
                    onClick={() => setFilterAction(filterAction === 'UPDATE' ? 'All' : 'UPDATE')}
                />
                <KpiCard
                    title="Delete Actions"
                    value={deleteCount}
                    trendText="Removals"
                    trendSubtext="high-impact events"
                    trendTone={deleteCount > 0 ? 'negative' : 'positive'}
                    active={filterAction === 'DELETE'}
                    onClick={() => setFilterAction(filterAction === 'DELETE' ? 'All' : 'DELETE')}
                />
            </div>

            {/* Analytics Row: Events by Module Bar Graph + Action Type Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <ModernBarChartCard
                    className="lg:col-span-8"
                    title="Audit Activity by Module"
                    subtitle="Number of recorded events across system modules"
                    data={moduleBarData}
                    xKey="module"
                    series={[{ dataKey: 'count', name: 'Events', color: '#2563EB' }]}
                    barColors={['#2563EB', '#38BDF8', '#10B981', '#F59E0B', '#8B5CF6']}
                    height={200}
                />
                <DonutBreakdownCard
                    className="lg:col-span-4"
                    title="Action Breakdown"
                    subtitle="Event type proportions"
                    data={actionDonutData}
                    centerLabel={logs.length}
                    centerCaption="Events"
                    height={165}
                />
            </div>

            {/* Executive Table Container */}
            <div className="exec-table-card">
                {loading ? (
                    <div className="py-20 text-center text-slate-400 text-xs font-medium animate-pulse">
                        Retrieving security log entries...
                    </div>
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex flex-wrap items-center gap-1.5">
                                {['All', 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT'].map((act) => {
                                    const activeTab = filterAction === act;
                                    const count =
                                        act === 'All'
                                            ? logs.length
                                            : logs.filter((l) => l.action === act).length;
                                    return (
                                        <button
                                            key={act}
                                            type="button"
                                            onClick={() => setFilterAction(act)}
                                            className={`exec-filter-pill ${activeTab ? 'exec-filter-pill-active' : ''}`}
                                        >
                                            <span>{act === 'All' ? 'All Actions' : act}</span>
                                            <span
                                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                                                    activeTab
                                                        ? 'bg-white/15 text-teal-50'
                                                        : 'bg-teal-50 text-[#0F766E]'
                                                }`}
                                            >
                                                {count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        }
                        searchValue={searchTerm}
                        onSearchChange={setSearchTerm}
                        searchPlaceholder="Search admin, action, details..."
                    >
                        {filteredLogs.length === 0 ? (
                            <div className="py-16 text-center text-slate-500 text-xs font-medium">
                                No audit log entries found.
                            </div>
                        ) : (
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th className="w-10 text-center">
                                        <input 
                                            type="checkbox"
                                            checked={selectedLogs.length === filteredLogs.length && filteredLogs.length > 0}
                                            onChange={toggleSelectAll}
                                            className="rounded border-teal-400/50 accent-teal-400 cursor-pointer"
                                        />
                                    </th>
                                    <th>Timestamp ↕</th>
                                    <th>Administrator ↕</th>
                                    <th>Action ↕</th>
                                    <th>Module ↕</th>
                                    <th>Action Details ↕</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {filteredLogs.map((log) => {
                                    const avatarStyle = getAvatarStyle(log.id);
                                    const initials = getInitials(log.admin_name);
                                    const isChecked = selectedLogs.includes(log.id);

                                    return (
                                        <tr key={log.id} className={`transition-colors ${isChecked ? 'bg-teal-50/50' : ''}`}>
                                            <td className="py-3.5 px-4 text-center">
                                                <input 
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelectLog(log.id)}
                                                    className="rounded border-slate-300 accent-teal-700 cursor-pointer"
                                                />
                                            </td>

                                            {/* Timestamp */}
                                            <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                                                <div className="flex items-center gap-1.5">
                                                    <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                                    <span>{new Date(log.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                            </td>

                                            {/* Admin Contact with Photo or Pastel Initial Avatar */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-2.5">
                                                    {log.profile_pic ? (
                                                        <img 
                                                            src={getFullPicUrl(log.profile_pic)} 
                                                            alt={log.admin_name} 
                                                            className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0 shadow-xs" 
                                                        />
                                                    ) : (
                                                        <div className={`w-7 h-7 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${avatarStyle}`}>
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <span className="font-bold text-slate-900">{log.admin_name || "System"}</span>
                                                </div>
                                            </td>

                                            {/* Action Badge */}
                                            <td className="py-3.5 px-4">
                                                {getActionBadge(log.action)}
                                            </td>

                                            {/* Module */}
                                            <td className="py-3.5 px-4 font-semibold text-slate-800">
                                                <div className="flex items-center gap-1.5">
                                                    <HardDrive className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                    <span>{log.module}</span>
                                                </div>
                                            </td>

                                            {/* Details */}
                                            <td className="py-3.5 px-4 max-w-sm">
                                                <p className="text-slate-600 text-xs italic font-medium leading-snug">
                                                    "{log.details}"
                                                </p>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                        )}
                    </ZoomableTable>
                )}

                {/* Table Footer Pagination */}
                <div className="exec-table-footer flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                        <span>Displaying</span>
                        <select className="bg-white border border-slate-200 rounded-full px-2.5 py-1 text-xs text-slate-700 outline-none">
                            <option value="10">10</option>
                            <option value="20">20</option>
                            <option value="50">50</option>
                        </select>
                        <span>out of {filteredLogs.length} audit entries</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-slate-200 bg-white text-slate-500 font-medium text-xs disabled:opacity-45" disabled>
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>Previous</span>
                        </button>
                        <button className="w-7 h-7 rounded-full bg-[#0F766E] text-white font-bold text-xs flex items-center justify-center shadow-xs">1</button>
                        <button className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-slate-200 bg-white text-slate-500 font-medium text-xs disabled:opacity-45" disabled>
                            <span>Next</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ManageAuditLog;