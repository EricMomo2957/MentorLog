import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api';
import logoPhoto from '../assets/mentorlogOption.png';
import {
    CheckCircle2,
    Clock,
    FileText,
    ShieldCheck,
    Star,
    RotateCcw,
    AlertTriangle,
    User,
    GraduationCap,
    Building2,
    PenTool,
    Loader2,
} from 'lucide-react';

interface VerificationPayload {
    link: {
        id: number;
        status: string;
        scope: string;
        supervisor_name?: string;
        supervisor_email?: string;
        signed_by_name?: string;
        signed_designation?: string;
        remarks?: string;
        evaluation_rating?: number;
        signed_at?: string;
        expires_at?: string;
    };
    student: {
        id: number;
        full_name: string;
        student_id?: string;
        course?: string;
        school_name?: string;
        ojt_batch?: string;
        supervisor_name?: string;
        supervisor_designation?: string;
        supervisor_department?: string;
    };
    totalHours: number;
    requiredHours: number;
    recentAttendance: Array<{
        id: number;
        date: string;
        clock_in: string;
        clock_out: string | null;
        status: string;
        total_hours: number;
    }>;
    recentJournals: Array<{
        id: number;
        week_number: number;
        start_date: string;
        end_date: string;
        total_hours_rendered: number;
        tasks_completed: string;
        status: string;
    }>;
}

