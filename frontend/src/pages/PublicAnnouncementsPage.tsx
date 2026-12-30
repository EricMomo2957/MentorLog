import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowLeft,
    Calendar,
    Globe,
    Megaphone,
    Search,
    Maximize2,
    X,
    ArrowRight,
    Sparkles,
} from 'lucide-react';
import api from '../services/api';
import mentorLogLogo from '../assets/mentorlogOption.png';
import { getAssetUrl } from '../utils/assetUrl';
import { FloatingOjtBackground } from '../components/ui/FloatingOjtBackground';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import Footer from '../components/Footer';

interface PublicAnnouncement {
    id: number;
    title: string;
    content: string;
    image_url?: string | null;
    audience?: string;
    created_at: string;
}

const PublicAnnouncementsPage: React.FC = () => {
    const [announcements, setAnnouncements] = useState<PublicAnnouncement[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activePost, setActivePost] = useState<PublicAnnouncement | null>(null);

    useEffect(() => {
        const loadPublicBulletins = async () => {
            setLoading(true);
            try {
                const res = await api.get('/announcements/public');
                const rows = Array.isArray(res.data) ? res.data : (res.data?.data || []);
                setAnnouncements(rows);
            } catch (err) {
                console.error('Failed to load public announcements:', err);
            } finally {
                setLoading(false);
            }
        };
        loadPublicBulletins();
    }, []);

    useEffect(() => {
        if (!activePost) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setActivePost(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [activePost]);

    const filtered = announcements.filter(
        (a) =>
            a.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            a.content.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const featured = !searchTerm && filtered.length > 0 ? filtered[0] : null;
    const rest = featured ? filtered.slice(1) : filtered;

    const formatDate = (iso?: string) => {
        if (!iso) return '';
        const d = new Date(iso);
        if (isNaN(d.getTime())) return iso;
        return d.toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
        });
    };

    return (
        <div className="min-h-screen bg-[#F6F8FB] text-slate-800 font-sans relative flex flex-col">
            <FloatingOjtBackground />

            {/* Sticky Top Bar */}
            <header className="w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
                <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
                    <Link
                        to="/"
                        className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors text-xs font-semibold bg-[#F6F8FB] hover:bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-200/80"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Home</span>
                    </Link>

                    <Link to="/" className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-[#F0FDFA] border border-teal-100 flex items-center justify-center">
                            <img src={mentorLogLogo} alt="MentorLog Logo" className="w-4.5 h-4.5 object-contain" />
                        </div>
                        <span className="text-base sm:text-lg font-black tracking-tight text-[#0F766E]">
                            MENTOR<span className="text-slate-900">LOG</span>
                        </span>
                    </Link>

                    <div className="flex items-center gap-2">
                        <ThemeToggle variant="switch" />
                        <Link
                            to="/portal"
                            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold transition-all shadow-xs"
                        >
                            <span>Access Portal</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                </div>
            </header>

            <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-8">
                {/* Page Hero Header */}
                <div className="ml-page-enter flex flex-col md:flex-row md:items-end justify-between gap-5">
                    <div className="space-y-2 max-w-2xl">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F0FDFA] border border-teal-200/80 text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                            <Globe className="w-3.5 h-3.5" />
                            <span>Public Notice Board • Open to Visitors &amp; Interns</span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                            MentorLog Announcements &amp; Advisories
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            Official OJT program schedules, enrollment advisories, holiday/suspension notices, and public bulletins posted by MentorLog administrators. No login required.
                        </p>
                    </div>

                    {/* Search Bar */}
                    <div className="relative w-full md:w-72 shrink-0">
                        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search public announcements..."
                            className="w-full bg-white border border-slate-200/90 focus:border-[#0F766E] focus:ring-2 focus:ring-teal-500/15 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 outline-none shadow-2xs transition-all"
                        />
                    </div>
                </div>

                {/* Loading State */}
                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {[1, 2, 3].map((n) => (
                            <div
                                key={n}
                                className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 animate-pulse"
                            >
                                <div className="h-36 rounded-xl bg-slate-100" />
                                <div className="h-4 w-2/3 rounded bg-slate-100" />
                                <div className="h-3 w-full rounded bg-slate-100" />
                                <div className="h-3 w-4/5 rounded bg-slate-100" />
                            </div>
                        ))}
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-slate-200/85 p-12 text-center shadow-2xs space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-[#F0FDFA] border border-teal-100 text-[#0F766E] flex items-center justify-center mx-auto">
                            <Megaphone className="w-6 h-6" />
                        </div>
                        <h2 className="text-base font-bold text-slate-900">
                            {searchTerm ? 'No matching announcements found' : 'No public announcements posted yet'}
                        </h2>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                            {searchTerm
                                ? 'Try clearing your search keyword to browse all official OJT bulletins.'
                                : 'Check back soon — official notices and advisories published by OJT administrators will appear right here.'}
                        </p>
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold cursor-pointer"
                            >
                                Clear Search
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-8">
                        {/* Featured Latest Public Bulletin */}
                        {featured && (
                            <article className="bg-white rounded-3xl border border-slate-200/85 hover:border-teal-300 shadow-[0_2px_10px_rgba(16,24,40,0.04)] overflow-hidden transition-all grid grid-cols-1 lg:grid-cols-12">
                                {featured.image_url && (
                                    <button
                                        type="button"
                                        onClick={() => setActivePost(featured)}
                                        className="lg:col-span-5 relative bg-[#F6F8FB] min-h-[220px] overflow-hidden group cursor-pointer text-left"
                                        aria-label={`View full bulletin: ${featured.title}`}
                                    >
                                        <img
                                            src={getAssetUrl(featured.image_url)}
                                            alt={featured.title}
                                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                                        />
                                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[10px] font-semibold">
                                            <Maximize2 className="w-3 h-3" /> Read Full
                                        </span>
                                    </button>
                                )}
                                <div className={`${featured.image_url ? 'lg:col-span-7' : 'lg:col-span-12'} p-6 sm:p-8 flex flex-col justify-between gap-4`}>
                                    <div className="space-y-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[10.5px] font-extrabold uppercase tracking-wider">
                                                <Sparkles className="w-3 h-3" />
                                                Latest Advisory
                                            </span>
                                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                                                <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
                                                {formatDate(featured.created_at)}
                                            </span>
                                        </div>
                                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                            {featured.title}
                                        </h2>
                                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line line-clamp-5">
                                            {featured.content}
                                        </p>
                                    </div>
                                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                                        <span className="text-[11px] font-semibold text-slate-500">
                                            Posted by MentorLog Administration
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setActivePost(featured)}
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold transition-colors cursor-pointer"
                                        >
                                            <span>Read Full Notice</span>
                                            <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </article>
                        )}

                        {/* Remaining Public Announcements Grid */}
                        {rest.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                {rest.map((post) => (
                                    <article
                                        key={post.id}
                                        className="bg-white rounded-2xl border border-slate-200/85 hover:border-teal-300 shadow-[0_1px_3px_rgba(16,24,40,0.04)] hover:shadow-md transition-all overflow-hidden flex flex-col justify-between group"
                                    >
                                        <div>
                                            {post.image_url && (
                                                <button
                                                    type="button"
                                                    onClick={() => setActivePost(post)}
                                                    className="relative aspect-16/9 w-full bg-[#F6F8FB] overflow-hidden block cursor-pointer"
                                                    aria-label={`Inspect ${post.title}`}
                                                >
                                                    <img
                                                        src={getAssetUrl(post.image_url)}
                                                        alt={post.title}
                                                        loading="lazy"
                                                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                                                    />
                                                </button>
                                            )}
                                            <div className="p-5 space-y-2">
                                                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 font-medium">
                                                    <span className="inline-flex items-center gap-1">
                                                        <Calendar className="w-3 h-3 text-[#0F766E]" />
                                                        {formatDate(post.created_at)}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full bg-teal-50 text-[#0F766E] text-[10px] font-bold">
                                                        Public
                                                    </span>
                                                </div>
                                                <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0F766E] transition-colors leading-snug">
                                                    {post.title}
                                                </h3>
                                                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3 whitespace-pre-line">
                                                    {post.content}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="px-5 py-3 border-t border-slate-100 bg-[#F6F8FB]/70 flex items-center justify-between">
                                            <span className="text-[10.5px] font-semibold text-slate-500">
                                                Official Bulletin
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setActivePost(post)}
                                                className="text-xs font-bold text-[#0F766E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                                            >
                                                <span>Read More</span>
                                                <ArrowRight className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </main>

            <Footer />

            {/* Full Announcement Detail Modal */}
            {activePost && (
                <div
                    className="fixed inset-0 z-[100] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setActivePost(null)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label={activePost.title}
                        onClick={(e) => e.stopPropagation()}
                        className="ml-modal-enter bg-white border border-slate-200 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
                    >
                        <div className="px-6 py-4 bg-[#F6F8FB] border-b border-slate-100 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                                    Public Bulletin
                                </span>
                                <span className="text-xs font-medium text-slate-500 truncate">
                                    {formatDate(activePost.created_at)}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActivePost(null)}
                                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                                aria-label="Close announcement"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-4">
                            {activePost.image_url && (
                                <img
                                    src={getAssetUrl(activePost.image_url)}
                                    alt={activePost.title}
                                    className="w-full max-h-72 object-cover rounded-2xl border border-slate-200/80"
                                />
                            )}
                            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                                {activePost.title}
                            </h2>
                            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                                {activePost.content}
                            </p>
                        </div>

                        <div className="px-6 py-3.5 border-t border-slate-100 bg-white flex items-center justify-between gap-3">
                            <Link
                                to="/register"
                                className="text-xs font-semibold text-[#0F766E] hover:underline"
                            >
                                Register as an OJT Intern →
                            </Link>
                            <button
                                type="button"
                                onClick={() => setActivePost(null)}
                                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PublicAnnouncementsPage;
