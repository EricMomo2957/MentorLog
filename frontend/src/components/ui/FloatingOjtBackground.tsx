import React from 'react';
import {
    Award,
    BadgeCheck,
    BookMarked,
    BookOpen,
    Briefcase,
    Building2,
    CalendarDays,
    ClipboardCheck,
    Clock,
    Compass,
    FileSpreadsheet,
    FileText,
    FolderCheck,
    GraduationCap,
    Laptop,
    Pencil,
    PenTool,
    Table2,
} from 'lucide-react';

interface FloatingIconItem {
    id: string;
    icon: React.ReactNode;
    position: string;
    tone: string;
    size: string;
    motion: string;
    delay: string;
    responsive?: string;
}

const FLOATING_OJT_ICONS: FloatingIconItem[] = [
    // Left Column — Top to Bottom
    {
        id: 'pencil',
        icon: <Pencil className="w-5 h-5" />,
        position: 'top-[12%] left-[4%] sm:left-[5%]',
        tone: 'bg-teal-50/90 border-teal-200/80 text-[#0F766E]',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-a',
        delay: '0s',
    },
    {
        id: 'table',
        icon: <Table2 className="w-5 h-5" />,
        position: 'top-[26%] left-[12%]',
        tone: 'bg-sky-50/90 border-sky-200/80 text-sky-600',
        size: 'w-10 h-10',
        motion: 'animate-ojt-drift-c',
        delay: '1.2s',
        responsive: 'hidden lg:flex',
    },
    {
        id: 'book-open',
        icon: <BookOpen className="w-5 h-5" />,
        position: 'top-[40%] left-[3%] sm:left-[5%]',
        tone: 'bg-indigo-50/90 border-indigo-200/80 text-indigo-600',
        size: 'w-12 h-12',
        motion: 'animate-ojt-drift-b',
        delay: '0.6s',
    },
    {
        id: 'clock',
        icon: <Clock className="w-5 h-5" />,
        position: 'top-[55%] left-[11%]',
        tone: 'bg-emerald-50/90 border-emerald-200/80 text-emerald-600',
        size: 'w-10 h-10',
        motion: 'animate-ojt-drift-d',
        delay: '2.1s',
        responsive: 'hidden xl:flex',
    },
    {
        id: 'clipboard',
        icon: <ClipboardCheck className="w-5 h-5" />,
        position: 'top-[68%] left-[4%] sm:left-[6%]',
        tone: 'bg-teal-50/90 border-teal-200/80 text-[#0F766E]',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-a',
        delay: '1.8s',
    },
    {
        id: 'briefcase',
        icon: <Briefcase className="w-5 h-5" />,
        position: 'bottom-[10%] left-[9%] sm:left-[12%]',
        tone: 'bg-amber-50/90 border-amber-200/80 text-amber-600',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-c',
        delay: '2.7s',
    },

    // Right Column — Top to Bottom
    {
        id: 'book-marked',
        icon: <BookMarked className="w-5 h-5" />,
        position: 'top-[13%] right-[4%] sm:right-[6%]',
        tone: 'bg-sky-50/90 border-sky-200/80 text-sky-600',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-b',
        delay: '0.4s',
    },
    {
        id: 'certificate',
        icon: <Award className="w-5 h-5" />,
        position: 'top-[27%] right-[12%]',
        tone: 'bg-amber-50/90 border-amber-200/80 text-amber-600',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-d',
        delay: '1.5s',
        responsive: 'hidden lg:flex',
    },
    {
        id: 'graduation-cap',
        icon: <GraduationCap className="w-6 h-6" />,
        position: 'top-[43%] right-[3%] sm:right-[5%]',
        tone: 'bg-teal-50/90 border-teal-200/80 text-[#0F766E]',
        size: 'w-12 h-12',
        motion: 'animate-ojt-drift-a',
        delay: '0.9s',
    },
    {
        id: 'spreadsheet',
        icon: <FileSpreadsheet className="w-5 h-5" />,
        position: 'top-[58%] right-[11%]',
        tone: 'bg-indigo-50/90 border-indigo-200/80 text-indigo-600',
        size: 'w-10 h-10',
        motion: 'animate-ojt-drift-c',
        delay: '2.4s',
        responsive: 'hidden xl:flex',
    },
    {
        id: 'folder-vault',
        icon: <FolderCheck className="w-5 h-5" />,
        position: 'top-[71%] right-[4%] sm:right-[6%]',
        tone: 'bg-emerald-50/90 border-emerald-200/80 text-emerald-600',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-b',
        delay: '1.9s',
    },
    {
        id: 'laptop',
        icon: <Laptop className="w-5 h-5" />,
        position: 'bottom-[10%] right-[9%] sm:right-[12%]',
        tone: 'bg-teal-50/90 border-teal-200/80 text-[#0F766E]',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-d',
        delay: '3.1s',
    },

    // Upper & Lower Mid-Outer Accents (kept away from center headings/forms)
    {
        id: 'pen-tool',
        icon: <PenTool className="w-4 h-4" />,
        position: 'top-[10%] left-[21%]',
        tone: 'bg-indigo-50/85 border-indigo-200/75 text-indigo-500',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-d',
        delay: '3.4s',
        responsive: 'hidden md:flex',
    },
    {
        id: 'calendar',
        icon: <CalendarDays className="w-4 h-4" />,
        position: 'top-[11%] right-[21%]',
        tone: 'bg-emerald-50/85 border-emerald-200/75 text-emerald-600',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-c',
        delay: '2.0s',
        responsive: 'hidden md:flex',
    },
    {
        id: 'file-text',
        icon: <FileText className="w-4 h-4" />,
        position: 'bottom-[20%] left-[19%]',
        tone: 'bg-sky-50/85 border-sky-200/75 text-sky-600',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-b',
        delay: '1.1s',
        responsive: 'hidden lg:flex',
    },
    {
        id: 'building',
        icon: <Building2 className="w-4 h-4" />,
        position: 'bottom-[21%] right-[19%]',
        tone: 'bg-teal-50/85 border-teal-200/75 text-[#0F766E]',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-a',
        delay: '2.8s',
        responsive: 'hidden lg:flex',
    },
    {
        id: 'badge-check',
        icon: <BadgeCheck className="w-4 h-4" />,
        position: 'bottom-[7%] left-[28%]',
        tone: 'bg-emerald-50/85 border-emerald-200/75 text-emerald-600',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-c',
        delay: '0.7s',
        responsive: 'hidden xl:flex',
    },
    {
        id: 'compass',
        icon: <Compass className="w-4 h-4" />,
        position: 'bottom-[7%] right-[28%]',
        tone: 'bg-amber-50/85 border-amber-200/75 text-amber-600',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-b',
        delay: '3.6s',
        responsive: 'hidden xl:flex',
    },
];

