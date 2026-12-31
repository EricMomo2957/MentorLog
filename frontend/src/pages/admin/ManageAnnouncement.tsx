import { useState, useEffect } from 'react';
import api from '../../services/api';
import { 
    Image, Trash2, Edit3, 
    Search, Download, Megaphone, CheckCircle2, AlertCircle, Globe, Lock, ExternalLink
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { KpiCard } from '../../components/ui/DashboardWidgets';
import { exportToCSV } from '../../utils/exportCsv';
import { getAssetUrl } from '../../utils/assetUrl';
import { useConfirm } from '../../components/ui/ConfirmDialog';

interface Announcement {
    id: number;
    title: string;
    content: string;
    image_url: string;
    audience?: 'public' | 'students' | string;
    created_at: string;
}

const ManageAnnouncement = () => {
    const confirm = useConfirm();
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [audience, setAudience] = useState<'public' | 'students'>('public');
    const [image, setImage] = useState<File | null>(null);
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [loading, setLoading] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    const fetchAnnouncements = async () => {
        try {
            const res = await api.get('/announcements/all');
            const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            setAnnouncements(data);
        } catch (error) {
            console.error("Failed to fetch announcements", error);
        }
    };

    useEffect(() => { fetchAnnouncements(); }, []);

    const handleEditInitiate = (ann: Announcement) => {
        setEditingId(ann.id);
        setTitle(ann.title);
        setContent(ann.content);
        setAudience(ann.audience === 'students' ? 'students' : 'public');
        setImage(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDelete = async (id: number) => {
        const ok = await confirm({
            title: 'Delete Bulletin Post?',
            message: 'Are you sure you want to permanently remove this office bulletin?',
            confirmLabel: 'Delete Bulletin',
        });
        if (!ok) return;
        try {
            const res = await api.delete(`/announcements/delete/${id}`);
            if (res.data?.success) {
                showToast('Bulletin deleted.');
                fetchAnnouncements();
            }
        } catch (error) {
            console.error("Delete failed", error);
            showToast('Failed to delete bulletin.', 'error');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        const formData = new FormData();
        formData.append('title', title);
        formData.append('content', content);
        formData.append('audience', audience);
        if (image) formData.append('image', image);

        const endpoint = editingId 
            ? `/announcements/update/${editingId}`
            : '/announcements/create';

        try {
            const res = editingId 
                ? await api.put(endpoint, formData)
                : await api.post(endpoint, formData);

            if (res.data?.success) {
                const wasEditing = !!editingId;
                setTitle(''); setContent(''); setAudience('public'); setImage(null); setEditingId(null);
                showToast(wasEditing ? 'Bulletin updated!' : 'New bulletin published!');
                fetchAnnouncements();
            }
        } catch (error) {
            console.error("Operation failed", error);
            showToast('Failed to save bulletin.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const getImageUrl = (urlPath: string) => getAssetUrl(urlPath);

    const handleExportCSV = () => {
        if (!filteredAnnouncements.length) {
            showToast('No bulletins to export.', 'error');
            return;
        }
        const rows = filteredAnnouncements.map((a) => ({
            ID: a.id,
            Title: a.title,
            Content: a.content,
            'Has Banner': a.image_url ? 'Yes' : 'No',
            Published: a.created_at ? new Date(a.created_at).toLocaleDateString() : '',
        }));
        exportToCSV(`office_bulletins_${new Date().toISOString().split('T')[0]}`, rows);
        showToast(`Exported ${rows.length} bulletin(s) to CSV.`);
    };

    const filteredAnnouncements = announcements.filter(a => 
        a.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.content.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Megaphone className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Office Bulletins &amp; News
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Live Broadcast
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Publish company announcements, policy updates, and intern directives
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        to="/public-announcements"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5"
                    >
                        <ExternalLink className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>View Public Board</span>
                    </Link>
                    <button 
                        onClick={handleExportCSV} 
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                    </button>
                </div>
            </div>

            {/* 3 DORA-Style KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <KpiCard
                    title="Total Bulletins"
                    value={announcements.length}
                    trendText="Published"
                    trendSubtext="visible to all interns"
                    trendTone="blue"
                />
                <KpiCard
                    title="Banner Posts"
                    value={announcements.filter(a => a.image_url).length}
                    trendText="With media"
                    trendSubtext="featured visual updates"
                    trendTone="positive"
                />
                <KpiCard
                    title="Text Directives"
                    value={announcements.filter(a => !a.image_url).length}
                    trendText="Standard memos"
                    trendSubtext="policy notices"
                    trendTone="neutral"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Form Card Section */}
                <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4 h-fit sticky top-20">
                    <div className="border-b border-slate-100 pb-3">
                        <h2 className="text-base font-bold text-slate-900">
                            {editingId ? 'Edit Bulletin Post' : 'Create New Announcement'}
                        </h2>
                        <p className="text-[11px] text-slate-500">Fill in title, content, and optional banner image</p>
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-600">Announcement Title</label>
                        <input 
                            type="text" 
                            placeholder="e.g. Midterm Evaluation Schedule" 
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            required
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-600">Bulletin Content</label>
                        <textarea 
                            placeholder="Write message content..." 
                            rows={4} 
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            required
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white resize-none"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600">Visibility / Audience</label>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setAudience('public')}
                                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                                    audience === 'public'
                                        ? 'bg-teal-50 border-[#0F766E] text-[#0F766E]'
                                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                            >
                                <Globe className="w-3.5 h-3.5" />
                                <span>Public &amp; Visitors</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setAudience('students')}
                                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                                    audience === 'students'
                                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                            >
                                <Lock className="w-3.5 h-3.5" />
                                <span>Students Only</span>
                            </button>
                        </div>
                        <p className="text-[10.5px] text-slate-500">
                            {audience === 'public'
                                ? 'Visible on the public Landing Page & /public-announcements board as well as Student Portal.'
                                : 'Private internal bulletin — visible only to logged-in students and admins.'}
                        </p>
                    </div>

                    <div className="border border-dashed border-slate-200 hover:border-[#0F766E] p-4 rounded-xl text-center bg-slate-50 transition-colors">
                        <Image className="w-5 h-5 mx-auto text-slate-400 mb-1" />
                        <p className="text-[11px] font-semibold text-slate-600 mb-1">Optional Header Banner</p>
                        <input 
                            type="file" accept="image/*" 
                            onChange={(e) => setImage(e.target.files?.[0] || null)}
                            className="text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-teal-50 file:text-[#0F766E] hover:file:bg-teal-100 cursor-pointer"
                        />
                    </div>

                    <div className="flex gap-2 pt-2 border-t border-slate-100">
                        <button 
                            type="submit"
                            disabled={loading}
                            className={`flex-1 ${editingId ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#0F766E] hover:bg-[#134E4A]'} text-white font-semibold text-xs py-2.5 rounded-lg transition-all shadow-xs disabled:opacity-50 cursor-pointer`}
                        >
                            {loading ? 'Processing...' : editingId ? 'Update Post' : 'Publish Bulletin'}
                        </button>
                        {editingId && (
                            <button 
                                type="button"
                                onClick={() => { setEditingId(null); setTitle(''); setContent(''); }}
                                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold text-xs rounded-lg transition-all"
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </form>

                {/* Announcement Cards List */}
                <div className="lg:col-span-7 space-y-4">
                    {/* Search Bar for Bulletins */}
                    <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input 
                            type="text"
                            placeholder="Search published bulletins..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-[#0F766E] shadow-xs"
                        />
                    </div>

                    {filteredAnnouncements.length > 0 ? (
                        filteredAnnouncements.map(ann => (
                            <div key={ann.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between group">
                                <div className="flex flex-col sm:flex-row">
                                    {ann.image_url && (
                                        <img 
                                            src={getImageUrl(ann.image_url)} 
                                            className="w-full sm:w-40 h-36 object-cover" 
                                            alt="post header"
                                        />
                                    )}
                                    <div className="p-5 flex-1 space-y-1.5">
                                        <div className="flex justify-between items-start gap-2">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="font-bold text-sm text-slate-900 group-hover:text-[#0F766E] transition-colors">{ann.title}</h3>
                                                {ann.audience === 'students' ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                                                        <Lock className="w-2.5 h-2.5" /> Students Only
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[10px] font-bold">
                                                        <Globe className="w-2.5 h-2.5" /> Public (Visitors)
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-[10px] text-slate-400 font-mono shrink-0">{new Date(ann.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                        </div>
                                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{ann.content}</p>
                                    </div>
                                </div>

                                <div className="bg-slate-50/80 px-5 py-2.5 flex justify-end gap-2 border-t border-slate-100">
                                    <button 
                                        onClick={() => handleEditInitiate(ann)}
                                        className="text-xs font-semibold px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:text-[#0F766E] hover:border-blue-200 rounded-md transition-all flex items-center gap-1.5 shadow-2xs"
                                    >
                                        <Edit3 className="w-3.5 h-3.5" /> Edit
                                    </button>
                                    <button 
                                        onClick={() => handleDelete(ann.id)}
                                        className="text-xs font-semibold px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:text-rose-600 hover:border-rose-200 rounded-md transition-all flex items-center gap-1.5 shadow-2xs"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" /> Delete
                                    </button>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="bg-white p-12 text-center rounded-xl border border-slate-200 text-slate-400 text-xs italic shadow-xs">
                            No office bulletins published yet.
                        </div>
                    )}
                </div>
            </div>

            {toast && (
                <div
                    className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
                        toast.type === 'error'
                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                            : 'bg-[#134E4A] border-teal-700 text-white'
                    }`}
                >
                    {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-teal-300" />}
                    <span>{toast.message}</span>
                </div>
            )}
        </div>
    );
};

export default ManageAnnouncement;