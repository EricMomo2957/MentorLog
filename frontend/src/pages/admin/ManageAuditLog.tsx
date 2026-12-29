import { useState, useEffect } from 'react';
import api from '../../services/api';
import { exportToCSV } from '../../utils/exportCsv';
import { 
    RefreshCw, Clock, HardDrive, 
    Download, Eye, X
} from 'lucide-react';
import { KpiCard, ModernBarChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter, BulkActionBar } from '../../components/admin/TablePaginationFooter';
import { TableSkeleton, EmptyState } from '../../components/ui/UiFeedback';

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

const getFullPicUrl = (path?: string) => getAssetUrl(path);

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
    const [filterModule, setFilterModule] = useState<string>("All");
    const [dateRange, setDateRange] = useState<'All' | 'Today' | '7D' | '30D'>('All');
    const [inspectingLog, setInspectingLog] = useState<AuditLog | null>(null);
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

    const modules = Array.from(new Set(logs.map(l => l.module || 'System'))).sort();

    const filteredLogs = logs.filter(log => {
        const matchesSearch = ((log.admin_name || "System").toLowerCase()).includes(searchTerm.toLowerCase()) ||
            (log.details?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (log.module?.toLowerCase() || "").includes(searchTerm.toLowerCase());
        const matchesAction = filterAction === 'All' || log.action === filterAction;
        const matchesModule = filterModule === 'All' || (log.module || 'System') === filterModule;

        let matchesDate = true;
        if (dateRange !== 'All' && log.created_at) {
            const logTime = new Date(log.created_at).getTime();
            const now = new Date();
            if (dateRange === 'Today') {
                const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
                matchesDate = logTime >= start;
            } else {
                const days = dateRange === '7D' ? 7 : 30;
                matchesDate = logTime >= Date.now() - days * 24 * 60 * 60 * 1000;
            }
        }

        return matchesSearch && matchesAction && matchesModule && matchesDate;
    });

    const tableCtrl = useTableControls<AuditLog>(filteredLogs, {
        initialPageSize: 10,
        initialSortKey: 'created_at',
        initialSortDir: 'desc',
        getSortValue: (l, key) => {
            if (key === 'created_at') return l.created_at ? new Date(l.created_at).getTime() : 0;
            if (key === 'admin_name') return l.admin_name || 'System';
            if (key === 'action') return l.action || '';
            if (key === 'module') return l.module || '';
            if (key === 'details') return l.details || '';
            return '';
        },
    });

    const exportAuditSubset = (subset: AuditLog[]) => {
        if (!subset.length) return;
        const exportData = subset.map(l => ({
            ID: l.id,
            Admin: l.admin_name,
            Action: l.action,
            Module: l.module,
            Details: l.details,
            'IP Address': l.ip_address,
            Timestamp: l.created_at
        }));
        exportToCSV(`audit_logs_${new Date().toISOString().split('T')[0]}`, exportData);
    };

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
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                    </button>
                </div>
            </div>

            {/* 4 DORA-Style KPI Cards */}
            <div className="ml-stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <div className="exec-table-card ml-page-enter">
                <BulkActionBar
                    selectedCount={selectedLogs.length}
                    itemLabel="audit entry(ies)"
                    onClear={() => setSelectedLogs([])}
                    actions={[
                        {
                            label: 'Export Selected CSV',
                            onClick: () => exportAuditSubset(filteredLogs.filter(l => selectedLogs.includes(l.id))),
                            tone: 'teal',
                        },
                    ]}
                />
                {loading ? (
                    <TableSkeleton rows={6} cols={5} />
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
                                <select
                                    value={filterModule}
                                    onChange={(e) => setFilterModule(e.target.value)}
                                    className="bg-white border border-slate-200 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-[#0F766E] cursor-pointer"
                                >
                                    <option value="All">All Modules</option>
                                    {modules.map((m) => (
                                        <option key={m} value={m}>{m}</option>
                                    ))}
                                </select>
                                <select
                                    value={dateRange}
                                    onChange={(e) => setDateRange(e.target.value as 'All' | 'Today' | '7D' | '30D')}
                                    className="bg-white border border-slate-200 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-[#0F766E] cursor-pointer"
                                >
                                    <option value="All">All Dates</option>
                                    <option value="Today">Today</option>
                                    <option value="7D">Last 7 Days</option>
                                    <option value="30D">Last 30 Days</option>
                                </select>
                            </div>
                        }
                        searchValue={searchTerm}
                        onSearchChange={setSearchTerm}
                        searchPlaceholder="Search admin, action, details..."
                    >
                        {filteredLogs.length === 0 ? (
                            <EmptyState
                                title="No audit log entries found"
                                description="System security actions, approvals, and administrative updates matching your filter will appear here."
                            />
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
                                    <th onClick={() => tableCtrl.toggleSort('created_at')} className="cursor-pointer select-none hover:text-teal-200">
                                        Timestamp <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('created_at')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('admin_name')} className="cursor-pointer select-none hover:text-teal-200">
                                        Administrator <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('admin_name')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('action')} className="cursor-pointer select-none hover:text-teal-200">
                                        Action <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('action')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('module')} className="cursor-pointer select-none hover:text-teal-200">
                                        Module <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('module')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('details')} className="cursor-pointer select-none hover:text-teal-200">
                                        Action Details <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('details')}</span>
                                    </th>
                                    <th className="text-right">Inspect</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {tableCtrl.paginatedItems.map((log) => {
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
                                                <p className="text-slate-600 text-xs italic font-medium leading-snug line-clamp-2">
                                                    "{log.details}"
                                                </p>
                                            </td>

                                            <td className="py-3.5 px-4 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => setInspectingLog(log)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 hover:bg-[#0F766E] text-[#0F766E] hover:text-white border border-teal-200 text-[11px] font-semibold transition-all cursor-pointer"
                                                >
                                                    <Eye className="w-3 h-3" />
                                                    <span>Inspect</span>
                                                </button>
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
                <TablePaginationFooter
                    page={tableCtrl.page}
                    totalPages={tableCtrl.totalPages}
                    pageSize={tableCtrl.pageSize}
                    totalItems={tableCtrl.totalItems}
                    startIndex={tableCtrl.startIndex}
                    endIndex={tableCtrl.endIndex}
                    itemLabel="audit entries"
                    onPageChange={tableCtrl.setPage}
                    onPageSizeChange={tableCtrl.setPageSize}
                />
            </div>

            {/* Audit Log Details Inspector Modal */}
            {inspectingLog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Audit Event Inspector</h3>
                                <p className="text-xs text-slate-500 font-mono">Log ID #{inspectingLog.id}</p>
                            </div>
                            <button
                                onClick={() => setInspectingLog(null)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className="bg-[#F6F8FB] p-3 rounded-xl border border-slate-200/70">
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">Actor</span>
                                <span className="font-bold text-slate-900">{inspectingLog.admin_name || 'System'}</span>
                            </div>
                            <div className="bg-[#F6F8FB] p-3 rounded-xl border border-slate-200/70">
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">Action &amp; Module</span>
                                <span className="font-bold text-slate-900">{inspectingLog.action} • {inspectingLog.module}</span>
                            </div>
                            <div className="bg-[#F6F8FB] p-3 rounded-xl border border-slate-200/70">
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">Timestamp</span>
                                <span className="font-mono text-slate-700">{new Date(inspectingLog.created_at).toLocaleString()}</span>
                            </div>
                            <div className="bg-[#F6F8FB] p-3 rounded-xl border border-slate-200/70">
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">Client IP</span>
                                <span className="font-mono text-slate-700">{inspectingLog.ip_address || 'Recorded internally'}</span>
                            </div>
                        </div>

                        <div className="bg-[#F6F8FB] p-3.5 rounded-xl border border-slate-200/70 text-xs">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Full Event Details</span>
                            <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{inspectingLog.details}</p>
                        </div>

                        <div className="flex justify-end pt-2 border-t border-slate-100">
                            <button
                                onClick={() => setInspectingLog(null)}
                                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold cursor-pointer"
                            >
                                Close Inspector
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageAuditLog;