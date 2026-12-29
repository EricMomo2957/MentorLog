import { Fragment, useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { 
    Mail, RefreshCw, CheckCircle2, Clock, 
    AlertCircle, Download, KeyRound, Copy, X
} from 'lucide-react';
import { KpiCard } from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { exportToCSV } from '../../utils/exportCsv';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter, BulkActionBar } from '../../components/admin/TablePaginationFooter';
import { TableSkeleton, EmptyState } from '../../components/ui/UiFeedback';

interface ForgotPasswordRequest {
    id: number;
    full_name: string;
    email: string;
    requested_at: string;
    status: 'pending' | 'resolved';
    profile_pic?: string;
}

const getFullPicUrl = (path?: string) => getAssetUrl(path);

const formatElapsed = (dateStr?: string) => {
    if (!dateStr) return '';
    const diffMs = Date.now() - new Date(dateStr).getTime();
    if (isNaN(diffMs) || diffMs < 0) return 'Just now';
    const hrs = Math.floor(diffMs / (1000 * 60 * 60));
    if (hrs < 1) return `${Math.max(1, Math.floor(diffMs / 60000))}m ago`;
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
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
    if (!name) return 'UN';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
};

const ManageForgotPassword = () => {
    const [requests, setRequests] = useState<ForgotPasswordRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState<string>('All');
    const [selectedRequests, setSelectedRequests] = useState<number[]>([]);
    const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [resolvingTicket, setResolvingTicket] = useState<ForgotPasswordRequest | null>(null);
    const [tempPassword, setTempPassword] = useState('');
    const [isResolving, setIsResolving] = useState(false);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3500);
    };

    const generateTempPassword = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
        let pwd = 'ML-';
        for (let i = 0; i < 8; i++) pwd += chars[Math.floor(Math.random() * chars.length)];
        setTempPassword(pwd);
    };

    const fetchRequests = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await api.get('/auth/forgot-password-requests');
            const data = Array.isArray(response.data) ? response.data : (response.data?.data || []);
            setRequests(data);
        } catch {
            setError("Could not load recovery requests. Check server connection.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRequests();
    }, [fetchRequests]);

    const handleResolve = async (id: number, passwordOverride?: string) => {
        setIsResolving(true);
        try {
            const payload = passwordOverride && passwordOverride.trim().length >= 6
                ? { temporary_password: passwordOverride.trim() }
                : {};
            const res = await api.put(`/auth/resolve-password/${id}`, payload);
            setRequests(prev => 
                prev.map(req => req.id === id ? { ...req, status: 'resolved' } : req)
            );
            setResolvingTicket(null);
            setTempPassword('');
            showToast(res.data?.message || (passwordOverride ? 'Temporary password set & ticket resolved!' : 'Ticket marked as resolved!'));
        } catch (err: any) {
            showToast(err?.response?.data?.message || "Failed to mark as resolved.", "error");
        } finally {
            setIsResolving(false);
        }
    };

    const handleBulkResolve = async () => {
        const pendingIds = selectedRequests.filter(id => {
            const r = requests.find(x => x.id === id);
            return r && r.status === 'pending';
        });
        if (!pendingIds.length) {
            showToast('No pending tickets selected.', 'error');
            return;
        }
        try {
            await Promise.all(pendingIds.map(id => api.put(`/auth/resolve-password/${id}`, {})));
            setRequests(prev => prev.map(r => pendingIds.includes(r.id) ? { ...r, status: 'resolved' } : r));
            setSelectedRequests([]);
            showToast(`Resolved ${pendingIds.length} recovery ticket(s).`);
        } catch {
            showToast('Failed to bulk resolve tickets.', 'error');
        }
    };

    const handleExportCSV = (subset?: ForgotPasswordRequest[]) => {
        const list = subset || filteredRequests;
        if (!list.length) {
            showToast('No recovery tickets to export.', 'error');
            return;
        }
        const rows = list.map(r => ({
            'Ticket ID': r.id,
            'Student Name': r.full_name,
            Email: r.email,
            'Requested At': r.requested_at ? new Date(r.requested_at).toLocaleString() : '',
            Status: r.status,
        }));
        exportToCSV(`password_reset_queue_${new Date().toISOString().split('T')[0]}`, rows);
        showToast(`Exported ${rows.length} ticket(s) to CSV.`);
    };

    const getStatusBadge = (status: string) => {
        if (status === 'resolved') {
            return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full"><CheckCircle2 className="w-3 h-3" /> Resolved</span>;
        }
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full"><Clock className="w-3 h-3" /> Pending</span>;
    };

    const filteredRequests = requests.filter(req => {
        const matchesSearch = req.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
            req.email.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = filterStatus === 'All' || req.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    const tableCtrl = useTableControls<ForgotPasswordRequest>(filteredRequests, {
        initialPageSize: 10,
        initialSortKey: 'requested_at',
        initialSortDir: 'desc',
        getSortValue: (r, key) => {
            if (key === 'full_name') return r.full_name || '';
            if (key === 'email') return r.email || '';
            if (key === 'requested_at') return r.requested_at ? new Date(r.requested_at).getTime() : 0;
            if (key === 'status') return r.status;
            return '';
        },
    });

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

    const pendingCount = requests.filter(r => r.status === 'pending').length;
    const resolvedCount = requests.filter(r => r.status === 'resolved').length;
    const totalCount = requests.length;

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Mail className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Password Reset Queue
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Recovery Queue
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Manage and resolve intern account password recovery tickets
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
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                    </button>
                </div>
            </div>

            {/* 3 DORA-Style KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <KpiCard
                    title="Pending Tickets"
                    value={pendingCount}
                    trendText={pendingCount > 0 ? 'Needs action' : 'All clear'}
                    trendSubtext="awaiting password reset"
                    trendTone={pendingCount > 0 ? 'warning' : 'positive'}
                    active={filterStatus === 'pending'}
                    onClick={() => setFilterStatus(filterStatus === 'pending' ? 'All' : 'pending')}
                />
                <KpiCard
                    title="Resolved Tickets"
                    value={resolvedCount}
                    trendText="Completed"
                    trendSubtext="accounts recovered"
                    trendTone="positive"
                    active={filterStatus === 'resolved'}
                    onClick={() => setFilterStatus(filterStatus === 'resolved' ? 'All' : 'resolved')}
                />
                <KpiCard
                    title="Total Requests"
                    value={totalCount}
                    trendText="All history"
                    trendSubtext="recovery tickets"
                    trendTone="blue"
                    active={filterStatus === 'All'}
                    onClick={() => setFilterStatus('All')}
                />
            </div>

            {error && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-center gap-2.5 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4" /> {error}
                </div>
            )}

            {/* Executive Table Container */}
            <div className="exec-table-card ml-page-enter">
                <BulkActionBar
                    selectedCount={selectedRequests.length}
                    itemLabel="ticket(s)"
                    onClear={() => setSelectedRequests([])}
                    actions={[
                        { label: 'Bulk Resolve Pending', onClick: handleBulkResolve, tone: 'teal' },
                        {
                            label: 'Export Selected CSV',
                            onClick: () => handleExportCSV(filteredRequests.filter(r => selectedRequests.includes(r.id))),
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
                                {[
                                    { key: 'All', label: 'All Tickets', count: requests.length },
                                    {
                                        key: 'pending',
                                        label: 'Pending',
                                        count: requests.filter((r) => r.status === 'pending').length,
                                    },
                                    {
                                        key: 'resolved',
                                        label: 'Resolved',
                                        count: requests.filter((r) => r.status === 'resolved').length,
                                    },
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
                        searchPlaceholder="Search student or email..."
                    >
                        {filteredRequests.length === 0 ? (
                            <EmptyState
                                title="No password reset tickets found"
                                description="Pending and resolved account recovery requests from students will show up here."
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
                                    <th onClick={() => tableCtrl.toggleSort('full_name')} className="cursor-pointer select-none hover:text-teal-200">
                                        Student Requester <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('full_name')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('email')} className="cursor-pointer select-none hover:text-teal-200">
                                        Email Address <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('email')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('requested_at')} className="cursor-pointer select-none hover:text-teal-200">
                                        Requested Date <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('requested_at')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('status')} className="cursor-pointer select-none hover:text-teal-200">
                                        Ticket Status <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('status')}</span>
                                    </th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {tableCtrl.paginatedItems.map((req) => {
                                    const avatarStyle = getAvatarStyle(req.id);
                                    const initials = getInitials(req.full_name);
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
                                                            alt={req.full_name} 
                                                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 shadow-xs" 
                                                        />
                                                    ) : (
                                                        <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${avatarStyle}`}>
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-bold text-slate-900 leading-tight">{req.full_name}</p>
                                                        <p className="text-[10px] text-slate-400 font-mono">Ticket ID: #{req.id}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Email */}
                                            <td className="py-3.5 px-4 font-mono text-slate-700">
                                                <div className="flex items-center gap-2">
                                                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                                                    <span>{req.email}</span>
                                                </div>
                                            </td>

                                            {/* Requested Date */}
                                            <td className="py-3.5 px-4 font-mono text-slate-600">
                                                <div>{new Date(req.requested_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                                                <span className="text-[10px] font-sans text-slate-400">
                                                    {formatElapsed(req.requested_at)}
                                                </span>
                                            </td>

                                            {/* Status */}
                                            <td className="py-3.5 px-4">
                                                {getStatusBadge(req.status)}
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3.5 px-4 text-right">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <HistoryToggleButton
                                                        isOpen={isHistoryOpen}
                                                        onClick={() =>
                                                            setExpandedHistoryId(isHistoryOpen ? null : req.id)
                                                        }
                                                    />
                                                    {req.status === 'pending' ? (
                                                        <button 
                                                            onClick={() => {
                                                                setResolvingTicket(req);
                                                                setTempPassword('');
                                                            }}
                                                            className="inline-flex items-center gap-1 px-3 py-1 bg-[#0F766E] hover:bg-[#134E4A] text-white rounded-full text-[11px] font-semibold transition-all shadow-xs cursor-pointer"
                                                        >
                                                            <KeyRound className="w-3 h-3" />
                                                            <span>Reset &amp; Resolve</span>
                                                        </button>
                                                    ) : (
                                                        <span className="text-[11px] font-semibold text-slate-400 italic">Resolved</span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                        {isHistoryOpen && (
                                            <StudentHistoryExpandableRow
                                                colSpan={6}
                                                studentName={req.full_name}
                                                studentRef={req.email}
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
                    itemLabel="tickets"
                    onPageChange={tableCtrl.setPage}
                    onPageSizeChange={tableCtrl.setPageSize}
                />
            </div>

            {/* Set Temporary Password & Resolve Modal */}
            {resolvingTicket && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
                                    <KeyRound className="w-4.5 h-4.5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Reset Password &amp; Resolve</h3>
                                    <p className="text-xs text-slate-500">{resolvingTicket.full_name} ({resolvingTicket.email})</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setResolvingTicket(null)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-2 text-xs">
                            <label className="font-semibold text-slate-700 block">
                                New Temporary Password <span className="text-slate-400 font-normal">(optional — leave blank to only mark resolved)</span>
                            </label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={tempPassword}
                                    onChange={(e) => setTempPassword(e.target.value)}
                                    placeholder="e.g., ML-8kP4!x29 (min 6 chars)"
                                    className="flex-1 px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] font-mono outline-none focus:border-[#0F766E]"
                                />
                                <button
                                    type="button"
                                    onClick={generateTempPassword}
                                    className="px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-[#0F766E] border border-teal-200 font-semibold cursor-pointer whitespace-nowrap"
                                >
                                    Generate
                                </button>
                                {tempPassword && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            navigator.clipboard.writeText(tempPassword);
                                            showToast('Temporary password copied!');
                                        }}
                                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                                        title="Copy Password"
                                    >
                                        <Copy className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                                Setting a temporary password immediately updates the intern's account password in the database. Share it securely with the student.
                            </p>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setResolvingTicket(null)}
                                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isResolving || (tempPassword.trim().length > 0 && tempPassword.trim().length < 6)}
                                onClick={() => handleResolve(resolvingTicket.id, tempPassword)}
                                className="px-4 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#134E4A] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                            >
                                {isResolving
                                    ? 'Processing...'
                                    : tempPassword.trim().length >= 6
                                    ? 'Set Password & Resolve'
                                    : 'Mark Resolved Only'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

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
        </div>
    );
};

export default ManageForgotPassword;