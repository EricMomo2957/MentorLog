import { Fragment, useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { 
    Mail, RefreshCw, CheckCircle2, Clock, 
    AlertCircle, Download, ChevronLeft, ChevronRight
} from 'lucide-react';
import { KpiCard } from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';

interface ForgotPasswordRequest {
    id: number;
    full_name: string;
    email: string;
    requested_at: string;
    status: 'pending' | 'resolved';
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

    const handleResolve = async (id: number) => {
        try {
            await api.put(`/auth/resolve-password/${id}`);
            setRequests(prev => 
                prev.map(req => req.id === id ? { ...req, status: 'resolved' } : req)
            );
        } catch {
            alert("Failed to mark as resolved.");
        }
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
            <div className="exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                        onClick={() => alert("Exporting password reset logs...")} 
                        className="bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Tickets</span>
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
            <div className="exec-table-card">
                {loading ? (
                    <div className="py-20 text-center text-slate-400 text-xs font-medium animate-pulse">
                        Synchronizing security tickets...
                    </div>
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
                            <div className="py-16 text-center text-slate-500 text-xs font-medium">
                                No password reset tickets found.
                            </div>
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
                                    <th>Student Requester ↕</th>
                                    <th>Email Address ↕</th>
                                    <th>Requested Date ↕</th>
                                    <th>Ticket Status ↕</th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {filteredRequests.map((req) => {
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
                                                {new Date(req.requested_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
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
                                                            onClick={() => handleResolve(req.id)}
                                                            className="px-3 py-1 bg-[#0F766E] hover:bg-[#134E4A] text-white rounded-full text-[11px] font-semibold transition-all shadow-xs cursor-pointer"
                                                        >
                                                            Mark Resolved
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
                <div className="exec-table-footer flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                        <span>Displaying</span>
                        <select className="bg-white border border-slate-200 rounded-full px-2.5 py-1 text-xs text-slate-700 outline-none">
                            <option value="10">10</option>
                            <option value="20">20</option>
                            <option value="50">50</option>
                        </select>
                        <span>out of {filteredRequests.length} tickets</span>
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

export default ManageForgotPassword;