const SupervisorSignOff: React.FC = () => {
    const { token } = useParams<{ token: string }>();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [payload, setPayload] = useState<VerificationPayload | null>(null);

    const [signedByName, setSignedByName] = useState('');
    const [signedDesignation, setSignedDesignation] = useState('');
    const [remarks, setRemarks] = useState('');
    const [rating, setRating] = useState<number>(5);
    const [approveJournals, setApproveJournals] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [submitSuccess, setSubmitSuccess] = useState(false);

    // Signature Canvas
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [hasSigned, setHasSigned] = useState(false);

    useEffect(() => {
        if (!token) {
            setError('Missing verification token.');
            setLoading(false);
            return;
        }
        api.get(`/supervisor/verify/${token}`)
            .then((res) => {
                const data: VerificationPayload = res.data?.data;
                setPayload(data);
                setSignedByName(data.link.supervisor_name || data.student.supervisor_name || '');
                setSignedDesignation(data.student.supervisor_designation || 'Host Company Supervisor');
            })
            .catch((err) => {
                setError(err.response?.data?.message || 'Unable to verify this sign-off link.');
            })
            .finally(() => setLoading(false));
    }, [token]);

    const getCanvasPoint = (e: React.MouseEvent | React.TouchEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        if ('touches' in e && e.touches.length > 0) {
            return {
                x: (e.touches[0].clientX - rect.left) * scaleX,
                y: (e.touches[0].clientY - rect.top) * scaleY,
            };
        }
        const me = e as React.MouseEvent;
        return {
            x: (me.clientX - rect.left) * scaleX,
            y: (me.clientY - rect.top) * scaleY,
        };
    };

    const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
        const ctx = canvasRef.current?.getContext('2d');
        if (!ctx) return;
        const pt = getCanvasPoint(e);
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#0f172a';
        setIsDrawing(true);
        setHasSigned(true);
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
        if (!isDrawing) return;
        const ctx = canvasRef.current?.getContext('2d');
        if (!ctx) return;
        const pt = getCanvasPoint(e);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
    };

    const stopDraw = () => {
        setIsDrawing(false);
    };

    const clearSignature = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        setHasSigned(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!token || !signedByName.trim() || !hasSigned || !canvasRef.current) return;
        setSubmitting(true);
        setError(null);
        try {
            const signatureData = canvasRef.current.toDataURL('image/png');
            await api.post(`/supervisor/sign/${token}`, {
                signedByName: signedByName.trim(),
                signedDesignation: signedDesignation.trim(),
                signatureData,
                remarks: remarks.trim(),
                evaluationRating: rating,
                approvePendingJournals: approveJournals,
            });
            setSubmitSuccess(true);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Could not submit signature. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-8 flex flex-col items-center gap-3 shadow-sm">
                    <Loader2 className="w-8 h-8 text-[#0F766E] animate-spin" />
                    <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Verifying Secure Link...</p>
                </div>
            </div>
        );
    }

    if (error && !payload) {
        return (
            <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-5">
                <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-7 text-center shadow-sm space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                        <AlertTriangle className="w-6 h-6" />
                    </div>
                    <h1 className="text-lg font-extrabold text-slate-900">Sign-Off Link Unavailable</h1>
                    <p className="text-sm text-slate-600">{error}</p>
                </div>
            </div>
        );
    }

    const alreadySigned = payload?.link.status === 'Signed' || submitSuccess;
    const progressPct = payload
        ? Math.min(100, Math.round((payload.totalHours / Math.max(1, payload.requiredHours)) * 100))
        : 0;

    return (
        <div className="min-h-screen bg-[#F6F8FB] text-slate-800 py-8 px-4 sm:px-6">
            <div className="ml-page-enter max-w-3xl mx-auto space-y-6">
                {/* Brand Header */}
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200/70 flex items-center justify-center">
                            <img src={logoPhoto} alt="MentorLog" className="w-6 h-6 object-contain" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-black tracking-tight text-[#0F766E]">MENTOR<span className="text-slate-900">LOG</span></span>
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-[#0F766E] border border-teal-200">
                                    Supervisor Sign-Off
                                </span>
                            </div>
                            <p className="text-xs text-slate-500">Zero-Login Host Company OJT Verification Portal</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl self-start sm:self-center">
                        <ShieldCheck className="w-4 h-4" />
                        Verified Secure Link
                    </div>
                </div>

                {alreadySigned ? (
                    <div className="bg-white border border-emerald-200 rounded-2xl p-8 text-center shadow-sm space-y-4">
                        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                            <CheckCircle2 className="w-8 h-8" />
                        </div>
                        <h2 className="text-xl font-extrabold text-slate-900">OJT Record Officially Signed Off</h2>
                        <p className="text-sm text-slate-600 max-w-md mx-auto">
                            Thank you, <strong>{signedByName || payload?.link.signed_by_name}</strong>! Your digital signature has been applied to{' '}
                            <strong>{payload?.student.full_name}</strong>&apos;s official MentorLog DTR &amp; OJT clearance records.
                        </p>
                        {payload?.link.signed_at && (
                            <p className="text-xs text-slate-400">
                                Recorded on {new Date(payload.link.signed_at).toLocaleString()}
                            </p>
                        )}
                    </div>
                ) : payload && (
                    <>
                        {/* Intern Overview Card */}
                        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">Intern Under Review</p>
                                    <h1 className="text-xl font-extrabold text-slate-900 mt-0.5">{payload.student.full_name}</h1>
                                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500">
                                        <span className="inline-flex items-center gap-1"><User className="w-3.5 h-3.5" />{payload.student.student_id || 'OJT Intern'}</span>
                                        <span className="inline-flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5" />{payload.student.course || 'OJT Program'}</span>
                                        {payload.student.school_name && (
                                            <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" />{payload.student.school_name}</span>
                                        )}
                                    </div>
                                </div>
                                <div className="bg-teal-50/80 border border-teal-200/70 rounded-xl px-4 py-3 text-right shrink-0">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">Verified Hours</p>
                                    <p className="text-xl font-black text-slate-900">
                                        {payload.totalHours} <span className="text-xs font-semibold text-slate-500">/ {payload.requiredHours} hrs</span>
                                    </p>
                                    <p className="text-[11px] font-bold text-[#0F766E]">{progressPct}% Completed</p>
                                </div>
                            </div>

                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-full bg-[#0F766E] rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                            </div>
                        </div>

                        {/* Recent Attendance Snapshot */}
                        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                <Clock className="w-4 h-4 text-[#0F766E]" />
                                Recent Daily Time Records ({payload.recentAttendance.length})
                            </div>
                            <div className="overflow-x-auto border border-slate-200 rounded-xl">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                                        <tr>
                                            <th className="px-3 py-2.5">Date</th>
                                            <th className="px-3 py-2.5">Time In</th>
                                            <th className="px-3 py-2.5">Time Out</th>
                                            <th className="px-3 py-2.5">Hours</th>
                                            <th className="px-3 py-2.5">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {payload.recentAttendance.slice(0, 10).map((att) => (
                                            <tr key={att.id}>
                                                <td className="px-3 py-2 font-semibold text-slate-800">{String(att.date).split('T')[0]}</td>
                                                <td className="px-3 py-2 text-slate-600">{att.clock_in || '--'}</td>
                                                <td className="px-3 py-2 text-slate-600">{att.clock_out || '--'}</td>
                                                <td className="px-3 py-2 font-bold text-[#0F766E]">{Number(att.total_hours || 0).toFixed(2)}h</td>
                                                <td className="px-3 py-2">
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                                        {att.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                        {payload.recentAttendance.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="px-3 py-4 text-center text-slate-400">No attendance logs yet.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Recent Weekly Journals */}
                        {payload.recentJournals.length > 0 && (
                            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
                                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                    <FileText className="w-4 h-4 text-[#0F766E]" />
                                    Recent Weekly Accomplishment Journals
                                </div>
                                <div className="space-y-2.5">
                                    {payload.recentJournals.map((j) => (
                                        <div key={j.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-extrabold text-slate-800">
                                                    Week {j.week_number} ({String(j.start_date).split('T')[0]} – {String(j.end_date).split('T')[0]})
                                                </span>
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-[#0F766E] border border-teal-200">
                                                    {j.status}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-600 whitespace-pre-line line-clamp-3">{j.tasks_completed}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Digital Signature Form */}
                        <form onSubmit={handleSubmit} className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                                <PenTool className="w-4 h-4 text-[#0F766E]" />
                                Supervisor Verification &amp; Digital Signature
                            </div>

                            {error && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                                    {error}
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Supervisor Full Name *</label>
                                    <input
                                        type="text"
                                        required
                                        value={signedByName}
                                        onChange={(e) => setSignedByName(e.target.value)}
                                        placeholder="e.g., Engr. Maria Santos"
                                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#0F766E] outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Position / Designation</label>
                                    <input
                                        type="text"
                                        value={signedDesignation}
                                        onChange={(e) => setSignedDesignation(e.target.value)}
                                        placeholder="e.g., IT Manager / HR Supervisor"
                                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#0F766E] outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1.5">Overall Performance Rating</label>
                                <div className="flex items-center gap-2">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            onClick={() => setRating(star)}
                                            className={`p-2 rounded-xl border transition-all ${
                                                star <= rating
                                                    ? 'bg-amber-50 border-amber-300 text-amber-500'
                                                    : 'bg-slate-50 border-slate-200 text-slate-300'
                                            }`}
                                        >
                                            <Star className={`w-5 h-5 ${star <= rating ? 'fill-amber-400' : ''}`} />
                                        </button>
                                    ))}
                                    <span className="text-xs font-bold text-slate-600 ml-1">{rating} / 5</span>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 mb-1">Remarks / Feedback (Optional)</label>
                                <textarea
                                    rows={3}
                                    value={remarks}
                                    onChange={(e) => setRemarks(e.target.value)}
                                    placeholder="Share brief notes on punctuality, work quality, or conduct..."
                                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-[#0F766E] outline-none"
                                />
                            </div>

                            <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={approveJournals}
                                    onChange={(e) => setApproveJournals(e.target.checked)}
                                    className="w-4 h-4 accent-[#0F766E] rounded"
                                />
                                Also mark submitted weekly journals as Approved with this sign-off
                            </label>

                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label className="text-[11px] font-bold text-slate-600">Draw Your Signature Below *</label>
                                    <button
                                        type="button"
                                        onClick={clearSignature}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-rose-600"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" /> Clear
                                    </button>
                                </div>
                                <div className="border-2 border-dashed border-slate-300 rounded-2xl bg-white overflow-hidden touch-none">
                                    <canvas
                                        ref={canvasRef}
                                        width={640}
                                        height={180}
                                        onMouseDown={startDraw}
                                        onMouseMove={draw}
                                        onMouseUp={stopDraw}
                                        onMouseLeave={stopDraw}
                                        onTouchStart={startDraw}
                                        onTouchMove={draw}
                                        onTouchEnd={stopDraw}
                                        className="w-full h-40 cursor-crosshair block"
                                    />
                                </div>
                                <p className="text-[11px] text-slate-400 mt-1">
                                    Use your finger (mobile/tablet) or mouse to sign above.
                                </p>
                            </div>

                            <button
                                type="submit"
                                disabled={submitting || !hasSigned || !signedByName.trim()}
                                className="w-full py-3.5 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] disabled:opacity-50 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-sm"
                            >
                                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                                {submitting ? 'Submitting Signature...' : 'Confirm & Sign Off Intern Record'}
                            </button>
                        </form>
                    </>
                )}
            </div>
        </div>
    );
};

export default SupervisorSignOff;
