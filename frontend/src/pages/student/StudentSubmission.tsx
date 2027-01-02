import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { getAdminSettings } from '../admin/AdminSettings';
import { getStudentSettings } from './StudentSettings';
import { playPortalChime } from '../../utils/soundEffects';
import { 
    UploadCloud, FileText, ShieldCheck, 
    X, CheckCircle2, AlertTriangle, 
    FileUp, Clock, AlertCircle, RefreshCw, Eye, Paperclip, ExternalLink
} from 'lucide-react';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter } from '../../components/admin/TablePaginationFooter';

interface SubmissionItem {
    id: number;
    student_id: number;
    student_name: string;
    document_type: string;
    file_path: string;
    status: 'pending' | 'approved' | 'rejected' | 'needs revision';
    submitted_at: string;
    feedback?: string;
    notes?: string;
    original_name?: string;
}

const CHECKLIST_REQUIREMENTS = [
    { type: 'Endorsement Letter', label: 'Dean / Practicum Endorsement Letter', required: true, desc: 'Official endorsement from college faculty' },
    { type: 'Memorandum of Agreement', label: 'MOA / Internship Contract', required: true, desc: 'Bipartite agreement between school and host company' },
    { type: 'Parent / Guardian Consent', label: 'Parent / Guardian Waiver & Consent', required: true, desc: 'Signed waiver permitting on-site OJT hours' },
    { type: 'Medical Clearance', label: 'Medical Clearance / Fit-to-Work', required: true, desc: 'Physician certificate or health clearance' },
    { type: 'Certificate of Registration', label: 'Certificate of Registration (COR)', required: true, desc: 'Study load validation proving enrolled OJT subject' },
    { type: 'Final Practicum Report', label: 'Final Practicum Narrative Portfolio', required: true, desc: 'Compiled comprehensive documentation of completed internship' },
    { type: 'Resume', label: 'Updated Resume / Curriculum Vitae', required: false, desc: 'Professional bio submitted to company' },
    { type: 'Other Clearance', label: 'Barangay / Police Clearance (Optional)', required: false, desc: 'Additional host company onboarding clearances' }
];

const SUBMISSION_DRAFT_KEY = 'mentorlog_draft_submission';

