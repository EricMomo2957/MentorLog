import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { getAdminSettings } from '../../pages/admin/AdminSettings';
import { Upload, Download, X, CheckCircle2, AlertCircle, FileSpreadsheet, Loader2 } from 'lucide-react';

interface BulkImportStudentsModalProps {
    isOpen: boolean;
    onClose: () => void;
    onImported: () => void;
}

interface ParsedStudentRow {
    full_name: string;
    email: string;
    student_id?: string;
    course?: string;
    year_level?: string;
    school_name?: string;
    ojt_hours_required?: number;
    ojt_batch?: string;
    supervisor_name?: string;
    supervisor_email?: string;
}

const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    result.push(current.trim());
    return result;
};

export const BulkImportStudentsModal: React.FC<BulkImportStudentsModalProps> = ({
    isOpen,
    onClose,
    onImported,
}) => {
    const settings = getAdminSettings();
    const [defaultBatch, setDefaultBatch] = useState(settings.defaultOjtBatch || '2nd Sem AY 2025-2026');
    const [defaultPassword, setDefaultPassword] = useState('MentorLog2026!');
    const [rows, setRows] = useState<ParsedStudentRow[]>([]);
    const [fileName, setFileName] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<{ createdCount: number; skippedCount: number; errors: string[] } | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleDownloadTemplate = () => {
        const csvContent = [
            'full_name,email,student_id,course,year_level,school_name,ojt_hours_required,supervisor_name,supervisor_email',
            'Juan Dela Cruz,juan.delacruz@university.edu,2022-00101,BS Information Technology,4th Year,State University,486,Engr. Maria Santos,maria.santos@company.com',
            'Ana Reyes,ana.reyes@university.edu,2022-00102,BS Criminology,4th Year,State University,540,Insp. Carlos Mendoza,carlos.m@agency.gov',
            'Mark Villanueva,mark.v@university.edu,2022-00103,BS Business Administration,4th Year,State University,400,Ms. Grace Lim,grace.lim@corp.com',
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mentorlog_intern_roster_template.csv';
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setFileName(file.name);
        setError(null);
        setResult(null);

        const reader = new FileReader();
        reader.onload = () => {
            try {
                const text = String(reader.result || '').replace(/\r/g, '');
                const lines = text.split('\n').filter((l) => l.trim().length > 0);
                if (lines.length < 2) {
                    setError('CSV file must contain a header row and at least one student row.');
                    setRows([]);
                    return;
                }

                const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
                const parsed: ParsedStudentRow[] = [];

                for (let i = 1; i < lines.length; i++) {
                    const cols = parseCsvLine(lines[i]);
                    const obj: Record<string, string> = {};
                    headers.forEach((h, idx) => {
                        obj[h] = cols[idx] || '';
                    });
                    const fullName = obj.full_name || obj.name || `${obj.first_name || ''} ${obj.last_name || ''}`.trim();
                    const email = obj.email || obj.email_address || '';
                    if (!fullName && !email) continue;

                    parsed.push({
                        full_name: fullName,
                        email,
                        student_id: obj.student_id || obj.id_number || undefined,
                        course: obj.course || obj.program || 'BS Information Technology',
                        year_level: obj.year_level || '4th Year',
                        school_name: obj.school_name || obj.school || undefined,
                        ojt_hours_required: Number(obj.ojt_hours_required || obj.required_hours) || undefined,
                        ojt_batch: obj.ojt_batch || obj.batch || undefined,
                        supervisor_name: obj.supervisor_name || undefined,
                        supervisor_email: obj.supervisor_email || undefined,
                    });
                }

                setRows(parsed);
            } catch {
                setError('Could not parse CSV file. Please download and follow the template format.');
            }
        };
        reader.readAsText(file);
    };

    const handleImport = async () => {
        if (rows.length === 0) return;
        setSubmitting(true);
        setError(null);
        try {
            const res = await api.post('/admin/students/bulk-import', {
                students: rows,
                defaultBatch,
                defaultPassword,
            });
            setResult({
                createdCount: res.data?.createdCount || 0,
                skippedCount: res.data?.skippedCount || 0,
                errors: res.data?.errors || [],
            });
            onImported();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Bulk import failed.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div role="dialog" aria-modal="true" className="ml-modal-enter bg-white border border-slate-200 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-teal-50 text-[#0F766E] border border-teal-200">
                            <FileSpreadsheet className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-extrabold text-slate-900">Bulk Import Intern Roster (CSV)</h3>
                            <p className="text-xs text-slate-500">Onboard an entire OJT class in seconds with auto course hour targets.</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-200/70 text-slate-500">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Assign Cohort / Batch</label>
                            <input
                                type="text"
                                value={defaultBatch}
                                onChange={(e) => setDefaultBatch(e.target.value)}
                                placeholder="e.g., 2nd Sem AY 2025-2026"
                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 focus:border-[#0F766E] outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Default Initial Password</label>
                            <input
                                type="text"
                                value={defaultPassword}
                                onChange={(e) => setDefaultPassword(e.target.value)}
                                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 focus:border-[#0F766E] outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-teal-50/70 border border-teal-200/80">
                        <div className="text-xs text-teal-900">
                            <p className="font-bold">Need the exact column format?</p>
                            <p className="text-[11px] text-teal-700">If `ojt_hours_required` is left blank, MentorLog applies your per-course hour preset automatically.</p>
                        </div>
                        <button
                            type="button"
                            onClick={handleDownloadTemplate}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-teal-300 text-[#0F766E] hover:bg-teal-50 text-xs font-bold"
                        >
                            <Download className="w-3.5 h-3.5" /> Download CSV Template
                        </button>
                    </div>

                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#0F766E] rounded-2xl p-6 cursor-pointer transition-colors bg-slate-50/60">
                        <Upload className="w-7 h-7 text-[#0F766E] mb-2" />
                        <span className="text-xs font-bold text-slate-800">
                            {fileName ? `Loaded: ${fileName}` : 'Click to upload your .CSV intern roster'}
                        </span>
                        <span className="text-[11px] text-slate-500 mt-1">Columns: full_name, email, student_id, course, ojt_hours_required</span>
                        <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
                    </label>

                    {error && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {result && (
                        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1.5">
                            <div className="flex items-center gap-2 font-bold">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                Imported {result.createdCount} intern{result.createdCount === 1 ? '' : 's'} ({result.skippedCount} skipped)
                            </div>
                            {result.errors.length > 0 && (
                                <ul className="list-disc pl-5 text-[11px] text-amber-800 space-y-0.5">
                                    {result.errors.map((errMsg, idx) => (
                                        <li key={idx}>{errMsg}</li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}

                    {rows.length > 0 && (
                        <div className="space-y-2">
                            <p className="text-xs font-bold text-slate-700">Preview ({rows.length} rows detected)</p>
                            <div className="max-h-44 overflow-auto border border-slate-200 rounded-xl">
                                <table className="w-full text-[11px] text-left">
                                    <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px]">
                                        <tr>
                                            <th className="px-3 py-2">Full Name</th>
                                            <th className="px-3 py-2">Email</th>
                                            <th className="px-3 py-2">Course</th>
                                            <th className="px-3 py-2">Req. Hrs</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.slice(0, 12).map((r, i) => (
                                            <tr key={i}>
                                                <td className="px-3 py-1.5 font-semibold text-slate-800">{r.full_name}</td>
                                                <td className="px-3 py-1.5 text-slate-600">{r.email}</td>
                                                <td className="px-3 py-1.5 text-slate-600">{r.course}</td>
                                                <td className="px-3 py-1.5 font-bold text-[#0F766E]">{r.ojt_hours_required || 'Auto'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>

                <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                        Close
                    </button>
                    <button
                        type="button"
                        disabled={submitting || rows.length === 0}
                        onClick={handleImport}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold disabled:opacity-50"
                    >
                        {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                        {submitting ? 'Importing...' : `Import ${rows.length} Intern${rows.length === 1 ? '' : 's'}`}
                    </button>
                </div>
            </div>
        </div>
    );
};
