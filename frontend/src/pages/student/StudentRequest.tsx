import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { getAdminSettings } from '../admin/AdminSettings';
import { getStudentSettings } from './StudentSettings';
import { playPortalChime } from '../../utils/soundEffects';
import { 
    CheckCircle2, Clock, XCircle, AlertCircle, 
    Plus, RefreshCw 
} from 'lucide-react';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter } from '../../components/admin/TablePaginationFooter';

interface ServiceRequest {
    id: number;
    subject: string;
    message: string;
    urgency: string;
    status: 'Pending' | 'Processing' | 'Accepted' | 'Rejected';
    created_at: string;
}

const REQUEST_DRAFT_KEY = 'mentorlog_draft_request';

const StudentRequest = () => {
    const [subject, setSubject] = useState(() => {
        if (!getStudentSettings().autoSaveDrafts) return '';
        try {
            return JSON.parse(localStorage.getItem(REQUEST_DRAFT_KEY) || '{}').subject || '';
        } catch {
            return '';
        }
    });
    const [message, setMessage] = useState(() => {
        if (!getStudentSettings().autoSaveDrafts) return '';
        try {
            return JSON.parse(localStorage.getItem(REQUEST_DRAFT_KEY) || '{}').message || '';
        } catch {
            return '';
        }
    });
    const [urgency, setUrgency] = useState(() => {
        if (!getStudentSettings().autoSaveDrafts) return 'Normal';
        try {
            return JSON.parse(localStorage.getItem(REQUEST_DRAFT_KEY) || '{}').urgency || 'Normal';
        } catch {
            return 'Normal';
        }
    });
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!getStudentSettings().autoSaveDrafts) {
            localStorage.removeItem(REQUEST_DRAFT_KEY);
            return;
        }
        if (subject.trim() || message.trim()) {
            localStorage.setItem(REQUEST_DRAFT_KEY, JSON.stringify({ subject, message, urgency }));
        } else {
            localStorage.removeItem(REQUEST_DRAFT_KEY);
        }
    }, [subject, message, urgency]);
    const [myRequests, setMyRequests] = useState<ServiceRequest[]>([]);
    const [fetching, setFetching] = useState(false);
    const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Processing' | 'Accepted' | 'Rejected'>('All');
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => setToast(null), 3000);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    const fetchMyRequests = useCallback(async () => {
        setFetching(true);
        try {
            const response = await api.get('/requests/my-requests');
            const data = response.data;
            if (data.success) {
                setMyRequests(data.data);
            }
        } catch (error) {
            console.error("Failed to sync status history.");
        } finally {
            setFetching(false);
        }
    }, []);

    useEffect(() => {
        fetchMyRequests();
    }, [fetchMyRequests]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const currentSettings = getAdminSettings();
        if (currentSettings.maintenanceMode) {
            setToast({
                message: currentSettings.maintenanceNotice || "System is under maintenance. Request submissions are temporarily restricted.",
                type: 'error'
            });
            return;
        }

        if (!subject || !message) {
            setToast({ message: "All fields are required.", type: 'error' });
            return;
        }

        setLoading(true);
        try {
            const response = await api.post('/requests/submit', {
                subject,
                message,
                urgency
            });

            const data = response.data;

            if (data.success) {
                playPortalChime('success');
                localStorage.removeItem(REQUEST_DRAFT_KEY);
                setToast({ message: "Request filed successfully.", type: 'success' });
                setSubject('');
                setMessage('');
                setUrgency('Normal');
                fetchMyRequests(); 
            } else {
                setToast({ message: data.message || "Submission failed.", type: 'error' });
            }
        } catch (error: any) {
            setToast({ message: error.response?.data?.message || "Connection error.", type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const getStatusBadge = (status: string) => {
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

    const filteredRequests = myRequests.filter((r) => statusFilter === 'All' || r.status === statusFilter);

    const tableCtrl = useTableControls<ServiceRequest>(filteredRequests, {
        initialPageSize: 10,
        initialSortKey: 'created_at',
        initialSortDir: 'desc',
        getSortValue: (r, key) => {
            if (key === 'subject') return r.subject || '';
            if (key === 'urgency') return r.urgency === 'Immediate Attention' ? 3 : r.urgency === 'Urgent' ? 2 : 1;
            if (key === 'created_at') return r.created_at ? new Date(r.created_at).getTime() : 0;
            if (key === 'status') return r.status;
            return '';
        },
    });

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Toast System */}
            {toast && (
                <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 ${
                    toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                    {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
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
                                Service Requests &amp; Applications
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Paperwork Desk
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Submit document applications, schedule adjustments, or endorsement requests
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={fetchMyRequests}
                        disabled={fetching}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-4 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${fetching ? 'animate-spin text-[#0F766E]' : ''}`} />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            {/* Main Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Left Submission Form */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4 h-fit sticky top-20">
                    <div className="border-b border-slate-100 pb-3">
                        <h2 className="text-base font-bold text-slate-900">File New Request</h2>
                        <p className="text-[11px] text-slate-500">Fill in subject and urgency priority to lodge request</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-600">Request Subject</label>
                            <input 
                                type="text" 
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                placeholder="e.g. Endorsement Letter Copy"
                                required
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-600">Urgency Priority</label>
                            <select 
                                value={urgency}
                                onChange={(e) => setUrgency(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white cursor-pointer"
                            >
                                <option value="Normal">Normal</option>
                                <option value="Urgent">Urgent</option>
                                <option value="Immediate Attention">Immediate Attention</option>
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-600">Detailed Reason</label>
                            <textarea 
                                rows={4}
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white resize-none"
                                placeholder="Describe reason for request..."
                                required
                            />
                        </div>

                        <button 
                            type="submit" 
                            disabled={loading}
                            className="w-full ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold text-xs py-2.5 rounded-lg transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            <span>{loading ? 'Submitting...' : 'Submit Request'}</span>
                        </button>
                    </form>
                </div>

                {/* Right History Executive Table */}
                <div className="lg:col-span-7 exec-table-card flex flex-col">
                    <div className="p-4 border-b border-slate-100 bg-white flex flex-wrap justify-between items-center gap-2">
                        <div>
                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">My Service Request History</h3>
                            <span className="text-[11px] font-mono text-slate-500">{filteredRequests.length} Requests</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                            {(['All', 'Pending', 'Processing', 'Accepted', 'Rejected'] as const).map((st) => (
                                <button
                                    key={st}
                                    type="button"
                                    onClick={() => setStatusFilter(st)}
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
                                        statusFilter === st
                                            ? 'bg-[#0F766E] text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                >
                                    {st}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="overflow-x-auto flex-1">
                        <table className="exec-table text-left text-xs">
                            <thead>
                                <tr>
                                    <th onClick={() => tableCtrl.toggleSort('subject')} className="cursor-pointer select-none hover:text-teal-200">
                                        Subject &amp; Reason <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('subject')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('urgency')} className="cursor-pointer select-none hover:text-teal-200">
                                        Priority <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('urgency')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('created_at')} className="cursor-pointer select-none hover:text-teal-200">
                                        Filed Date <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('created_at')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('status')} className="text-right cursor-pointer select-none hover:text-teal-200">
                                        Status <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('status')}</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="text-slate-700">
                                {tableCtrl.paginatedItems.length > 0 ? (
                                    tableCtrl.paginatedItems.map((req) => (
                                        <tr key={req.id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="py-3.5 px-4 max-w-xs">
                                                <p className="font-bold text-slate-900 leading-snug">{req.subject}</p>
                                                <p className="text-slate-500 text-[11px] line-clamp-1 mt-0.5">"{req.message}"</p>
                                            </td>

                                            <td className="py-3.5 px-4">
                                                <span className={`inline-block px-2 py-0.5 text-[10px] font-semibold border rounded-full ${
                                                    req.urgency === 'Immediate Attention' ? 'text-rose-700 bg-rose-50 border-rose-200' :
                                                    req.urgency === 'Urgent' ? 'text-amber-700 bg-amber-50 border-amber-200' :
                                                    'text-slate-600 bg-slate-100 border-slate-200'
                                                }`}>
                                                    {req.urgency}
                                                </span>
                                            </td>

                                            <td className="py-3.5 px-4 font-mono text-slate-600">
                                                {new Date(req.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </td>

                                            <td className="py-3.5 px-4 text-right">
                                                {getStatusBadge(req.status)}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={4} className="py-12 text-center text-slate-400 text-xs italic">
                                            No request history entries found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <TablePaginationFooter
                        page={tableCtrl.page}
                        totalPages={tableCtrl.totalPages}
                        pageSize={tableCtrl.pageSize}
                        totalItems={tableCtrl.totalItems}
                        startIndex={tableCtrl.startIndex}
                        endIndex={tableCtrl.endIndex}
                        itemLabel="requests"
                        onPageChange={tableCtrl.setPage}
                        onPageSizeChange={tableCtrl.setPageSize}
                    />
                </div>
            </div>
        </div>
    );
};

export default StudentRequest;