const StudentSubmission = () => {
    const [file, setFile] = useState<File | null>(null);
    const [docType, setDocType] = useState(() => {
        if (!getStudentSettings().autoSaveDrafts) return "Endorsement Letter";
        try {
            const saved = JSON.parse(localStorage.getItem(SUBMISSION_DRAFT_KEY) || '{}');
            return saved.docType || "Endorsement Letter";
        } catch {
            return "Endorsement Letter";
        }
    });
    const [notes, setNotes] = useState(() => {
        if (!getStudentSettings().autoSaveDrafts) return "";
        try {
            const saved = JSON.parse(localStorage.getItem(SUBMISSION_DRAFT_KEY) || '{}');
            return saved.notes || "";
        } catch {
            return "";
        }
    });
    const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');

    useEffect(() => {
        if (!getStudentSettings().autoSaveDrafts) {
            localStorage.removeItem(SUBMISSION_DRAFT_KEY);
            return;
        }
        if (notes.trim() || docType !== "Endorsement Letter") {
            localStorage.setItem(SUBMISSION_DRAFT_KEY, JSON.stringify({ docType, notes }));
        } else {
            localStorage.removeItem(SUBMISSION_DRAFT_KEY);
        }
    }, [docType, notes]);
    const [mySubmissions, setMySubmissions] = useState<SubmissionItem[]>([]);
    const [loadingSubmissions, setLoadingSubmissions] = useState(true);
    const [previewSubmission, setPreviewSubmission] = useState<SubmissionItem | null>(null);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);

    const getFullFileUrl = (filePath: string) => getAssetUrl(filePath) || '#';

    const isImageUrl = (url: string) => /\.(png|jpe?g|webp|gif)$/i.test(url.split('?')[0]);
    const isPdfUrl = (url: string) => /\.pdf$/i.test(url.split('?')[0]);

    const fetchMySubmissions = useCallback(async () => {
        try {
            setLoadingSubmissions(true);
            const res = await api.get('/documents/my-submissions');
            if (res.data?.success && Array.isArray(res.data.data)) {
                setMySubmissions(res.data.data);
            }
        } catch (err) {
            console.error("Fetch submissions error:", err);
        } finally {
            setLoadingSubmissions(false);
        }
    }, []);

    useEffect(() => {
        fetchMySubmissions();
    }, [fetchMySubmissions]);

    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => setToast(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!file) {
            setToast({ message: "Please select a document file to upload.", type: 'warning' });
            return;
        }

        const currentSettings = getAdminSettings();
        if (currentSettings.maintenanceMode) {
            setToast({ 
                message: currentSettings.maintenanceNotice || "System is under maintenance. Submissions restricted.", 
                type: 'warning' 
            });
            return;
        }

        setStatus('uploading');

        const userId = localStorage.getItem('userId') || '0'; 
        const userName = localStorage.getItem('userName') || 'OJT Intern';

        const formData = new FormData();
        formData.append('document', file);
        formData.append('student_id', userId); 
        formData.append('student_name', userName); 
        formData.append('document_type', docType);
        formData.append('notes', notes);

        try {
            const res = await api.post('/documents/submit', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (res.data?.success || res.status === 200 || res.status === 201) {
                setStatus('success');
                playPortalChime('success');
                localStorage.removeItem(SUBMISSION_DRAFT_KEY);
                setToast({ message: `"${docType}" uploaded to Document Vault successfully!`, type: 'success' });
                setFile(null);
                setNotes("");
                fetchMySubmissions();
                setTimeout(() => setStatus('idle'), 2500);
            }
        } catch (err: any) {
            console.error("Submission Error:", err);
            setStatus('error');
            setToast({ message: err.response?.data?.message || "Failed to submit document.", type: 'error' });
            setTimeout(() => setStatus('idle'), 4000);
        }
    };

    // Calculate Checklist Compliance
    const requiredItems = CHECKLIST_REQUIREMENTS.filter(r => r.required);
    const approvedTypes = new Set(
        mySubmissions
            .filter(s => s.status?.toLowerCase() === 'approved')
            .map(s => s.document_type)
    );
    const approvedRequiredCount = requiredItems.filter(r => approvedTypes.has(r.type)).length;
    const compliancePercent = Math.round((approvedRequiredCount / requiredItems.length) * 100);

    const tableCtrl = useTableControls<SubmissionItem>(mySubmissions, {
        initialPageSize: 10,
        initialSortKey: 'submitted_at',
        initialSortDir: 'desc',
        getSortValue: (s, key) => {
            if (key === 'document_type') return s.document_type || '';
            if (key === 'submitted_at') return s.submitted_at ? new Date(s.submitted_at).getTime() : 0;
            if (key === 'status') return s.status || '';
            return '';
        },
    });

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Toast System */}
            {toast && (
                <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 ${
                    toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 
                    toast.type === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-800' :
                    'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                    {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : 
                     toast.type === 'warning' ? <AlertTriangle className="w-4 h-4 text-amber-600" /> :
                     <AlertCircle className="w-4 h-4 text-rose-600" />}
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
                                OJT Document Submissions &amp; Vault
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Practicum Vault
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Upload required institutional documents, waivers, and track mentor verification approvals
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={fetchMySubmissions}
                        disabled={loadingSubmissions}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-4 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingSubmissions ? 'animate-spin text-[#0F766E]' : ''}`} />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            {/* Academic Checklist Compliance Progress Banner */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                            Academic Practicum Requirements Checklist
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Standard institutional documents mandated for official OJT credit validation
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="text-xs font-mono font-bold text-[#134E4A] bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
                            {approvedRequiredCount} of {requiredItems.length} Required Verified ({compliancePercent}%)
                        </span>
                    </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden border border-slate-200">
                    <div 
                        className={`h-full rounded-full transition-all duration-700 ${
                            compliancePercent === 100 ? 'bg-emerald-500' : 'bg-[#0F766E]'
                        }`}
                        style={{ width: `${compliancePercent}%` }}
                    ></div>
                </div>

                {/* Checklist Matrix Pills */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                    {CHECKLIST_REQUIREMENTS.map((req) => {
                        const existingSub = mySubmissions.find(s => s.document_type === req.type);
                        const isApproved = existingSub?.status?.toLowerCase() === 'approved';
                        const isPending = existingSub?.status?.toLowerCase() === 'pending';
                        const isRejected = existingSub?.status?.toLowerCase() === 'rejected' || existingSub?.status?.toLowerCase() === 'needs revision';

                        return (
                            <div 
                                key={req.type}
                                onClick={() => setDocType(req.type)}
                                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                                    docType === req.type ? 'ring-2 ring-[#0F766E] bg-teal-50/50 border-teal-300' :
                                    isApproved ? 'bg-emerald-50/50 border-emerald-200' :
                                    isRejected ? 'bg-rose-50/50 border-rose-200' :
                                    isPending ? 'bg-amber-50/50 border-amber-200' :
                                    'bg-slate-50/80 border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5">
                                        <p className="text-xs font-bold text-slate-900">{req.label}</p>
                                        {req.required && <span className="text-[9px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">Mandatory</span>}
                                    </div>
                                    <p className="text-[11px] text-slate-500 line-clamp-1">{req.desc}</p>
                                </div>

                                <div className="shrink-0 mt-0.5">
                                    {isApproved ? (
                                        <span title="Verified & Approved" className="flex items-center text-emerald-600">
                                            <CheckCircle2 className="w-4 h-4 fill-emerald-100 text-emerald-600" />
                                        </span>
                                    ) : isRejected ? (
                                        <span title="Needs Revision / Rejected" className="flex items-center text-rose-600">
                                            <AlertCircle className="w-4 h-4 text-rose-600" />
                                        </span>
                                    ) : isPending ? (
                                        <span title="Pending Mentor Review" className="flex items-center text-amber-600">
                                            <Clock className="w-4 h-4 text-amber-600" />
                                        </span>
                                    ) : (
                                        <span title="Not Yet Uploaded" className="text-[10px] font-bold text-slate-400 bg-white px-2 py-0.5 rounded border border-slate-200">
                                            Missing
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Split Screen: Upload Form + Document Vault */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Left: Upload Card */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4 h-fit sticky top-20">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                            <FileUp className="w-4 h-4 text-[#0F766E]" />
                            <h3 className="text-sm font-bold text-slate-900">Upload to Document Vault</h3>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 font-bold">PDF, DOCX, PNG (Max 10MB)</span>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                        {/* Selected Document Classification */}
                        <div className="space-y-1.5">
                            <label className="font-bold text-slate-700 block">Document Classification</label>
                            <select
                                value={docType}
                                onChange={(e) => setDocType(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500 focus:bg-white cursor-pointer"
                            >
                                {CHECKLIST_REQUIREMENTS.map(r => (
                                    <option key={r.type} value={r.type}>{r.label}</option>
                                ))}
                            </select>
                        </div>

                        {/* File Dropzone */}
                        <div className="space-y-1.5">
                            <label className="font-bold text-slate-700 block">Choose Document File</label>
                            {!file ? (
                                <label className="group relative flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-teal-200 rounded-xl bg-teal-50/20 hover:bg-teal-50/50 hover:border-[#0F766E] transition-all cursor-pointer">
                                    <div className="flex flex-col items-center justify-center space-y-2 text-center p-4">
                                        <div className="p-2.5 bg-white rounded-full border border-teal-200 group-hover:scale-105 transition-transform shadow-2xs">
                                            <UploadCloud className="w-5 h-5 text-[#0F766E]" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#134E4A]">Click or drag document to upload</p>
                                            <p className="text-[10px] text-[#0F766E]/70 mt-0.5">Scanned PDF or clean document format</p>
                                        </div>
                                    </div>
                                    <input 
                                        type="file" 
                                        className="hidden" 
                                        onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
                                    />
                                </label>
                            ) : (
                                <div className="p-3 bg-teal-50/80 border border-teal-200 rounded-xl flex items-center gap-3">
                                    <div className="w-9 h-9 bg-[#0F766E] rounded-lg flex items-center justify-center text-white font-bold shrink-0 shadow-2xs">
                                        <FileText className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-bold text-[#134E4A] truncate">{file.name}</p>
                                        <p className="text-[10px] text-[#0F766E] font-mono">
                                            {(file.size / 1024).toFixed(1)} KB • Ready to submit
                                        </p>
                                    </div>
                                    <button 
                                        type="button"
                                        onClick={() => setFile(null)}
                                        className="p-1 hover:bg-teal-200 rounded-md text-[#0F766E] transition-colors cursor-pointer"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Submission Remarks */}
                        <div className="space-y-1.5">
                            <label className="font-bold text-slate-700 block">Student Remarks / Notes (Optional)</label>
                            <textarea
                                rows={3}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Add notes for your advisor or company mentor (e.g. Signed by HR Director Ms. Garcia on Sept 8)..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-500 focus:bg-white outline-none resize-none"
                            />
                        </div>

                        <button 
                            type="submit"
                            disabled={!file || status === 'uploading'}
                            className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer ${
                                status === 'success' ? 'bg-emerald-600 text-white' : 
                                status === 'error' ? 'bg-rose-600 text-white' :
                                'ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white disabled:opacity-50'
                            }`}
                        >
                            {status === 'uploading' ? (
                                <span>Uploading Document...</span>
                            ) : status === 'success' ? (
                                <>
                                    <span>Uploaded to Vault!</span>
                                    <CheckCircle2 className="w-4 h-4" />
                                </>
                            ) : (
                                <>
                                    <span>Submit Document to Vault</span>
                                    <FileUp className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    </form>
                </div>

                {/* Right: Student Document Vault Executive Table */}
                <div className="lg:col-span-7 exec-table-card flex flex-col">
                    <div className="p-4 border-b border-slate-100 bg-white flex justify-between items-center">
                        <div>
                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                                My Vault Submissions &amp; Review Status
                            </h3>
                            <p className="text-[11px] text-slate-500">{mySubmissions.length} Total Submissions Recorded</p>
                        </div>
                    </div>

                    <div className="overflow-x-auto flex-1">
                        <table className="exec-table text-left text-xs">
                            <thead>
                                <tr>
                                    <th onClick={() => tableCtrl.toggleSort('document_type')} className="cursor-pointer select-none hover:text-teal-200">
                                        Document Details <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('document_type')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('submitted_at')} className="cursor-pointer select-none hover:text-teal-200">
                                        Submitted Date <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('submitted_at')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('status')} className="text-center cursor-pointer select-none hover:text-teal-200">
                                        Status <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('status')}</span>
                                    </th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-slate-700">
                                {tableCtrl.paginatedItems.length > 0 ? (
                                    tableCtrl.paginatedItems.map((sub) => {
                                        const isApproved = sub.status?.toLowerCase() === 'approved';
                                        const isRejected = sub.status?.toLowerCase() === 'rejected' || sub.status?.toLowerCase() === 'needs revision';

                                        return (
                                            <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors">
                                                <td className="py-3.5 px-4 max-w-[220px]">
                                                    <p className="font-bold text-slate-900 truncate">{sub.document_type}</p>
                                                    {sub.original_name && (
                                                        <p className="text-[10px] text-slate-500 font-mono flex items-center gap-1 mt-0.5 truncate">
                                                            <Paperclip className="w-3 h-3 text-slate-400" />
                                                            {sub.original_name}
                                                        </p>
                                                    )}
                                                    {sub.feedback && (
                                                        <div className="mt-1.5 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-0.5">
                                                            <span className="font-bold block text-[10px] uppercase text-amber-800">Mentor Remarks:</span>
                                                            <p className="italic">{sub.feedback}</p>
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="py-3.5 px-4 font-mono text-slate-600 text-[11px]">
                                                    {new Date(sub.submitted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                </td>

                                                <td className="py-3.5 px-4 text-center">
                                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold border rounded-full ${
                                                        isApproved ? 'bg-emerald-50 text-emerald-700 border-emerald-300' :
                                                        isRejected ? 'bg-rose-50 text-rose-700 border-rose-300' :
                                                        'bg-amber-50 text-amber-700 border-amber-300'
                                                    }`}>
                                                        {isApproved ? <CheckCircle2 className="w-3 h-3 text-emerald-600" /> :
                                                         isRejected ? <AlertCircle className="w-3 h-3 text-rose-600" /> :
                                                         <Clock className="w-3 h-3 text-amber-600" />}
                                                        {isApproved ? 'Approved' : isRejected ? 'Needs Revision' : 'Pending Review'}
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-4 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setPreviewSubmission(sub)}
                                                            className="p-1.5 px-2.5 text-[#0F766E] hover:bg-teal-50 border border-teal-200 rounded-full transition-colors inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" />
                                                            <span>Preview</span>
                                                        </button>
                                                        {isRejected && (
                                                            <button
                                                                onClick={() => {
                                                                    setDocType(sub.document_type);
                                                                    window.scrollTo({ top: 300, behavior: 'smooth' });
                                                                }}
                                                                className="p-1.5 text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                                                            >
                                                                <RefreshCw className="w-3 h-3" />
                                                                <span>Re-upload</span>
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={4} className="py-12 text-center text-slate-400 text-xs italic">
                                            No documents submitted to your vault yet. Select a requirement on the left to upload.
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
                        itemLabel="submissions"
                        onPageChange={tableCtrl.setPage}
                        onPageSizeChange={tableCtrl.setPageSize}
                    />
                </div>
            </div>

            {/* Inline Document Preview Modal */}
            {previewSubmission && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
                    onClick={() => setPreviewSubmission(null)}
                >
                    <div
                        className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full p-5 shadow-2xl space-y-4 max-h-[90vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">{previewSubmission.document_type}</h3>
                                <p className="text-xs text-slate-500">
                                    Submitted {new Date(previewSubmission.submitted_at).toLocaleDateString()}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <a
                                    href={getFullFileUrl(previewSubmission.file_path)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>Open Original</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setPreviewSubmission(null)}
                                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 min-h-[380px] bg-[#F6F8FB] rounded-xl border border-slate-200 overflow-hidden flex items-center justify-center">
                            {isImageUrl(previewSubmission.file_path) ? (
                                <img
                                    src={getFullFileUrl(previewSubmission.file_path)}
                                    alt={previewSubmission.document_type}
                                    className="max-h-[65vh] w-auto object-contain"
                                />
                            ) : isPdfUrl(previewSubmission.file_path) ? (
                                <iframe
                                    src={getFullFileUrl(previewSubmission.file_path)}
                                    title={previewSubmission.document_type}
                                    className="w-full h-[65vh] border-0"
                                />
                            ) : (
                                <div className="text-center p-8 space-y-2 text-xs text-slate-500">
                                    <FileText className="w-10 h-10 text-slate-300 mx-auto" />
                                    <p className="font-semibold text-slate-700">Inline preview is available for PDF &amp; image files.</p>
                                    <p>Click "Open Original" above to download or view this document.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentSubmission;