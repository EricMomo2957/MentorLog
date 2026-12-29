import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Link2, Copy, Check, Mail, X, Send, ShieldCheck, Loader2, ExternalLink } from 'lucide-react';

interface SupervisorMagicLinkModalProps {
    isOpen: boolean;
    onClose: () => void;
    studentId?: number;
    studentName?: string;
    defaultSupervisorName?: string;
    defaultSupervisorEmail?: string;
}

export const SupervisorMagicLinkModal: React.FC<SupervisorMagicLinkModalProps> = ({
    isOpen,
    onClose,
    studentId,
    studentName,
    defaultSupervisorName = '',
    defaultSupervisorEmail = '',
}) => {
    const [supervisorName, setSupervisorName] = useState(defaultSupervisorName);
    const [supervisorEmail, setSupervisorEmail] = useState(defaultSupervisorEmail);
    const [expiresInDays, setExpiresInDays] = useState(7);
    const [submitting, setSubmitting] = useState(false);
    const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
    const [statusMsg, setStatusMsg] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [history, setHistory] = useState<any[]>([]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        setSupervisorName(defaultSupervisorName || '');
        setSupervisorEmail(defaultSupervisorEmail || '');
        setGeneratedUrl(null);
        setStatusMsg(null);
        const query = studentId ? `?studentId=${studentId}` : '';
        api.get(`/supervisor/links${query}`)
            .then((res) => setHistory(res.data?.data || []))
            .catch(() => {});
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, studentId, defaultSupervisorName, defaultSupervisorEmail, onClose]);

    if (!isOpen) return null;

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setStatusMsg(null);
        try {
            const res = await api.post('/supervisor/links', {
                studentId,
                supervisorName: supervisorName.trim(),
                supervisorEmail: supervisorEmail.trim(),
                expiresInDays,
                frontendOrigin: window.location.origin,
            });
            setGeneratedUrl(res.data?.signOffUrl || null);
            setStatusMsg(res.data?.message || 'Sign-off link created.');
            const query = studentId ? `?studentId=${studentId}` : '';
            const refreshed = await api.get(`/supervisor/links${query}`);
            setHistory(refreshed.data?.data || []);
        } catch (err: any) {
            setStatusMsg(err.response?.data?.message || 'Failed to generate link.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleCopy = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Fallback ignored
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div role="dialog" aria-modal="true" className="ml-modal-enter bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-teal-50 text-[#0F766E] border border-teal-200">
                            <Link2 className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">Supervisor Magic-Link Sign-Off</h3>
                            <p className="text-[11px] text-slate-500">
                                {studentName ? `For ${studentName}` : 'Zero-login digital sign-off for your Host Company Supervisor'}
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-200/70 text-slate-500">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200/80 text-xs text-teal-900 flex items-start gap-2">
                            <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                            <span>
                                Your Host Company Supervisor can review DTR hours &amp; weekly journals and sign from their phone <strong>without creating a MentorLog account</strong>.
                            </span>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Company Supervisor Name *</label>
                            <input
                                type="text"
                                required
                                value={supervisorName}
                                onChange={(e) => setSupervisorName(e.target.value)}
                                placeholder="e.g., Engr. Maria Santos"
                                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-300 focus:border-[#0F766E] outline-none"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Supervisor Email (Auto-Send Link)</label>
                                <div className="relative">
                                    <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="email"
                                        value={supervisorEmail}
                                        onChange={(e) => setSupervisorEmail(e.target.value)}
                                        placeholder="supervisor@company.com"
                                        className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl border border-slate-300 focus:border-[#0F766E] outline-none"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Valid For</label>
                                <select
                                    value={expiresInDays}
                                    onChange={(e) => setExpiresInDays(Number(e.target.value))}
                                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 focus:border-[#0F766E] outline-none bg-white"
                                >
                                    <option value={3}>3 Days</option>
                                    <option value={7}>7 Days</option>
                                    <option value={14}>14 Days</option>
                                </select>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={submitting || !supervisorName.trim()}
                            className="w-full py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                            {submitting ? 'Generating Secure Link...' : 'Generate & Send Magic Sign-Off Link'}
                        </button>
                    </form>

                    {generatedUrl && (
                        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                            <p className="text-xs font-bold text-emerald-800">{statusMsg}</p>
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    readOnly
                                    value={generatedUrl}
                                    className="flex-1 text-[11px] bg-white border border-emerald-300 rounded-lg px-2.5 py-2 text-slate-700 font-mono"
                                />
                                <button
                                    type="button"
                                    onClick={() => handleCopy(generatedUrl)}
                                    className="px-3 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-bold inline-flex items-center gap-1"
                                >
                                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copied ? 'Copied' : 'Copy'}
                                </button>
                                <a
                                    href={generatedUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-2 rounded-lg border border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-100"
                                    title="Open link preview"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            </div>
                        </div>
                    )}

                    {history.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-slate-200">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Recent Sign-Off Invitations</p>
                            <div className="space-y-2">
                                {history.slice(0, 4).map((item) => (
                                    <div key={item.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-800 truncate">{item.signed_by_name || item.supervisor_name}</p>
                                            <p className="text-[10px] text-slate-500">
                                                {item.status === 'Signed' && item.signed_at
                                                    ? `Signed on ${new Date(item.signed_at).toLocaleDateString()}`
                                                    : `Expires ${new Date(item.expires_at).toLocaleDateString()}`}
                                            </p>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                            item.status === 'Signed'
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : 'bg-amber-100 text-amber-700'
                                        }`}>
                                            {item.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
