import { Fragment, useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { 
    CheckCircle2, Clock, XCircle, AlertCircle, 
    Download, Check, X, RefreshCw
} from 'lucide-react';
import { exportToCSV } from '../../utils/exportCsv';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter, BulkActionBar } from '../../components/admin/TablePaginationFooter';
import { KpiCard, ModernBarChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { TableSkeleton, EmptyState } from '../../components/ui/UiFeedback';

type RequestStatus = 'Pending' | 'Processing' | 'Accepted' | 'Rejected';
type UrgencyLevel = 'Normal' | 'Urgent' | 'Immediate Attention';

interface ServiceRequest {
    id: number;
    student_name: string;
    subject: string;
    message: string;
    status: RequestStatus;
    urgency: UrgencyLevel;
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
    if (!name) return 'UN';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
};

const ManageRequest = () => {
    const [requests, setRequests] = useState<ServiceRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState<RequestStatus | 'All'>('All');
    const [filterUrgency, setFilterUrgency] = useState<UrgencyLevel | 'All'>('All');
    const [expandedMessageId, setExpandedMessageId] = useState<number | null>(null);
    const [selectedRequests, setSelectedRequests] = useState<number[]>([]);
    const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const fetchRequests = useCallback(async () => {
        setLoading(true);
        try {
            const response = await api.get('/requests/all');
            const data = response.data;

            if (data?.success && Array.isArray(data.data)) {
                setRequests(data.data);
            } else if (Array.isArray(data)) {
                setRequests(data);
            }
        } catch (error) {
            setToast({ message: "Sync failed with server", type: 'error' });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRequests();
    }, [fetchRequests]);

    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => setToast(null), 3000);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    const handleUpdateStatus = async (requestId: number, newStatus: RequestStatus) => {
        const previousRequests = [...requests];
        setRequests(prev => prev.map(req => req.id === requestId ? { ...req, status: newStatus } : req));

        try {
            const response = await api.put(`/requests/${requestId}/status`, { status: newStatus });

            if (response.data?.success) {
                setToast({ message: `Request #${requestId} set to ${newStatus}`, type: 'success' });
            } else {
                throw new Error("Update failed");
            }
        } catch (error) {
            setRequests(previousRequests);
            setToast({ message: "Failed to update status", type: 'error' });
        }
    };

    const getStatusBadge = (status: RequestStatus) => {
        switch (status) {
            case 'Accepted':
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full"><CheckCircle2 className="w-3 h-3" /> Accepted</span>;
            case 'Rejected':
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-full"><XCircle className="w-3 h-3" /> Rejected</span>;
            case 'Processing':
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full"><Clock className="w-3 h-3" /> Processing</span>;
            default:
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full"><AlertCircle className="w-3 h-3" /> Pending</span>;
        }
    };

    const getUrgencyBadge = (urgency: UrgencyLevel) => {
        if (urgency === 'Immediate Attention') return 'text-rose-700 bg-rose-50 border-rose-200';
        if (urgency === 'Urgent') return 'text-amber-700 bg-amber-50 border-amber-200';
        return 'text-slate-600 bg-slate-100 border-slate-200';
    };

    const filteredRequests = requests.filter(req => {
        const matchesSearch = req.student_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
            req.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
            req.message.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = filterStatus === 'All' || req.status === filterStatus;
        const matchesUrgency = filterUrgency === 'All' || req.urgency === filterUrgency;
        return matchesSearch && matchesStatus && matchesUrgency;
    });

    const tableCtrl = useTableControls<ServiceRequest>(filteredRequests, {
        initialPageSize: 10,
        initialSortKey: 'created_at',
        initialSortDir: 'desc',
        getSortValue: (r, key) => {
            if (key === 'student_name') return r.student_name;
            if (key === 'subject') return r.subject;
            if (key === 'urgency') {
                return r.urgency === 'Immediate Attention' ? 3 : r.urgency === 'Urgent' ? 2 : 1;
            }
            if (key === 'status') return r.status;
            if (key === 'created_at') return r.created_at ? new Date(r.created_at).getTime() : r.id;
            return '';
        },
    });

    const handleExportCSV = (subset?: ServiceRequest[]) => {
        const list = subset || filteredRequests;
        if (!list.length) {
            setToast({ message: 'No requests to export.', type: 'error' });
            return;
        }
        const rows = list.map((r) => ({
            'Req ID': r.id,
            Student: r.student_name,
            Subject: r.subject,
            Message: r.message,
            Priority: r.urgency,
            Status: r.status,
            Date: r.created_at ? new Date(r.created_at).toLocaleDateString() : '',
        }));
        exportToCSV(`service_requests_${new Date().toISOString().split('T')[0]}`, rows);
        setToast({ message: `Exported ${rows.length} request(s) to CSV.`, type: 'success' });
    };

    const handleBulkStatus = async (newStatus: RequestStatus) => {
        if (!selectedRequests.length) return;
        try {
            await Promise.all(selectedRequests.map((id) => api.put(`/requests/${id}/status`, { status: newStatus })));
            setRequests((prev) => prev.map((r) => (selectedRequests.includes(r.id) ? { ...r, status: newStatus } : r)));
            setToast({ message: `Updated ${selectedRequests.length} request(s) to ${newStatus}.`, type: 'success' });
            setSelectedRequests([]);
        } catch {
            setToast({ message: 'Failed to update selected requests.', type: 'error' });
        }
    };

    const toggleSelectAll = () => {
        if (selectedRequests.length === filteredRequests.length) {
            setSelectedRequests([]);
        } else {
            setSelectedRequests(filteredRequests.map(r => r.id));
        }
    };

    const toggleSelectReq = (id: number) => {
        if (selectedRequests.includes(id)) {
            setSelectedRequests(prev => prev.filter(item => item !== id));
        } else {
            setSelectedRequests(prev => [...prev, id]);
        }
    };

    const pendingCount = requests.filter(r => r.status === 'Pending').length;
    const processingCount = requests.filter(r => r.status === 'Processing').length;
    const acceptedCount = requests.filter(r => r.status === 'Accepted').length;
    const rejectedCount = requests.filter(r => r.status === 'Rejected').length;
    const totalCount = requests.length;

    const requestStatusBarData = [
        { status: 'Pending', count: pendingCount },
        { status: 'Processing', count: processingCount },
        { status: 'Accepted', count: acceptedCount },
        { status: 'Rejected', count: rejectedCount },
    ];

    const urgencyDonutData = [
        { name: 'Normal', value: requests.filter(r => r.urgency === 'Normal').length, color: '#2563EB' },
        { name: 'Urgent', value: requests.filter(r => r.urgency === 'Urgent').length, color: '#38BDF8' },
        { name: 'Immediate', value: requests.filter(r => r.urgency === 'Immediate Attention').length, color: '#F59E0B' },
    ];

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* Toast Notification */}
            {toast && (
                <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 ${
                    toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                    {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                    <span>{toast.message}</span>
                </div>
            )}

            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Clock className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Service Requests &amp; Inquiries
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Service Queue
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Manage, review, and process student service tickets
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={fetchRequests}
                        disabled={loading}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0F766E]' : ''}`} />
                        <span>Refresh</span>
                    </button>

                    <button 
                        onClick={() => handleExportCSV()}
                        disabled={filteredRequests.length === 0}
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                    </button>
                </div>
            </div>

            {/* 4 DORA-Style KPI Cards */}
            <div className="ml-stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                    title="Total Requests"
                    value={totalCount}
                    trendText={`${rejectedCount} rejected`}
                    trendSubtext="all service tickets"
                    trendTone="blue"
                    active={filterStatus === 'All'}
                    onClick={() => setFilterStatus('All')}
                />
                <KpiCard
                    title="Pending Review"
                    value={pendingCount}
                    trendText={pendingCount > 0 ? 'Queue active' : 'All clear'}
                    trendSubtext="awaiting response"
                    trendTone={pendingCount > 0 ? 'warning' : 'positive'}
                    active={filterStatus === 'Pending'}
                    onClick={() => setFilterStatus(filterStatus === 'Pending' ? 'All' : 'Pending')}
                />
                <KpiCard
                    title="In Processing"
                    value={processingCount}
                    trendText="In progress"
                    trendSubtext="being fulfilled"
                    trendTone="blue"
                    active={filterStatus === 'Processing'}
                    onClick={() => setFilterStatus(filterStatus === 'Processing' ? 'All' : 'Processing')}
                />
                <KpiCard
                    title="Accepted"
                    value={acceptedCount}
                    trendText="Resolved"
                    trendSubtext="approved requests"
                    trendTone="positive"
                    active={filterStatus === 'Accepted'}
                    onClick={() => setFilterStatus(filterStatus === 'Accepted' ? 'All' : 'Accepted')}
                />
            </div>

            {/* Analytics Row: Requests by Status Bar Graph + Urgency Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <ModernBarChartCard
                    className="lg:col-span-8"
                    title="Requests by Status"
                    subtitle="Ticket distribution across approval workflow stages"
                    data={requestStatusBarData}
                    xKey="status"
                    series={[{ dataKey: 'count', name: 'Tickets', color: '#2563EB' }]}
                    barColors={['#F59E0B', '#38BDF8', '#10B981', '#F43F5E']}
                    height={200}
                />
                <DonutBreakdownCard
                    className="lg:col-span-4"
                    title="Urgency Breakdown"
                    subtitle="Ticket priority levels"
                    data={urgencyDonutData}
                    centerLabel={totalCount}
                    centerCaption="Tickets"
                    height={165}
                />
            </div>

            {/* Executive Table Container */}
            <div className="exec-table-card ml-page-enter">
                <BulkActionBar
                    selectedCount={selectedRequests.length}
                    itemLabel="request(s)"
                    onClear={() => setSelectedRequests([])}
                    actions={[
                        { label: 'Accept Selected', onClick: () => handleBulkStatus('Accepted'), tone: 'teal' },
                        { label: 'Mark Processing', onClick: () => handleBulkStatus('Processing'), tone: 'neutral' },
                        {
                            label: 'Export Selected CSV',
                            onClick: () => handleExportCSV(filteredRequests.filter((r) => selectedRequests.includes(r.id))),
                            tone: 'neutral',
                        },
                    ]}
                />
                {loading ? (
                    <TableSkeleton rows={6} cols={5} />
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex flex-wrap items-center gap-1.5">
                                {(
                                    [
                                        { key: 'All', label: 'All Requests', count: totalCount },
                                        { key: 'Pending', label: 'Pending', count: pendingCount },
                                        { key: 'Processing', label: 'Processing', count: processingCount },
                                        { key: 'Accepted', label: 'Accepted', count: acceptedCount },
                                        { key: 'Rejected', label: 'Rejected', count: rejectedCount },
                                    ] as const
                                ).map((tab) => {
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
                                <select
                                    value={filterUrgency}
                                    onChange={(e) => setFilterUrgency(e.target.value as UrgencyLevel | 'All')}
                                    className="bg-white border border-slate-200 rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-[#0F766E] cursor-pointer"
                                >
                                    <option value="All">All Priorities</option>
                                    <option value="Immediate Attention">Immediate Attention</option>
                                    <option value="Urgent">Urgent</option>
                                    <option value="Normal">Normal</option>
                                </select>
                            </div>
                        }
                        searchValue={searchTerm}
                        onSearchChange={setSearchTerm}
                        searchPlaceholder="Search requester or subject..."
                    >
                        {filteredRequests.length === 0 ? (
                            <EmptyState
                                title="No service requests found"
                                description="Student endorsement, schedule adjustment, and document requests will appear here."
                            />
                        ) : (
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th className="w-10 text-center">
                                        <input 
                                            type="checkbox"
                                            checked={selectedRequests.length === filteredRequests.length && filteredRequests.length > 0}
                                            onChange={toggleSelectAll}
                                            className="rounded border-teal-400/50 accent-teal-400 cursor-pointer"
                                        />
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('student_name')} className="cursor-pointer select-none hover:text-teal-200">
                                        Student Requester <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('student_name')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('subject')} className="cursor-pointer select-none hover:text-teal-200">
                                        Subject & Message <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('subject')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('urgency')} className="cursor-pointer select-none hover:text-teal-200">
                                        Priority <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('urgency')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('status')} className="cursor-pointer select-none hover:text-teal-200">
                                        Status <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('status')}</span>
                                    </th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {tableCtrl.paginatedItems.map((req) => {
                                    const avatarStyle = getAvatarStyle(req.id);
                                    const initials = getInitials(req.student_name);
                                    const isChecked = selectedRequests.includes(req.id);
                                    const isHistoryOpen = expandedHistoryId === req.id;

                                    return (
                                        <Fragment key={req.id}>
                                        <tr className={`transition-colors ${isChecked ? 'bg-teal-50/50' : ''}`}>
                                            <td className="py-3.5 px-4 text-center">
                                                <input 
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelectReq(req.id)}
                                                    className="rounded border-slate-300 accent-teal-700 cursor-pointer"
                                                />
                                            </td>
                                            
                                            {/* Student Column with Photo or Pastel Initial Avatar */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3">
                                                    {req.profile_pic ? (
                                                        <img 
                                                            src={getFullPicUrl(req.profile_pic)} 
                                                            alt={req.student_name} 
                                                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 shadow-xs" 
                                                        />
                                                    ) : (
                                                        <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${avatarStyle}`}>
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-bold text-slate-900 leading-tight">{req.student_name}</p>
                                                        <p className="text-[10px] text-slate-400 font-mono">Req ID: #{req.id}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Subject & Message */}
                                            <td className="py-3.5 px-4 max-w-xs">
                                                <p className="font-semibold text-slate-900 leading-snug">{req.subject}</p>
                                                <p className={`text-slate-500 text-[11px] mt-0.5 ${expandedMessageId === req.id ? 'whitespace-pre-wrap' : 'line-clamp-1'}`}>
                                                    "{req.message}"
                                                </p>
                                                {req.message && req.message.length > 55 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setExpandedMessageId(expandedMessageId === req.id ? null : req.id)}
                                                        className="text-[10px] font-semibold text-[#0F766E] hover:underline mt-0.5 cursor-pointer"
                                                    >
                                                        {expandedMessageId === req.id ? 'Show less' : 'Read full message'}
                                                    </button>
                                                )}
                                            </td>

                                            {/* Priority */}
                                            <td className="py-3.5 px-4">
                                                <span className={`inline-block px-2.5 py-0.5 text-[10px] font-semibold border rounded-full ${getUrgencyBadge(req.urgency)}`}>
                                                    {req.urgency}
                                                </span>
                                            </td>

                                            {/* Status */}
                                            <td className="py-3.5 px-4">
                                                {getStatusBadge(req.status)}
                                            </td>

                                            {/* Action Buttons */}
                                            <td className="py-3.5 px-4 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <HistoryToggleButton
                                                        isOpen={isHistoryOpen}
                                                        onClick={() =>
                                                            setExpandedHistoryId(isHistoryOpen ? null : req.id)
                                                        }
                                                    />
                                                    {req.status !== 'Accepted' && (
                                                        <button 
                                                            onClick={() => handleUpdateStatus(req.id, 'Accepted')}
                                                            className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 hover:border-emerald-600 rounded-md text-[11px] font-semibold transition-all shadow-xs"
                                                            title="Accept Request"
                                                        >
                                                            <Check className="w-3 h-3" />
                                                            <span>Accept</span>
                                                        </button>
                                                    )}
                                                    {req.status !== 'Rejected' && (
                                                        <button 
                                                            onClick={() => handleUpdateStatus(req.id, 'Rejected')}
                                                            className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 rounded-md text-[11px] font-semibold transition-all shadow-xs"
                                                            title="Reject Request"
                                                        >
                                                            <X className="w-3 h-3" />
                                                            <span>Reject</span>
                                                        </button>
                                                    )}
                                                    {req.status !== 'Processing' && (
                                                        <button 
                                                            onClick={() => handleUpdateStatus(req.id, 'Processing')}
                                                            className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 hover:bg-[#0F766E] text-blue-700 hover:text-white border border-blue-200 hover:border-[#0F766E] rounded-md text-[11px] font-semibold transition-all shadow-xs"
                                                            title="Mark Processing"
                                                        >
                                                            <Clock className="w-3 h-3" />
                                                            <span>Process</span>
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                        {isHistoryOpen && (
                                            <StudentHistoryExpandableRow
                                                colSpan={6}
                                                studentName={req.student_name}
                                                studentRef={`Req #${req.id}`}
                                            />
                                        )}
                                        </Fragment>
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
                    itemLabel="service requests"
                    onPageChange={tableCtrl.setPage}
                    onPageSizeChange={tableCtrl.setPageSize}
                />
            </div>
        </div>
    );
};

export default ManageRequest;