export const FloatingOjtBackground: React.FC = () => {
    return (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
            {/* Minimalist Soft Ambient Glows on #F6F8FB */}
            <div className="absolute top-[-140px] left-1/2 -translate-x-1/2 w-[820px] h-[440px] bg-teal-500/8 rounded-full blur-[130px]" />
            <div className="absolute bottom-[-120px] right-[-100px] w-[480px] h-[480px] bg-sky-400/9 rounded-full blur-[120px]" />
            <div className="absolute bottom-10 left-[-80px] w-[360px] h-[360px] bg-indigo-400/7 rounded-full blur-[110px]" />

            {/* Ultra-subtle minimalist dot grid */}
            <div
                className="absolute inset-0 opacity-[0.35]"
                style={{
                    backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                }}
            />

            {/* Clear, Cute Floating OJT Icons */}
            {FLOATING_OJT_ICONS.map((item) => (
                <div
                    key={item.id}
                    className={`absolute ${item.position} ${item.size} ${item.tone} ${item.motion} ${
                        item.responsive || 'flex'
                    } items-center justify-center rounded-2xl border shadow-[0_6px_20px_-6px_rgba(15,118,110,0.16)] backdrop-blur-[2px] opacity-55 sm:opacity-75 scale-90 sm:scale-100`}
                    style={{ animationDelay: item.delay }}
                >
                    {item.icon}
                </div>
            ))}
        </div>
    );
};
