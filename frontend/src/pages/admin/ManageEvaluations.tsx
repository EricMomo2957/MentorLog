import { Fragment, useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { 
    Award, Star, User, Save, RefreshCw, 
    CheckCircle2, AlertCircle, GraduationCap, Download, Printer
} from 'lucide-react';
import { exportToCSV } from '../../utils/exportCsv';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter } from '../../components/admin/TablePaginationFooter';
import { KpiCard, ModernBarChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';

interface Student {
    id: number;
    full_name: string;
    email: string;
    student_id?: string;
    course?: string;
    year_level?: string;
}

interface EvaluationRecord {
    id: number;
    student_id: number;
    student_name: string;
    student_number?: string;
    course?: string;
    evaluator_name?: string;
    evaluation_type: 'Midterm' | 'Final';
    professionalism: number;
    technical_skills: number;
    punctuality: number;
    communication: number;
    overall_score: number;
    comments: string;
    created_at: string;
}

const ManageEvaluations = () => {
    const [students, setStudents] = useState<Student[]>([]);
    const [selectedStudentId, setSelectedStudentId] = useState<number | ''>('');
    const [evaluationType, setEvaluationType] = useState<'Midterm' | 'Final'>('Midterm');
    
    // Ratings (1-5)
    const [professionalism, setProfessionalism] = useState<number>(5);
    const [technicalSkills, setTechnicalSkills] = useState<number>(5);
    const [punctuality, setPunctuality] = useState<number>(5);
    const [communication, setCommunication] = useState<number>(5);
    const [comments, setComments] = useState<string>('');

    const [evaluations, setEvaluations] = useState<EvaluationRecord[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [typeFilter, setTypeFilter] = useState<'All' | 'Midterm' | 'Final'>('All');
    const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3500);
    };

    // Calculate live overall average
    const liveOverallScore = Number(((professionalism + technicalSkills + punctuality + communication) / 4).toFixed(2));

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [studentsRes, evalRes] = await Promise.all([
                api.get('/admin/students').catch(() => ({ data: [] })),
                api.get('/evaluations/all').catch(() => ({ data: { data: [] } }))
            ]);

            const studentList = Array.isArray(studentsRes.data) ? studentsRes.data : (studentsRes.data?.data || []);
            const evalList = Array.isArray(evalRes.data) ? evalRes.data : (evalRes.data?.data || []);

            setStudents(studentList);
            setEvaluations(evalList);

            if (studentList.length > 0 && selectedStudentId === '') {
                setSelectedStudentId(studentList[0].id);
            }
        } catch (err) {
            console.error("Failed to fetch evaluation data", err);
        } finally {
            setLoading(false);
        }
    }, [selectedStudentId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!selectedStudentId) {
            showToast("Please select a student intern", 'error');
            return;
        }

        setSubmitting(true);
        try {
            const res = await api.post('/evaluations/submit', {
                student_id: selectedStudentId,
                evaluation_type: evaluationType,
                professionalism,
                technical_skills: technicalSkills,
                punctuality,
                communication,
                comments
            });

            if (res.data?.success) {
                showToast(res.data.message || `${evaluationType} Evaluation saved successfully!`);
                setComments('');
                fetchData();
            } else {
                showToast(res.data?.message || "Failed to submit evaluation", 'error');
            }
        } catch (err: any) {
            showToast(err.response?.data?.message || "Network error submitting evaluation", 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleSelectStudentForEdit = (ev: EvaluationRecord) => {
        setSelectedStudentId(ev.student_id);
        setEvaluationType(ev.evaluation_type);
        setProfessionalism(ev.professionalism);
        setTechnicalSkills(ev.technical_skills);
        setPunctuality(ev.punctuality);
        setCommunication(ev.communication);
        setComments(ev.comments || '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const filteredEvaluations = evaluations.filter(ev => {
        const query = searchQuery.toLowerCase();
        const matchesType = typeFilter === 'All' || ev.evaluation_type === typeFilter;
        const matchesSearch =
            (ev.student_name && ev.student_name.toLowerCase().includes(query)) ||
            (ev.course && ev.course.toLowerCase().includes(query)) ||
            (ev.evaluation_type && ev.evaluation_type.toLowerCase().includes(query));
        return matchesType && matchesSearch;
    });

    const evaluatedStudentIds = new Set(evaluations.map(e => Number(e.student_id)));
    const unevaluatedCount = students.filter(s => !evaluatedStudentIds.has(Number(s.id))).length;

    const tableCtrl = useTableControls<EvaluationRecord>(filteredEvaluations, {
        initialPageSize: 10,
        initialSortKey: 'created_at',
        initialSortDir: 'desc',
        getSortValue: (ev, key) => {
            if (key === 'student_name') return ev.student_name || '';
            if (key === 'evaluation_type') return ev.evaluation_type;
            if (key === 'overall_score') return Number(ev.overall_score) || 0;
            if (key === 'created_at') return ev.created_at ? new Date(ev.created_at).getTime() : 0;
            return '';
        },
    });

    const handleExportCSV = () => {
        if (!filteredEvaluations.length) {
            showToast('No evaluation records to export.', 'error');
            return;
        }
        const rows = filteredEvaluations.map(ev => ({
            Student: ev.student_name,
            Course: ev.course || 'N/A',
            Type: ev.evaluation_type,
            Professionalism: ev.professionalism,
            'Technical Skills': ev.technical_skills,
            Punctuality: ev.punctuality,
            Communication: ev.communication,
            'Overall Score': Number(ev.overall_score).toFixed(2),
            Evaluator: ev.evaluator_name || 'Admin',
            Comments: ev.comments || '',
            Date: ev.created_at ? new Date(ev.created_at).toLocaleDateString() : '',
        }));
        exportToCSV(`intern_evaluations_${new Date().toISOString().split('T')[0]}`, rows);
        showToast(`Exported ${rows.length} evaluation record(s) to CSV.`);
    };

    const handlePrintScorecard = (ev: EvaluationRecord) => {
        const w = window.open('', '_blank', 'width=720,height=640');
        if (!w) return;
        w.document.write(`
            <html><head><title>Evaluation Scorecard - ${ev.student_name}</title>
            <style>
                body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #0f172a; }
                h1 { margin: 0; font-size: 20px; color: #134E4A; }
                .sub { color: #64748b; font-size: 13px; margin-bottom: 20px; }
                .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 16px 0; }
                .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; }
                .label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; }
                .val { font-size: 18px; font-weight: 800; color: #0F766E; margin-top: 4px; }
                .remarks { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin-top: 16px; font-size: 13px; }
            </style></head><body>
            <h1>MentorLog OJT ${ev.evaluation_type} Evaluation Scorecard</h1>
            <div class="sub">Intern: <strong>${ev.student_name}</strong> (${ev.course || 'OJT Intern'}) • Evaluated by ${ev.evaluator_name || 'Supervisor'} on ${new Date(ev.created_at).toLocaleDateString()}</div>
            <div class="grid">
                <div class="card"><div class="label">Professionalism</div><div class="val">${ev.professionalism} / 5.0</div></div>
                <div class="card"><div class="label">Technical Skills</div><div class="val">${ev.technical_skills} / 5.0</div></div>
                <div class="card"><div class="label">Punctuality &amp; DTR</div><div class="val">${ev.punctuality} / 5.0</div></div>
                <div class="card"><div class="label">Communication</div><div class="val">${ev.communication} / 5.0</div></div>
            </div>
            <div class="card"><div class="label">Overall Composite Rating</div><div class="val">${Number(ev.overall_score).toFixed(2)} / 5.00</div></div>
            <div class="remarks"><strong>Supervisor Remarks:</strong><br/><br/>${ev.comments || 'No additional comments provided.'}</div>
            </body></html>
        `);
        w.document.close();
        w.focus();
        w.print();
    };

    const StarRatingInput = ({ 
        label, 
        value, 
        onChange,
        desc 
    }: { 
        label: string; 
        value: number; 
        onChange: (v: number) => void;
        desc: string;
    }) => (
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
            <div className="flex justify-between items-start">
                <div>
                    <p className="text-xs font-bold text-slate-800">{label}</p>
                    <p className="text-[11px] text-slate-500">{desc}</p>
                </div>
                <span className="text-xs font-mono font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {value} / 5
                </span>
            </div>

            <div className="flex items-center gap-1.5 pt-1">
                {[1, 2, 3, 4, 5].map((star) => (
                    <button
                        key={star}
                        type="button"
                        onClick={() => onChange(star)}
                        className="transition-transform hover:scale-110 focus:outline-none cursor-pointer"
                    >
                        <Star 
                            className={`w-6 h-6 ${
                                value >= star 
                                ? 'fill-amber-400 text-amber-400' 
                                : 'text-slate-300'
                            }`} 
                        />
                    </button>
                ))}
            </div>
        </div>
    );

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">
            {/* Toast System */}
            {toast && (
                <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in ${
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
                        <Award className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Manage Internship Evaluations
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Rubric Scorecards
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Submit standardized Midterm &amp; Final performance evaluation rubrics for student interns
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={handleExportCSV}
                        disabled={filteredEvaluations.length === 0}
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-3.5 py-2 rounded-full shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                    </button>
                    <button 
                        onClick={fetchData}
                        disabled={loading}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-4 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer w-fit"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0F766E]' : ''}`} />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            {/* 4 DORA-Style KPI Cards */}
            {(() => {
                const totalEvals = evaluations.length;
                const midtermCount = evaluations.filter(e => e.evaluation_type === 'Midterm').length;
                const finalCount = evaluations.filter(e => e.evaluation_type === 'Final').length;
                const avgOverall = totalEvals > 0
                    ? (evaluations.reduce((sum, e) => sum + Number(e.overall_score || 0), 0) / totalEvals).toFixed(2)
                    : '0.00';

                const avgMetric = (key: 'professionalism' | 'technical_skills' | 'punctuality' | 'communication') =>
                    totalEvals > 0
                        ? Number((evaluations.reduce((s, e) => s + Number(e[key] || 0), 0) / totalEvals).toFixed(2))
                        : 0;

                const competencyBarData = [
                    { metric: 'Professionalism', score: avgMetric('professionalism') },
                    { metric: 'Technical', score: avgMetric('technical_skills') },
                    { metric: 'Punctuality', score: avgMetric('punctuality') },
                    { metric: 'Communication', score: avgMetric('communication') },
                ];

                const evalTypeDonut = [
                    { name: 'Midterm', value: midtermCount, color: '#2563EB' },
                    { name: 'Final', value: finalCount, color: '#38BDF8' },
                ];

                return (
                    <>
                        <div className="ml-stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <KpiCard
                                title="Total Evaluations"
                                value={totalEvals}
                                trendText={`${students.length} interns`}
                                trendSubtext="eligible in roster"
                                trendTone="blue"
                            />
                            <KpiCard
                                title="Avg. Overall Score"
                                value={avgOverall}
                                unit="/ 5.0"
                                trendText="Rubric avg"
                                trendSubtext="across 4 competencies"
                                trendTone="positive"
                            />
                            <KpiCard
                                title="Midterm Reviews"
                                value={midtermCount}
                                trendText="Checkpoint"
                                trendSubtext="submitted scorecards"
                                trendTone="blue"
                            />
                            <KpiCard
                                title="Final Evaluations"
                                value={finalCount}
                                trendText="Completion"
                                trendSubtext="graded interns"
                                trendTone="positive"
                            />
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                            <ModernBarChartCard
                                className="lg:col-span-8"
                                title="Average Intern Competency Scores"
                                subtitle="Mean rating out of 5.0 across all graded evaluations"
                                data={competencyBarData}
                                xKey="metric"
                                series={[{ dataKey: 'score', name: 'Avg Score', color: '#2563EB' }]}
                                barColors={['#2563EB', '#38BDF8', '#10B981', '#8B5CF6']}
                                height={200}
                                emptyText="Submit evaluations to chart average competency scores."
                            />
                            <DonutBreakdownCard
                                className="lg:col-span-4"
                                title="Evaluation Split"
                                subtitle="Midterm vs. Final rubrics"
                                data={evalTypeDonut}
                                centerLabel={totalEvals}
                                centerCaption="Graded"
                                height={165}
                            />
                        </div>
                    </>
                );
            })()}

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Form Card (Left Column) */}
                <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2">
                            <Award className="w-5 h-5 text-amber-500" />
                            <h2 className="text-base font-extrabold text-slate-900">Intern Performance Scorecard</h2>
                        </div>
                        <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                            Overall Grade: {liveOverallScore} / 5.0
                        </span>
                    </div>

                    {/* Student & Evaluation Type Selectors */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-[#0F766E]" />
                                Select Student Intern
                            </label>
                            <select
                                value={selectedStudentId}
                                onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:bg-white focus:border-[#0F766E] outline-none cursor-pointer"
                            >
                                <option value="" disabled>-- Choose Intern --</option>
                                {students.map((st) => (
                                    <option key={st.id} value={st.id}>
                                        {st.full_name} {st.student_id ? `(${st.student_id})` : ''} - {st.course || 'Intern'}{!evaluatedStudentIds.has(Number(st.id)) ? ' • [Not Evaluated]' : ''}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                                <Award className="w-3.5 h-3.5 text-amber-500" />
                                Evaluation Type
                            </label>
                            <div className="grid grid-cols-2 gap-2 pt-0.5">
                                <button
                                    type="button"
                                    onClick={() => setEvaluationType('Midterm')}
                                    className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                        evaluationType === 'Midterm'
                                        ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                    }`}
                                >
                                    Midterm
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEvaluationType('Final')}
                                    className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                        evaluationType === 'Final'
                                        ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                    }`}
                                >
                                    Final Evaluation
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Standardized 1-5 Rating Rubrics */}
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                        <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">Rating Rubrics (1 to 5 Stars)</p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <StarRatingInput
                                label="1. Professionalism"
                                desc="Work ethic, responsibility, and attitude"
                                value={professionalism}
                                onChange={setProfessionalism}
                            />

                            <StarRatingInput
                                label="2. Technical Skills"
                                desc="Task output quality & technical competence"
                                value={technicalSkills}
                                onChange={setTechnicalSkills}
                            />

                            <StarRatingInput
                                label="3. Punctuality & DTR"
                                desc="On-time attendance, schedule adherence"
                                value={punctuality}
                                onChange={setPunctuality}
                            />

                            <StarRatingInput
                                label="4. Communication"
                                desc="Team collaboration & reporting clarity"
                                value={communication}
                                onChange={setCommunication}
                            />
                        </div>
                    </div>

                    {/* Feedback Comments */}
                    <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700">Supervisor Remarks & Recommendation</label>
                        <textarea
                            rows={3}
                            value={comments}
                            onChange={(e) => setComments(e.target.value)}
                            placeholder="Enter qualitative comments, strengths, or areas for improvement..."
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-800 focus:bg-white focus:border-[#0F766E] outline-none resize-none"
                        />
                    </div>

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={submitting || !selectedStudentId}
                        className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                        <Save className="w-4 h-4" />
                        <span>{submitting ? 'Saving Evaluation...' : `Save ${evaluationType} Evaluation`}</span>
                    </button>
                </form>

                {/* Right Info & Live Rubric Summary */}
                <div className="lg:col-span-5 space-y-6">
                    <div className="bg-white border border-slate-200/90 border-l-4 border-l-indigo-600 rounded-2xl p-6 shadow-xs space-y-4">
                        <div className="flex items-center gap-2">
                            <GraduationCap className="w-5 h-5 text-indigo-600" />
                            <h3 className="text-sm font-extrabold text-slate-900">Evaluation Guidelines</h3>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed font-medium">
                            Evaluations update student academic scorecards instantly. Midterm ratings assess early adaptation, while Final ratings grade overall internship completion.
                        </p>
                        <div className="p-3 bg-indigo-50/70 border border-indigo-200/80 rounded-xl space-y-1 text-xs text-slate-800 font-medium">
                            <p>â­ <strong>5.0 - Excellent</strong>: Exceeds all expectations</p>
                            <p>â­ <strong>4.0 - Very Good</strong>: Meets and occasionally exceeds</p>
                            <p>â­ <strong>3.0 - Satisfactory</strong>: Meets standard requirements</p>
                            <p>â­ <strong>2.0 - Needs Work</strong>: Below expected standards</p>
                        </div>
                        {unevaluatedCount > 0 && (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 font-semibold flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                                <span>{unevaluatedCount} intern(s) still have no evaluation recorded yet.</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Evaluation History Log Table */}
            <div className="exec-table-card ml-page-enter">
                <ZoomableTable
                    toolbarLeft={
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {(
                                [
                                    { key: 'All', label: 'All Evaluations', count: evaluations.length },
                                    { key: 'Midterm', label: 'Midterm', count: evaluations.filter(e => e.evaluation_type === 'Midterm').length },
                                    { key: 'Final', label: 'Final', count: evaluations.filter(e => e.evaluation_type === 'Final').length },
                                ] as const
                            ).map((tab) => {
                                const activeTab = typeFilter === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setTypeFilter(tab.key)}
                                        className={`exec-filter-pill ${activeTab ? 'exec-filter-pill-active' : ''}`}
                                    >
                                        <span>{tab.label}</span>
                                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${activeTab ? 'bg-white/15 text-teal-50' : 'bg-teal-50 text-[#0F766E]'}`}>
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    }
                    searchValue={searchQuery}
                    onSearchChange={setSearchQuery}
                    searchPlaceholder="Filter by student name or course..."
                >
                    <table className="exec-table text-left text-xs">
                        <thead>
                            <tr>
                                <th onClick={() => tableCtrl.toggleSort('student_name')} className="cursor-pointer select-none hover:text-teal-200">
                                    Student Intern <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('student_name')}</span>
                                </th>
                                <th onClick={() => tableCtrl.toggleSort('evaluation_type')} className="cursor-pointer select-none hover:text-teal-200">
                                    Type <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('evaluation_type')}</span>
                                </th>
                                <th onClick={() => tableCtrl.toggleSort('overall_score')} className="cursor-pointer select-none hover:text-teal-200">
                                    Overall Score <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('overall_score')}</span>
                                </th>
                                <th>Rubric Breakdown</th>
                                <th>Evaluator</th>
                                <th onClick={() => tableCtrl.toggleSort('created_at')} className="cursor-pointer select-none hover:text-teal-200">
                                    Date <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('created_at')}</span>
                                </th>
                                <th className="text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="text-slate-700">
                            {tableCtrl.paginatedItems.length > 0 ? tableCtrl.paginatedItems.map((ev) => {
                                const isHistoryOpen = expandedHistoryId === ev.id;
                                return (
                                <Fragment key={ev.id}>
                                <tr className="transition-colors">
                                    <td className="py-3.5 px-4">
                                        <p className="font-bold text-slate-900">{ev.student_name || 'Student'}</p>
                                        <p className="text-[10px] text-slate-500 font-mono">{ev.course || 'Internship Track'}</p>
                                    </td>
                                    <td className="py-3.5 px-4">
                                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                            ev.evaluation_type === 'Final'
                                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                                            : 'bg-blue-50 text-blue-800 border-blue-300'
                                        }`}>
                                            {ev.evaluation_type}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-4 font-mono font-extrabold text-blue-700 text-sm">
                                        {Number(ev.overall_score).toFixed(2)} / 5.0
                                    </td>
                                    <td className="py-3.5 px-4 text-[11px] space-y-0.5 font-mono">
                                        <p>Prof: {ev.professionalism}â˜… | Tech: {ev.technical_skills}â˜…</p>
                                        <p>Punct: {ev.punctuality}â˜… | Comm: {ev.communication}â˜…</p>
                                    </td>
                                    <td className="py-3.5 px-4 font-medium text-slate-600">{ev.evaluator_name || 'Admin'}</td>
                                    <td className="py-3.5 px-4 font-mono text-slate-500">
                                        {new Date(ev.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                    </td>
                                    <td className="py-3.5 px-4 text-right">
                                        <div className="inline-flex items-center justify-end gap-1.5">
                                            <HistoryToggleButton
                                                isOpen={isHistoryOpen}
                                                onClick={() =>
                                                    setExpandedHistoryId(isHistoryOpen ? null : ev.id)
                                                }
                                            />
                                            <button
                                                onClick={() => handlePrintScorecard(ev)}
                                                className="p-1.5 bg-slate-50 hover:bg-slate-200 text-slate-600 rounded-full border border-slate-200 transition-all cursor-pointer"
                                                title="Print Evaluation Scorecard"
                                            >
                                                <Printer className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleSelectStudentForEdit(ev)}
                                                className="px-3 py-1 bg-teal-50 hover:bg-[#0F766E] text-[#0F766E] hover:text-white border border-teal-200/80 hover:border-[#0F766E] rounded-full text-[11px] font-semibold transition-all cursor-pointer"
                                            >
                                                Edit Ratings
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                                {isHistoryOpen && (
                                    <StudentHistoryExpandableRow
                                        colSpan={7}
                                        userId={ev.student_id}
                                        studentName={ev.student_name || 'Student'}
                                        studentRef={ev.student_number || ev.course || `ID #${ev.student_id}`}
                                    />
                                )}
                                </Fragment>
                            );
                            }) : (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-slate-400 text-xs italic">No evaluation logs recorded yet.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </ZoomableTable>

                <TablePaginationFooter
                    page={tableCtrl.page}
                    totalPages={tableCtrl.totalPages}
                    pageSize={tableCtrl.pageSize}
                    totalItems={tableCtrl.totalItems}
                    startIndex={tableCtrl.startIndex}
                    endIndex={tableCtrl.endIndex}
                    itemLabel="evaluation records"
                    onPageChange={tableCtrl.setPage}
                    onPageSizeChange={tableCtrl.setPageSize}
                />
            </div>
        </div>
    );
};

export default ManageEvaluations;
