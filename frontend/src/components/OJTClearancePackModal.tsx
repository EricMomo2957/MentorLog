import React, { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import logoPhoto from '../assets/mentorlogOption.png';
import {
    X,
    Printer,
    Download,
    CheckCircle2,
    Clock,
    FileText,
    ShieldCheck,
    Award,
    Loader2,
    FolderCheck,
} from 'lucide-react';

interface OJTClearancePackModalProps {
    isOpen: boolean;
    onClose: () => void;
    studentId?: number | 'mine';
}

interface ClearanceData {
    student: any;
    totalHours: number;
    requiredHours: number;
    attendance: any[];
    journals: any[];
    evaluations: any[];
    documents: any[];
    supervisorSignOffs: any[];
    generatedAt: string;
}

export const OJTClearancePackModal: React.FC<OJTClearancePackModalProps> = ({
    isOpen,
    onClose,
    studentId = 'mine',
}) => {
    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [data, setData] = useState<ClearanceData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const printRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        setLoading(true);
        setError(null);
        const endpoint = studentId === 'mine' ? '/admin/clearance-pack/mine' : `/admin/clearance-pack/${studentId}`;
        api.get(endpoint)
            .then((res) => setData(res.data?.data || null))
            .catch((err) => setError(err.response?.data?.message || 'Failed to load clearance pack data.'))
            .finally(() => setLoading(false));
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, studentId, onClose]);

    if (!isOpen) return null;

    const handleDownloadPdf = async () => {
        if (!printRef.current || !data) return;
        setExporting(true);
        try {
            const html2pdfModule: any = await import('html2pdf.js');
            const html2pdf = html2pdfModule.default || html2pdfModule;
            const safeName = (data.student?.full_name || 'Intern').replace(/[^a-zA-Z0-9_-]/g, '_');
            await html2pdf()
                .set({
                    margin: [10, 10, 10, 10],
                    filename: `MentorLog_Clearance_Pack_${safeName}.pdf`,
                    image: { type: 'jpeg', quality: 0.96 },
                    html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
                    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                })
                .from(printRef.current)
                .save();
        } catch (err) {
            console.error('PDF export failed:', err);
        } finally {
            setExporting(false);
        }
    };

    const pct = data ? Math.min(100, Math.round((data.totalHours / Math.max(1, data.requiredHours)) * 100)) : 0;
    const latestSignOff = data?.supervisorSignOffs?.[0];
    const sigImg = latestSignOff?.signature_data || data?.student?.supervisor_signature || null;

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div role="dialog" aria-modal="true" className="ml-modal-enter bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
                {/* Modal Action Bar (hidden during print) */}
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50 print:hidden">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-teal-50 text-[#0F766E] border border-teal-200/70">
                            <FolderCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">Complete OJT Clearance Pack</h2>
                            <p className="text-[11px] text-slate-500">Compiled DTR, Weekly Journals, Compliance Vault &amp; Supervisor Sign-Off</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => window.print()}
                            disabled={!data || loading}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold disabled:opacity-50"
                        >
                            <Printer className="w-3.5 h-3.5" /> Print
                        </button>
                        <button
                            onClick={handleDownloadPdf}
                            disabled={!data || loading || exporting}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold disabled:opacity-50"
                        >
                            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                            {exporting ? 'Exporting PDF...' : 'Download PDF Pack'}
                        </button>
                        <button
                            onClick={onClose}
                            className="p-2 rounded-xl hover:bg-slate-200/70 text-slate-500"
                            aria-label="Close clearance pack"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Printable White Paper Body (always light & crisp even in Dark Mode) */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/70">
                    {loading ? (
                        <div className="py-20 flex flex-col items-center gap-3 text-slate-500">
                            <Loader2 className="w-8 h-8 animate-spin text-[#0F766E]" />
                            <p className="text-xs font-bold uppercase tracking-wider">Compiling Official OJT Clearance Pack...</p>
                        </div>
                    ) : error ? (
                        <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm text-center font-medium">
                            {error}
                        </div>
                    ) : data && (
                        <div
                            ref={printRef}
                            className="print-safe-paper max-w-[790px] mx-auto bg-white text-slate-900 border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm space-y-6"
                        >
                            {/* Official Header */}
                            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4 gap-4">
                                <div className="flex items-center gap-3">
                                    <img src={logoPhoto} alt="MentorLog" className="w-10 h-10 object-contain" />
                                    <div>
                                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal-800">
                                            Official On-the-Job Training Portfolio
                                        </p>
                                        <h1 className="text-xl font-black text-slate-900">OJT Clearance &amp; Accomplishment Pack</h1>
                                        <p className="text-xs text-slate-600">
                                            {data.student.school_name || 'Partner Academic Institution'} • Batch: {data.student.ojt_batch || 'Current Semester'}
                                        </p>
                                    </div>
                                </div>
                                <div className="text-right text-[11px] text-slate-600">
                                    <p className="font-bold text-slate-900">Generated</p>
                                    <p>{new Date(data.generatedAt).toLocaleDateString()}</p>
                                    <span className={`inline-block mt-1 px-2 py-0.5 rounded font-bold text-[10px] ${pct >= 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                                        {pct >= 100 ? 'CLEARED (100%)' : `IN PROGRESS (${pct}%)`}
                                    </span>
                                </div>
                            </div>

                            {/* Intern Profile Summary Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-200 rounded-lg p-3.5 bg-slate-50">
                                <div>
                                    <p className="text-[10px] uppercase font-bold text-slate-500">Intern Name</p>
                                    <p className="font-bold text-slate-900">{data.student.full_name}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase font-bold text-slate-500">Student ID</p>
                                    <p className="font-bold text-slate-900">{data.student.student_id || data.student.id_number || '--'}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase font-bold text-slate-500">Program / Course</p>
                                    <p className="font-bold text-slate-900">{data.student.course || '--'}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase font-bold text-slate-500">Verified Hours</p>
                                    <p className="font-extrabold text-teal-800">{data.totalHours} / {data.requiredHours} hrs</p>
                                </div>
                            </div>

                            {/* Section 1: Compliance Checklist */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5 border-b border-slate-200 pb-1">
                                    <ShieldCheck className="w-3.5 h-3.5 text-teal-700" /> 1. Academic Compliance Vault ({data.documents.length})
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                    {data.documents.length > 0 ? data.documents.map((doc) => (
                                        <div key={doc.id} className="flex items-center justify-between border border-slate-200 rounded px-3 py-1.5">
                                            <span className="font-semibold text-slate-800 truncate">{doc.document_type}</span>
                                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                                {doc.status}
                                            </span>
                                        </div>
                                    )) : (
                                        <p className="text-xs text-slate-500 col-span-2">No compliance documents uploaded yet.</p>
                                    )}
                                </div>
                            </div>

                            {/* Section 2: Attendance Ledger Summary */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5 border-b border-slate-200 pb-1">
                                    <Clock className="w-3.5 h-3.5 text-teal-700" /> 2. Verified Daily Time Record ({data.attendance.length} Entries)
                                </h3>
                                <table className="w-full text-[11px] border-collapse border border-slate-300">
                                    <thead>
                                        <tr className="bg-slate-100 text-slate-800">
                                            <th className="border border-slate-300 px-2 py-1 text-left">Date</th>
                                            <th className="border border-slate-300 px-2 py-1 text-left">Clock In</th>
                                            <th className="border border-slate-300 px-2 py-1 text-left">Clock Out</th>
                                            <th className="border border-slate-300 px-2 py-1 text-left">Status</th>
                                            <th className="border border-slate-300 px-2 py-1 text-right">Credit Hrs</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.attendance.slice(0, 35).map((log) => (
                                            <tr key={log.id}>
                                                <td className="border border-slate-300 px-2 py-1 font-semibold">{String(log.date).split('T')[0]}</td>
                                                <td className="border border-slate-300 px-2 py-1">{log.clock_in || '--'}</td>
                                                <td className="border border-slate-300 px-2 py-1">{log.clock_out || '--'}</td>
                                                <td className="border border-slate-300 px-2 py-1">{log.status}</td>
                                                <td className="border border-slate-300 px-2 py-1 text-right font-bold">{Number(log.total_hours || 0).toFixed(2)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-slate-100 font-extrabold">
                                            <td colSpan={4} className="border border-slate-300 px-2 py-1.5 text-right">TOTAL APPROVED HOURS</td>
                                            <td className="border border-slate-300 px-2 py-1.5 text-right">{data.totalHours.toFixed(2)} hrs</td>
                                        </tr>
                                    </tfoot>
                                </table>
                                {data.attendance.length > 35 && (
                                    <p className="text-[10px] text-slate-500">Showing first 35 entries in summary pack. Export full Form 48 DTR for complete daily breakdown.</p>
                                )}
                            </div>

                            {/* Section 3: Weekly Accomplishment Journals */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5 border-b border-slate-200 pb-1">
                                    <FileText className="w-3.5 h-3.5 text-teal-700" /> 3. Weekly Accomplishment Journals ({data.journals.length})
                                </h3>
                                {data.journals.length > 0 ? (
                                    <div className="space-y-2">
                                        {data.journals.map((j) => (
                                            <div key={j.id} className="border border-slate-200 rounded p-2.5 text-[11px] space-y-1">
                                                <div className="flex items-center justify-between font-bold">
                                                    <span>Week {j.week_number} ({String(j.start_date).split('T')[0]} to {String(j.end_date).split('T')[0]})</span>
                                                    <span className="text-teal-800">{j.status} • {Number(j.total_hours_rendered || 0).toFixed(1)}h</span>
                                                </div>
                                                <p className="text-slate-700 whitespace-pre-line">{j.tasks_completed}</p>
                                                {j.mentor_feedback && (
                                                    <p className="text-[10px] text-slate-600 italic">Mentor Remarks: {j.mentor_feedback}</p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-500">No weekly journals recorded yet.</p>
                                )}
                            </div>

                            {/* Section 4: Performance Evaluation & Official Sign-Off */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-300">
                                <div className="space-y-1 text-xs">
                                    <p className="font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1">
                                        <Award className="w-3.5 h-3.5 text-teal-700" /> Evaluation Summary
                                    </p>
                                    {data.evaluations.length > 0 ? (
                                        <p className="text-slate-700">
                                            Evaluations Recorded: <strong>{data.evaluations.length}</strong> • Latest Rating:{' '}
                                            <strong>{data.evaluations[0].overall_score || data.evaluations[0].total_score || 'Evaluated'}</strong>
                                        </p>
                                    ) : (
                                        <p className="text-slate-500">Pending final coordinator evaluation.</p>
                                    )}
                                    {latestSignOff?.remarks && (
                                        <p className="text-[11px] text-slate-600 mt-1">
                                            <strong>Supervisor Note:</strong> {latestSignOff.remarks}
                                        </p>
                                    )}
                                </div>

                                <div className="text-center space-y-1">
                                    <div className="h-16 flex items-end justify-center border-b border-slate-800 pb-1">
                                        {sigImg ? (
                                            <img src={sigImg} alt="Supervisor Signature" className="max-h-14 object-contain" />
                                        ) : (
                                            <span className="text-[10px] text-slate-400 italic">Pending Digital Signature</span>
                                        )}
                                    </div>
                                    <p className="text-xs font-extrabold text-slate-900">
                                        {latestSignOff?.signed_by_name || data.student.supervisor_name || 'Host Company Supervisor'}
                                    </p>
                                    <p className="text-[10px] text-slate-500">
                                        {latestSignOff?.signed_designation || data.student.supervisor_designation || 'Authorized OJT Signatory'}
                                    </p>
                                    {latestSignOff?.signed_at && (
                                        <p className="text-[10px] text-emerald-700 font-semibold inline-flex items-center gap-1">
                                            <CheckCircle2 className="w-3 h-3" /> Digitally verified {new Date(latestSignOff.signed_at).toLocaleDateString()}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default OJTClearancePackModal;
