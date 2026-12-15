import { Fragment, useState, useEffect } from 'react';
import api from '../../services/api';
import { 
    Star, Trash2, Download, ChevronLeft, ChevronRight
} from 'lucide-react';
import { KpiCard, ModernBarChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';

interface Feedback {
    id: number;
    student_name: string;
    category: string;
    content: string;
    rating: number;
    created_at: string;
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

const ManageFeedback = () => {
    const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterCategory, setFilterCategory] = useState<string>('All');
    const [selectedFeedbacks, setSelectedFeedbacks] = useState<number[]>([]);
    const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);

    const fetchFeedbacks = async () => {
        setLoading(true);
        try {
            const response = await api.get('/feedback/all');
            const data = response.data;
            if (data?.success) setFeedbacks(data.data);
            else if (Array.isArray(data)) setFeedbacks(data);
        } catch (error) {
            console.error("Fetch error:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchFeedbacks(); }, []);

    const deleteFeedback = async (id: number) => {
        if (!window.confirm("Delete this feedback entry?")) return;
        try {
            await api.delete(`/feedback/${id}`);
            setFeedbacks(feedbacks.filter(f => f.id !== id));
        } catch (_error) {
            console.error("Delete failed");
        }
    };

    const categories = Array.from(new Set(feedbacks.map(f => f.category)));

    const filteredFeedbacks = feedbacks.filter(f => {
        const matchesSearch = f.student_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            f.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
            f.category.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = filterCategory === 'All' || f.category === filterCategory;
        return matchesSearch && matchesCategory;
    });

    const toggleSelectAll = () => {
        if (selectedFeedbacks.length === filteredFeedbacks.length) {
            setSelectedFeedbacks([]);
        } else {
            setSelectedFeedbacks(filteredFeedbacks.map(f => f.id));
        }
    };

    const toggleSelectFeedback = (id: number) => {
        if (selectedFeedbacks.includes(id)) {
            setSelectedFeedbacks(prev => prev.filter(item => item !== id));
        } else {
            setSelectedFeedbacks(prev => [...prev, id]);
        }
    };

    const fiveStarCount = feedbacks.filter(f => f.rating === 5).length;
    const avgRating = feedbacks.length > 0 ? (feedbacks.reduce((acc, curr) => acc + curr.rating, 0) / feedbacks.length).toFixed(1) : '5.0';
    const totalCount = feedbacks.length;
    const bugCount = feedbacks.filter(f => f.category.toLowerCase().includes('bug') || f.category.toLowerCase().includes('issue')).length;

    const ratingBarData = [5, 4, 3, 2, 1].map((star) => ({
        rating: `${star} ★`,
        count: feedbacks.filter((f) => f.rating === star).length,
    }));

    const catColors = ['#2563EB', '#38BDF8', '#10B981', '#F59E0B', '#8B5CF6'];
    const categoryDonutData = categories.map((cat, i) => ({
        name: cat,
        value: feedbacks.filter((f) => f.category === cat).length,
        color: catColors[i % catColors.length],
    }));

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* Executive Page Header Strip */}
            <div className="exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Star className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                OJT Program Feedback &amp; Ratings
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Program Ratings
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Review student evaluation ratings, suggestions, and program feedback
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => alert("Exporting feedback records...")} 
                        className="bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Feedback</span>
                    </button>
                </div>
            </div>

            {/* 4 DORA-Style KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                    title="Total Feedbacks"
                    value={totalCount}
                    trendText={`${categories.length} categories`}
                    trendSubtext="submitted by interns"
                    trendTone="blue"
                    onClick={() => setFilterCategory('All')}
                />
                <KpiCard
                    title="Average Rating"
                    value={avgRating}
                    unit="/ 5.0"
                    trendText="Satisfaction"
                    trendSubtext="overall portal score"
                    trendTone="positive"
                    onClick={() => setFilterCategory('All')}
                />
                <KpiCard
                    title="5-Star Reviews"
                    value={fiveStarCount}
                    trendText={totalCount > 0 ? `${Math.round((fiveStarCount / totalCount) * 100)}%` : '0%'}
                    trendSubtext="top-rated entries"
                    trendTone="positive"
                    onClick={() => setFilterCategory('All')}
                />
                <KpiCard
                    title="Bug / Issue Reports"
                    value={bugCount}
                    trendText={bugCount > 0 ? 'Needs triage' : '0 open bugs'}
                    trendSubtext="technical tickets"
                    trendTone={bugCount > 0 ? 'negative' : 'positive'}
                    active={filterCategory === 'Bug Report'}
                    onClick={() => setFilterCategory(filterCategory === 'Bug Report' ? 'All' : 'Bug Report')}
                />
            </div>

            {/* Analytics Row: Star Rating Bar Graph + Category Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <ModernBarChartCard
                    className="lg:col-span-8"
                    title="Star Rating Distribution"
                    subtitle="Breakdown of 1 to 5 star student feedback scores"
                    data={ratingBarData}
                    xKey="rating"
                    series={[{ dataKey: 'count', name: 'Reviews', color: '#2563EB' }]}
                    barColors={['#2563EB', '#38BDF8', '#10B981', '#F59E0B', '#F43F5E']}
                    height={200}
                />
                <DonutBreakdownCard
                    className="lg:col-span-4"
                    title="By Category"
                    subtitle="Feedback topic distribution"
                    data={categoryDonutData}
                    centerLabel={totalCount}
                    centerCaption="Total"
                    height={165}
                />
            </div>

            {/* Executive Table Container */}
            <div className="exec-table-card">
                {loading ? (
                    <div className="py-20 text-center text-slate-400 text-xs font-medium animate-pulse">
                        Analyzing student feedback...
                    </div>
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex flex-wrap items-center gap-1.5">
                                {['All', ...categories].map((cat) => {
                                    const activeTab = filterCategory === cat;
                                    const count =
                                        cat === 'All'
                                            ? feedbacks.length
                                            : feedbacks.filter((item) => item.category === cat).length;
                                    return (
                                        <button
                                            key={cat}
                                            type="button"
                                            onClick={() => setFilterCategory(cat)}
                                            className={`exec-filter-pill ${activeTab ? 'exec-filter-pill-active' : ''}`}
                                        >
                                            <span>{cat === 'All' ? 'All Categories' : cat}</span>
                                            <span
                                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                                                    activeTab
                                                        ? 'bg-white/15 text-teal-50'
                                                        : 'bg-teal-50 text-[#0F766E]'
                                                }`}
                                            >
                                                {count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        }
                        searchValue={searchTerm}
                        onSearchChange={setSearchTerm}
                        searchPlaceholder="Search feedback or student..."
                    >
                        {filteredFeedbacks.length === 0 ? (
                            <div className="py-16 text-center text-slate-500 text-xs font-medium">
                                No feedback records found.
                            </div>
                        ) : (
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th className="w-10 text-center">
                                        <input 
                                            type="checkbox"
                                            checked={selectedFeedbacks.length === filteredFeedbacks.length && filteredFeedbacks.length > 0}
                                            onChange={toggleSelectAll}
                                            className="rounded border-teal-400/50 accent-teal-400 cursor-pointer"
                                        />
                                    </th>
                                    <th>Student Contact ↕</th>
                                    <th>Category ↕</th>
                                    <th>Rating ↕</th>
                                    <th>Feedback Content ↕</th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {filteredFeedbacks.map((f) => {
                                    const avatarStyle = getAvatarStyle(f.id);
                                    const initials = getInitials(f.student_name);
                                    const isChecked = selectedFeedbacks.includes(f.id);
                                    const isHistoryOpen = expandedHistoryId === f.id;

                                    return (
                                        <Fragment key={f.id}>
                                        <tr className={`transition-colors ${isChecked ? 'bg-teal-50/50' : ''}`}>
                                            <td className="py-3.5 px-4 text-center">
                                                <input 
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelectFeedback(f.id)}
                                                    className="rounded border-slate-300 accent-teal-700 cursor-pointer"
                                                />
                                            </td>
                                            
                                            {/* Student Contact with Photo or Pastel Initial Avatar */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3">
                                                    {f.profile_pic ? (
                                                        <img 
                                                            src={getFullPicUrl(f.profile_pic)} 
                                                            alt={f.student_name} 
                                                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 shadow-xs" 
                                                        />
                                                    ) : (
                                                        <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${avatarStyle}`}>
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-bold text-slate-900 leading-tight">{f.student_name || 'Anonymous Intern'}</p>
                                                        <p className="text-[10px] text-slate-400 font-mono">
                                                            {new Date(f.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Category */}
                                            <td className="py-3.5 px-4">
                                                <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full">
                                                    {f.category}
                                                </span>
                                            </td>

                                            {/* Rating Stars */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-0.5">
                                                    {[...Array(5)].map((_, i) => (
                                                        <Star 
                                                            key={i} 
                                                            className={`w-3.5 h-3.5 ${i < f.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} 
                                                        />
                                                    ))}
                                                    <span className="text-[11px] font-semibold text-slate-600 ml-1.5">{f.rating}/5</span>
                                                </div>
                                            </td>

                                            {/* Content */}
                                            <td className="py-3.5 px-4 max-w-md">
                                                <p className="text-slate-700 text-xs italic font-medium leading-relaxed">
                                                    "{f.content}"
                                                </p>
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3.5 px-4 text-right">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <HistoryToggleButton
                                                        isOpen={isHistoryOpen}
                                                        onClick={() =>
                                                            setExpandedHistoryId(isHistoryOpen ? null : f.id)
                                                        }
                                                    />
                                                    <button 
                                                        onClick={() => deleteFeedback(f.id)}
                                                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all"
                                                        title="Delete Feedback"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        {isHistoryOpen && (
                                            <StudentHistoryExpandableRow
                                                colSpan={6}
                                                studentName={f.student_name || 'Anonymous Intern'}
                                                studentRef={f.category}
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
                        <span>out of {filteredFeedbacks.length} feedback entries</span>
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

export default ManageFeedback;