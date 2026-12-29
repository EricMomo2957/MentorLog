import { Fragment, useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { exportToCSV } from '../../utils/exportCsv';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter, BulkActionBar } from '../../components/admin/TablePaginationFooter';
import { 
    FileText, CheckCircle2, XCircle, Clock, ExternalLink, 
    Edit2, Trash2, Download, X, ShieldCheck
} from 'lucide-react';
import { KpiCard, ModernBarChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { TableSkeleton, EmptyState } from '../../components/ui/UiFeedback';

interface Submission {
    id: number;
    student_id?: number;
    student_name: string;
    document_type: string;
    status: string;
    file_path: string;
    submitted_at: string;
    feedback?: string;
    notes?: string;
    original_name?: string;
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

const ManageSubmission = () => {
    const confirm = useConfirm();
    const [submissions, setSubmissions] = useState<Submission[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState<string>('All');
    const [filterDocType, setFilterDocType] = useState<string>('All');
    const [selectedSubmissions, setSelectedSubmissions] = useState<number[]>([]);
    const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);
    const [editingSub, setEditingSub] = useState<Submission | null>(null);
    const [reviewingSub, setReviewingSub] = useState<Submission | null>(null);
    const [reviewFeedback, setReviewFeedback] = useState('');
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    useEffect(() => {
        fetchSubmissions();
    }, []);

    const fetchSubmissions = async () => {
        setLoading(true);
        try {
            const res = await api.get('/documents/all');
            setSubmissions(Array.isArray(res.data) ? res.data : (res.data?.data || []));
        } catch (_err) { 
            console.error("Fetch Error");
        } finally {
            setLoading(false);
        }
    };

    const updateStatus = async (id: number, status: string, customFeedback?: string) => {
        try {
            await api.put(`/documents/update/${id}`, { status, feedback: customFeedback || "" });
            setReviewingSub(null);
            setReviewFeedback('');
            showToast(`Submission marked as ${status}.`);
            fetchSubmissions();
        } catch (_err) {
            showToast("Failed to update status", 'error');
        }
    };

    const handleBulkApproveSubmissions = async () => {
        if (selectedSubmissions.length === 0) return;
        try {
            await Promise.all(
                selectedSubmissions.map((id) =>
                    api.put(`/documents/update/${id}`, { status: 'approved', feedback: 'Approved in bulk by administrator' })
                )
            );
            showToast(`Approved ${selectedSubmissions.length} document(s).`);
            setSelectedSubmissions([]);
            fetchSubmissions();
        } catch {
            showToast('Bulk approval failed.', 'error');
        }
    };

    const handleExportSubmissions = () => {
        const list = selectedSubmissions.length > 0
            ? submissions.filter((s) => selectedSubmissions.includes(s.id))
            : filteredSubmissions;
        if (list.length === 0) {
            showToast('No submissions to export.', 'error');
            return;
        }
        exportToCSV(
            'MentorLog_Document_Submissions.csv',
            list.map((s) => ({
                'Ref ID': s.id,
                Student: s.student_name,
                'Document Type': s.document_type,
                Status: s.status,
                'Submitted At': new Date(s.submitted_at).toLocaleDateString('en-US'),
                Feedback: s.feedback || '',
            }))
        );
        showToast(`Exported ${list.length} submission(s) to CSV.`);
    };

    const handleEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingSub) return;
        try {
            const docType = (document.getElementById('edit_doc_type') as HTMLInputElement).value;
            await api.put(`/documents/edit/${editingSub.id}`, { document_type: docType });
            setEditingSub(null);
            showToast('Document category updated.');
            fetchSubmissions();
        } catch (_err) {
            showToast("Failed to update document", 'error');
        }
    };

    const getFileUrl = (filePath: string) => getAssetUrl(filePath) || '#';

    const deleteSubmission = async (id: number) => {
        const ok = await confirm({
            title: 'Delete document submission?',
            message: 'This will permanently delete the submission record and remove the uploaded physical file.',
            confirmLabel: 'Delete Permanently',
        });
        if (!ok) return;
        try {
            await api.delete(`/documents/delete/${id}`);
            setSubmissions(submissions.filter(sub => sub.id !== id));
            showToast('Submission deleted.');
        } catch (_err) {
            showToast("Delete failed", 'error');
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'approved': 
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full"><CheckCircle2 className="w-3 h-3" /> Approved</span>;
            case 'rejected': 
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-full"><XCircle className="w-3 h-3" /> Rejected</span>;
            default: 
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full"><Clock className="w-3 h-3" /> Pending</span>;
        }
    };

    const uniqueDocTypes = useMemo(
        () => Array.from(new Set(submissions.map((s) => s.document_type).filter(Boolean))),
        [submissions]
    );

    const filteredSubmissions = useMemo(
        () =>
            submissions.filter((sub) => {
                const matchesSearch =
                    sub.student_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    sub.document_type.toLowerCase().includes(searchTerm.toLowerCase());
                const matchesStatus = filterStatus === 'All' || sub.status === filterStatus;
                const matchesDocType = filterDocType === 'All' || sub.document_type === filterDocType;
                return matchesSearch && matchesStatus && matchesDocType;
            }),
        [submissions, searchTerm, filterStatus, filterDocType]
    );

    const tableCtrl = useTableControls({
        items: filteredSubmissions,
        sortAccessors: {
            student: (s) => s.student_name,
            type: (s) => s.document_type,
            date: (s) => new Date(s.submitted_at || 0).getTime(),
            status: (s) => s.status,
        },
    });

    const toggleSelectAll = () => {
        if (selectedSubmissions.length === filteredSubmissions.length) {
            setSelectedSubmissions([]);
        } else {
            setSelectedSubmissions(filteredSubmissions.map(s => s.id));
        }
    };

    const toggleSelectSub = (id: number) => {
        if (selectedSubmissions.includes(id)) {
            setSelectedSubmissions(prev => prev.filter(item => item !== id));
        } else {
            setSelectedSubmissions(prev => [...prev, id]);
        }
    };

    const pendingCount = submissions.filter(s => s.status.toLowerCase() === 'pending').length;
    const approvedCount = submissions.filter(s => s.status.toLowerCase() === 'approved').length;
    const rejectedCount = submissions.filter(s => s.status.toLowerCase() === 'rejected').length;
    const totalCount = submissions.length;
    const approvalRate = totalCount > 0 ? Math.round((approvedCount / totalCount) * 100) : 0;

    // Bar Graph: Submissions by Document Type
    const docTypeCounts: Record<string, number> = {};
    submissions.forEach(s => {
        const key = (s.document_type || 'Other').trim();
        const shortKey = key.length > 16 ? key.slice(0, 16) + '...' : key;
        docTypeCounts[shortKey] = (docTypeCounts[shortKey] || 0) + 1;
    });
    const docTypeBarData = Object.entries(docTypeCounts)
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

    const statusDonutData = [
        { name: 'Approved', value: approvedCount, color: '#2563EB' },
        { name: 'Pending', value: pendingCount, color: '#38BDF8' },
        { name: 'Rejected', value: rejectedCount, color: '#F59E0B' },
    ];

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
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <FileText className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                OJT Document Submissions
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Compliance Vault
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Verify and manage student intern compliance document submissions
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={handleExportSubmissions} 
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
                    title="Total Submissions"
                    value={totalCount}
                    trendText={`${approvalRate}%`}
                    trendSubtext="verified & approved"
                    trendTone="blue"
                    active={filterStatus === 'All'}
                    onClick={() => setFilterStatus('All')}
                />
                <KpiCard
                    title="Pending Verification"
                    value={pendingCount}
                    trendText={pendingCount > 0 ? 'Needs review' : 'All clear'}
                    trendSubtext="awaiting action"
                    trendTone={pendingCount > 0 ? 'warning' : 'positive'}
                    active={filterStatus === 'pending'}
                    onClick={() => setFilterStatus(filterStatus === 'pending' ? 'All' : 'pending')}
                />
                <KpiCard
                    title="Approved Documents"
                    value={approvedCount}
                    trendText="Compliant"
                    trendSubtext="cleared for OJT"
                    trendTone="positive"
                    active={filterStatus === 'approved'}
                    onClick={() => setFilterStatus(filterStatus === 'approved' ? 'All' : 'approved')}
                />
                <KpiCard
                    title="Rejected / Re-upload"
                    value={rejectedCount}
                    trendText={rejectedCount > 0 ? 'Action needed' : '0 rejected'}
                    trendSubtext="returned to intern"
                    trendTone={rejectedCount > 0 ? 'negative' : 'positive'}
                    active={filterStatus === 'rejected'}
                    onClick={() => setFilterStatus(filterStatus === 'rejected' ? 'All' : 'rejected')}
                />
            </div>

            {/* Analytics Row: Submissions by Document Type Bar Graph + Status Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <ModernBarChartCard
                    className="lg:col-span-8"
                    title="Submissions by Document Type"
                    subtitle="Breakdown of uploaded MOA, Waiver, Medical, and other compliance files"
                    data={docTypeBarData}
                    xKey="type"
                    series={[{ dataKey: 'count', name: 'Files', color: '#2563EB' }]}
                    barColors={['#2563EB', '#38BDF8', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899']}
                    height={210}
                    emptyText="No document submissions uploaded yet."
                />
                <DonutBreakdownCard
                    className="lg:col-span-4"
                    title="Verification Status"
                    subtitle="Compliance approval ratio"
                    data={statusDonutData}
                    centerLabel={totalCount}
                    centerCaption="Files"
                    height={175}
                />
            </div>

            <BulkActionBar
                selectedCount={selectedSubmissions.length}
                onClear={() => setSelectedSubmissions([])}
            >
                <button
                    type="button"
                    onClick={handleBulkApproveSubmissions}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold cursor-pointer"
                >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Bulk Approve</span>
                </button>
                <button
                    type="button"
                    onClick={handleExportSubmissions}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                    <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                    <span>Export Selected</span>
                </button>
            </BulkActionBar>

            {/* Executive Table Container */}
            <div className="exec-table-card ml-page-enter">
                {loading ? (
                    <TableSkeleton rows={6} cols={5} />
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                    { key: 'All', label: 'All Files', count: totalCount },
                                    { key: 'pending', label: 'Pending', count: pendingCount },
                                    { key: 'approved', label: 'Approved', count: approvedCount },
                                    { key: 'rejected', label: 'Rejected', count: rejectedCount },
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

                                {uniqueDocTypes.length > 0 && (
                                    <select
                                        value={filterDocType}
                                        onChange={(e) => setFilterDocType(e.target.value)}
                                        className="bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-slate-700 outline-none focus:border-[#0F766E] cursor-pointer"
                                    >
                                        <option value="All">All Doc Types</option>
                                        {uniqueDocTypes.map((dt) => (
                                            <option key={dt} value={dt}>
                                                {dt}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        }
                        searchValue={searchTerm}
                        onSearchChange={setSearchTerm}
                        searchPlaceholder="Search student or file..."
                    >
                        {filteredSubmissions.length === 0 ? (
                            <EmptyState
                                title="No submission records found"
                                description="Student MOA, Waiver, Medical, and compliance files will appear here once uploaded or when filters match."
                            />
                        ) : (
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th className="w-10 text-center">
                                        <input 
                                            type="checkbox"
                                            checked={selectedSubmissions.length === filteredSubmissions.length && filteredSubmissions.length > 0}
                                            onChange={toggleSelectAll}
                                            className="rounded border-teal-400/50 accent-teal-400 cursor-pointer"
                                        />
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('student')} className="cursor-pointer select-none">Student Contact {tableCtrl.getSortIndicator('student')}</th>
                                    <th onClick={() => tableCtrl.toggleSort('type')} className="cursor-pointer select-none">Document Type {tableCtrl.getSortIndicator('type')}</th>
                                    <th onClick={() => tableCtrl.toggleSort('date')} className="cursor-pointer select-none">Date Submitted {tableCtrl.getSortIndicator('date')}</th>
                                    <th onClick={() => tableCtrl.toggleSort('status')} className="cursor-pointer select-none">Review Status {tableCtrl.getSortIndicator('status')}</th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {tableCtrl.paginatedItems.map((sub) => {
                                    const avatarStyle = getAvatarStyle(sub.id);
                                    const initials = getInitials(sub.student_name);
                                    const isChecked = selectedSubmissions.includes(sub.id);
                                    const isHistoryOpen = expandedHistoryId === sub.id;

                                    return (
                                        <Fragment key={sub.id}>
                                        <tr className={`transition-colors ${isChecked ? 'bg-teal-50/50' : ''}`}>
                                            <td className="py-3.5 px-4 text-center">
                                                <input 
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelectSub(sub.id)}
                                                    className="rounded border-slate-300 accent-teal-700 cursor-pointer"
                                                />
                                            </td>
                                            
                                            {/* Student Column with Photo or Pastel Initial Avatar */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3">
                                                    {sub.profile_pic ? (
                                                        <img 
                                                            src={getFullPicUrl(sub.profile_pic)} 
                                                            alt={sub.student_name} 
                                                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 shadow-xs" 
                                                        />
                                                    ) : (
                                                        <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${avatarStyle}`}>
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-bold text-slate-900 leading-tight">{sub.student_name}</p>
                                                        <p className="text-[10px] text-slate-400 font-mono">Ref ID: #{sub.id}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Document Type */}
                                            <td className="py-3.5 px-4 font-semibold text-slate-900">
                                                <div className="flex items-center gap-2">
                                                    <FileText className="w-4 h-4 text-[#0F766E] shrink-0" />
                                                    <span>{sub.document_type}</span>
                                                </div>
                                            </td>

                                            {/* Submitted At */}
                                            <td className="py-3.5 px-4 font-mono text-slate-600">
                                                {new Date(sub.submitted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </td>

                                            {/* Status */}
                                            <td className="py-3.5 px-4">
                                                {getStatusBadge(sub.status)}
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3.5 px-4 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <HistoryToggleButton
                                                        isOpen={isHistoryOpen}
                                                        onClick={() =>
                                                            setExpandedHistoryId(isHistoryOpen ? null : sub.id)
                                                        }
                                                    />
                                                    <button 
                                                        onClick={() => window.open(getFileUrl(sub.file_path), '_blank')}
                                                        className="p-1.5 text-slate-400 hover:text-[#0F766E] hover:bg-slate-100 rounded-md transition-all"
                                                        title="View File"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" />
                                                    </button>

                                                    <button 
                                                        onClick={() => {
                                                            setReviewingSub(sub);
                                                            setReviewFeedback(sub.feedback || '');
                                                        }}
                                                        className="p-1.5 text-[#0F766E] hover:bg-blue-50 rounded-md transition-all font-bold text-[11px] inline-flex items-center gap-1"
                                                        title="Review Document & Leave Feedback"
                                                    >
                                                        <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                                                        <span>Review</span>
                                                    </button>

                                                    <button 
                                                        onClick={() => setEditingSub(sub)}
                                                        className="p-1.5 text-slate-400 hover:text-[#0F766E] hover:bg-slate-100 rounded-md transition-all"
                                                        title="Edit Category"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button 
                                                        onClick={() => deleteSubmission(sub.id)}
                                                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all"
                                                        title="Delete Submission"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        {isHistoryOpen && (
                                            <StudentHistoryExpandableRow
                                                colSpan={6}
                                                userId={sub.student_id}
                                                studentName={sub.student_name}
                                                studentRef={`Ref #${sub.id}`}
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
                    itemLabel="submissions"
                    onPageChange={tableCtrl.setPage}
                    onPageSizeChange={tableCtrl.setPageSize}
                />
            </div>

            {/* Mentor Review & Verification Modal with Inline File Preview */}
            {reviewingSub && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white border border-slate-200 w-full max-w-2xl rounded-2xl p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-150">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <div>
                                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                    <ShieldCheck className="w-5 h-5 text-[#0F766E]" />
                                    Review OJT Document Submission
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Submitted by <strong className="text-slate-700">{reviewingSub.student_name}</strong>
                                </p>
                            </div>
                            <button onClick={() => setReviewingSub(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Document File Info & Inline Preview */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3 text-xs">
                            <div className="flex justify-between items-start gap-2">
                                <div>
                                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Document Classification</span>
                                    <p className="font-bold text-slate-900 text-sm mt-0.5">{reviewingSub.document_type}</p>
                                </div>
                                <a
                                    href={getFileUrl(reviewingSub.file_path)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bg-[#0F766E] hover:bg-[#134E4A] text-white font-bold text-xs px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 shadow-2xs"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>Open Full Tab</span>
                                </a>
                            </div>

                            {reviewingSub.file_path && (
                                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                                    {/\.(png|jpe?g|webp|gif)$/i.test(reviewingSub.file_path) ? (
                                        <img
                                            src={getFileUrl(reviewingSub.file_path)}
                                            alt={reviewingSub.document_type}
                                            className="w-full max-h-64 object-contain bg-slate-50"
                                        />
                                    ) : /\.pdf$/i.test(reviewingSub.file_path) ? (
                                        <iframe
                                            src={getFileUrl(reviewingSub.file_path)}
                                            title="Document Preview"
                                            className="w-full h-64 bg-white"
                                        />
                                    ) : (
                                        <div className="p-4 text-center text-[11px] text-slate-500">
                                            Inline preview unavailable for this file format — click <strong>Open Full Tab</strong> to view.
                                        </div>
                                    )}
                                </div>
                            )}

                            {reviewingSub.notes && (
                                <div className="pt-2 border-t border-slate-200">
                                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Student Submission Notes:</span>
                                    <p className="text-slate-700 italic mt-0.5">"{reviewingSub.notes}"</p>
                                </div>
                            )}
                        </div>

                        {/* Mentor Feedback & Remarks Input */}
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700 block">
                                Mentor Verification Feedback / Rejection Reason
                            </label>
                            <textarea
                                rows={3}
                                value={reviewFeedback}
                                onChange={(e) => setReviewFeedback(e.target.value)}
                                placeholder="Enter specific feedback for the intern (e.g. Approved. Or: Missing parent signature on page 2, please re-upload)..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-500 focus:bg-white outline-none resize-none"
                            />
                        </div>

                        {/* Modal Action Buttons */}
                        <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => updateStatus(reviewingSub.id, 'rejected', reviewFeedback)}
                                className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <XCircle className="w-4 h-4" />
                                <span>Reject / Request Revision</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => updateStatus(reviewingSub.id, 'approved', reviewFeedback)}
                                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Approve Document</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Clean Edit Modal */}
            {editingSub && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <h3 className="text-base font-bold text-slate-900">Modify Submission Category</h3>
                            <button onClick={() => setEditingSub(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        
                        <form onSubmit={handleEdit} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Student Name</label>
                                <input 
                                    type="text" 
                                    disabled 
                                    className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-600 font-semibold"
                                    value={editingSub.student_name} 
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Document Type / Category</label>
                                <input 
                                    type="text" 
                                    required 
                                    id="edit_doc_type"
                                    defaultValue={editingSub.document_type}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                                <button 
                                    type="button" 
                                    onClick={() => setEditingSub(null)} 
                                    className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 font-semibold text-xs hover:bg-slate-200 transition-all"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    className="px-4 py-2 bg-[#0F766E] rounded-lg text-white font-semibold text-xs hover:bg-[#134E4A] transition-all shadow-xs"
                                >
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageSubmission;