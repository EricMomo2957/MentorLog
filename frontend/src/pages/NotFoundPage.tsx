import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import logoPhoto from '../assets/mentorlogOption.png';
import { ThemeToggle } from '../components/ui/ThemeToggle';

const NotFoundPage = () => {
    const navigate = useNavigate();
    const role = (localStorage.getItem('role') || '').toLowerCase();
    const token = localStorage.getItem('token');
    const homePath = token
        ? role === 'admin'
            ? '/admin-dashboard'
            : '/student-dashboard'
        : '/';
    const homeLabel = token ? 'Back to Dashboard' : 'Back to Home';

    return (
        <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6 font-sans relative">
            <div className="fixed top-4 right-4 z-30">
                <ThemeToggle variant="switch" showLabel />
            </div>
            <div className="ml-modal-enter bg-white border border-slate-200/90 rounded-3xl shadow-xl max-w-md w-full p-8 text-center space-y-5">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-teal-50 border border-teal-200/80 flex items-center justify-center shadow-xs">
                    <img src={logoPhoto} alt="MentorLog" className="w-9 h-9 object-contain" />
                </div>

                <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[11px] font-extrabold uppercase tracking-wider">
                        <Compass className="w-3.5 h-3.5" />
                        Error 404
                    </span>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                        Page Not Found
                    </h1>
                    <p className="text-xs text-slate-500 leading-relaxed">
                        The MentorLog page you’re looking for doesn’t exist or may have been moved.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Go Back</span>
                    </button>
                    <Link
                        to={homePath}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold shadow-xs transition-all"
                    >
                        <Home className="w-3.5 h-3.5" />
                        <span>{homeLabel}</span>
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default NotFoundPage;
