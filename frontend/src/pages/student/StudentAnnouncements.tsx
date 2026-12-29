import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { getAssetUrl } from '../../utils/assetUrl';
import { exportToCSV } from '../../utils/exportCsv';
import { 
    Newspaper, ArrowRight, 
    X, ShieldCheck, Bell, Download, Search, CheckCircle2, AlertCircle
} from 'lucide-react';

interface Announcement {
    id: number;
    title: string;
    content: string;
    image_url: string;
    created_at: string;
}

const StudentAnnouncements = () => {
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    const fetchAnnouncements = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get('/announcements/all');
            const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            setAnnouncements(data);
        } catch (error) {
            console.error("Failed to sync announcements", error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchAnnouncements(); }, [fetchAnnouncements]);

    const filteredAnnouncements = announcements.filter(a => 
        a.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.content.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const isRecent = (dateStr?: string) => {
        if (!dateStr) return false;
        return Date.now() - new Date(dateStr).getTime() <= 7 * 24 * 60 * 60 * 1000;
    };

    const handleExportCSV = () => {
        if (!filteredAnnouncements.length) {
            showToast('No bulletins to export.', 'error');
            return;
        }
        const rows = filteredAnnouncements.map((a) => ({
            ID: a.id,
            Title: a.title,
            Content: a.content,
            Published: a.created_at ? new Date(a.created_at).toLocaleDateString() : '',
        }));
        exportToCSV(`office_bulletins_${new Date().toISOString().split('T')[0]}`, rows);
        showToast(`Exported ${rows.length} bulletin(s) to CSV.`);
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Bell className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Office Bulletins &amp; News
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Live Announcements
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Stay updated with company announcements, policy updates, and OJT guidelines
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={handleExportCSV} 
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-4 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Export CSV</span>
                    </button>
                </div>
            </div>

            {/* Control Bar (Automoor Style) */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <Bell className="w-4 h-4 text-[#0F766E]" />
                    <span>{announcements.length} Published Bulletins</span>
                </div>

                {/* Right Search Input */}
                <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input 
                        type="text"
                        placeholder="Search bulletins..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:bg-white focus:border-[#0F766E] transition-all"
                    />
                </div>
            </div>

            {loading ? (
                <div className="py-20 text-center text-slate-400 text-xs font-medium animate-pulse">
                    Retrieving bulletin records...
                </div>
            ) : filteredAnnouncements.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-16 text-center text-slate-400 text-xs italic shadow-xs">
                    No office bulletins found matching search criteria.
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {filteredAnnouncements.map((news) => (
                        <div 
                            key={news.id} 
                            onClick={() => setSelectedAnnouncement(news)}
                            className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs hover:border-slate-300 transition-all flex flex-col sm:flex-row cursor-pointer group"
                        >
                            {news.image_url ? (
                                <img 
                                    src={getAssetUrl(news.image_url)} 
                                    alt={news.title} 
                                    className="w-full sm:w-48 h-40 object-cover shrink-0" 
                                />
                            ) : (
                                <div className="w-full sm:w-48 h-40 bg-slate-50 border-r border-slate-100 flex items-center justify-center text-slate-300 shrink-0">
                                    <Newspaper className="w-10 h-10" />
                                </div>
                            )}

                            <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-2">
                                        <span className="inline-block px-2 py-0.5 text-[10px] font-semibold text-[#0F766E] bg-teal-50 border border-teal-200 rounded-full">
                                            Official Post
                                        </span>
                                        {isRecent(news.created_at) && (
                                            <span className="inline-block px-2 py-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full">
                                                New
                                            </span>
                                        )}
                                        <span className="text-[11px] font-mono text-slate-400">
                                            {new Date(news.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                        </span>
                                    </div>
                                    <h2 className="text-base font-bold text-slate-900 group-hover:text-[#0F766E] transition-colors">
                                        {news.title}
                                    </h2>
                                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                                        {news.content}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                                        <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" /> Admin Verified
                                    </span>
                                    <span className="text-[#0F766E] font-semibold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                        Read Announcement <ArrowRight className="w-3.5 h-3.5" />
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal Overlay */}
            {selectedAnnouncement && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <div className="bg-white border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
                        <div className="flex justify-between items-start pb-3 border-b border-slate-100">
                            <div>
                                <span className="text-[10px] font-bold text-[#0F766E] uppercase tracking-wider block">Official Bulletin</span>
                                <h2 className="text-lg font-bold text-slate-900 mt-0.5">{selectedAnnouncement.title}</h2>
                                <p className="text-xs font-mono text-slate-400">Posted on {new Date(selectedAnnouncement.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                            </div>
                            <button onClick={() => setSelectedAnnouncement(null)} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {selectedAnnouncement.image_url && (
                            <img 
                                src={getAssetUrl(selectedAnnouncement.image_url)} 
                                className="w-full max-h-64 object-cover rounded-xl border border-slate-200" 
                                alt="announcement banner"
                            />
                        )}

                        <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap font-normal">
                            {selectedAnnouncement.content}
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex justify-end">
                            <button 
                                onClick={() => setSelectedAnnouncement(null)}
                                className="px-4 py-2 bg-[#0F766E] text-white font-semibold text-xs rounded-lg hover:bg-[#134E4A] transition-all shadow-xs cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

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

export default StudentAnnouncements;