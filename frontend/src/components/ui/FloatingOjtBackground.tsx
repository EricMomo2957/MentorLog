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
        icon: <Pencil className="w-6 h-6" strokeWidth={1.35} />,
        position: 'top-[12%] left-[4%] sm:left-[5%]',
        tone: 'text-teal-700/60',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-a',
        delay: '0s',
    },
    {
        id: 'table',
        icon: <Table2 className="w-6 h-6" strokeWidth={1.35} />,
        position: 'top-[26%] left-[12%]',
        tone: 'text-slate-400/80',
        size: 'w-10 h-10',
        motion: 'animate-ojt-drift-c',
        delay: '1.2s',
        responsive: 'hidden lg:flex',
    },
    {
        id: 'book-open',
        icon: <BookOpen className="w-6 h-6" strokeWidth={1.35} />,
        position: 'top-[40%] left-[3%] sm:left-[5%]',
        tone: 'text-slate-400/80',
        size: 'w-12 h-12',
        motion: 'animate-ojt-drift-b',
        delay: '0.6s',
    },
    {
        id: 'clock',
        icon: <Clock className="w-5 h-5" strokeWidth={1.35} />,
        position: 'top-[55%] left-[11%]',
        tone: 'text-teal-700/55',
        size: 'w-10 h-10',
        motion: 'animate-ojt-drift-d',
        delay: '2.1s',
        responsive: 'hidden xl:flex',
    },
    {
        id: 'clipboard',
        icon: <ClipboardCheck className="w-6 h-6" strokeWidth={1.35} />,
        position: 'top-[68%] left-[4%] sm:left-[6%]',
        tone: 'text-slate-400/80',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-a',
        delay: '1.8s',
    },
    {
        id: 'briefcase',
        icon: <Briefcase className="w-6 h-6" strokeWidth={1.35} />,
        position: 'bottom-[10%] left-[9%] sm:left-[12%]',
        tone: 'text-teal-700/55',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-c',
        delay: '2.7s',
    },

    // Right Column — Top to Bottom
    {
        id: 'book-marked',
        icon: <BookMarked className="w-6 h-6" strokeWidth={1.35} />,
        position: 'top-[13%] right-[4%] sm:right-[6%]',
        tone: 'text-slate-400/80',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-b',
        delay: '0.4s',
    },
    {
        id: 'certificate',
        icon: <Award className="w-6 h-6" strokeWidth={1.35} />,
        position: 'top-[27%] right-[12%]',
        tone: 'text-teal-700/55',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-d',
        delay: '1.5s',
        responsive: 'hidden lg:flex',
    },
    {
        id: 'graduation-cap',
        icon: <GraduationCap className="w-7 h-7" strokeWidth={1.35} />,
        position: 'top-[43%] right-[3%] sm:right-[5%]',
        tone: 'text-teal-700/60',
        size: 'w-12 h-12',
        motion: 'animate-ojt-drift-a',
        delay: '0.9s',
    },
    {
        id: 'spreadsheet',
        icon: <FileSpreadsheet className="w-5 h-5" strokeWidth={1.35} />,
        position: 'top-[58%] right-[11%]',
        tone: 'text-slate-400/80',
        size: 'w-10 h-10',
        motion: 'animate-ojt-drift-c',
        delay: '2.4s',
        responsive: 'hidden xl:flex',
    },
    {
        id: 'folder-vault',
        icon: <FolderCheck className="w-6 h-6" strokeWidth={1.35} />,
        position: 'top-[71%] right-[4%] sm:right-[6%]',
        tone: 'text-slate-400/80',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-b',
        delay: '1.9s',
    },
    {
        id: 'laptop',
        icon: <Laptop className="w-6 h-6" strokeWidth={1.35} />,
        position: 'bottom-[10%] right-[9%] sm:right-[12%]',
        tone: 'text-teal-700/55',
        size: 'w-11 h-11',
        motion: 'animate-ojt-drift-d',
        delay: '3.1s',
    },

    // Upper & Lower Mid-Outer Accents (kept away from center headings/forms)
    {
        id: 'pen-tool',
        icon: <PenTool className="w-5 h-5" strokeWidth={1.35} />,
        position: 'top-[10%] left-[21%]',
        tone: 'text-slate-400/75',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-d',
        delay: '3.4s',
        responsive: 'hidden md:flex',
    },
    {
        id: 'calendar',
        icon: <CalendarDays className="w-5 h-5" strokeWidth={1.35} />,
        position: 'top-[11%] right-[21%]',
        tone: 'text-teal-700/50',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-c',
        delay: '2.0s',
        responsive: 'hidden md:flex',
    },
    {
        id: 'file-text',
        icon: <FileText className="w-5 h-5" strokeWidth={1.35} />,
        position: 'bottom-[20%] left-[19%]',
        tone: 'text-slate-400/75',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-b',
        delay: '1.1s',
        responsive: 'hidden lg:flex',
    },
    {
        id: 'building',
        icon: <Building2 className="w-5 h-5" strokeWidth={1.35} />,
        position: 'bottom-[21%] right-[19%]',
        tone: 'text-teal-700/50',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-a',
        delay: '2.8s',
        responsive: 'hidden lg:flex',
    },
    {
        id: 'badge-check',
        icon: <BadgeCheck className="w-5 h-5" strokeWidth={1.35} />,
        position: 'bottom-[7%] left-[28%]',
        tone: 'text-slate-400/75',
        size: 'w-9 h-9',
        motion: 'animate-ojt-drift-c',
        delay: '0.7s',
        responsive: 'hidden xl:flex',
    },
    {
        id: 'compass',
        icon: <Compass className="w-5 h-5" strokeWidth={1.35} />,
        position: 'bottom-[7%] right-[28%]',
        tone: 'text-teal-700/50',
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
            <div className="absolute top-[-140px] left-1/2 -translate-x-1/2 w-[820px] h-[440px] bg-teal-500/6 rounded-full blur-[130px]" />
            <div className="absolute bottom-[-120px] right-[-100px] w-[480px] h-[480px] bg-sky-400/7 rounded-full blur-[120px]" />
            <div className="absolute bottom-10 left-[-80px] w-[360px] h-[360px] bg-indigo-400/5 rounded-full blur-[110px]" />

            {/* Ultra-subtle minimalist dot grid */}
            <div
                className="absolute inset-0 opacity-[0.22]"
                style={{
                    backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                }}
            />

            {/* Vague, Minimalist Floating OJT Watermark Icons */}
            {FLOATING_OJT_ICONS.map((item) => (
                <div
                    key={item.id}
                    className={`absolute ${item.position} ${item.size} ${item.tone} ${item.motion} ${
                        item.responsive || 'flex'
                    } items-center justify-center bg-transparent opacity-[0.16] sm:opacity-[0.20] blur-[0.35px] scale-95 sm:scale-100 select-none`}
                    style={{ animationDelay: item.delay }}
                >
                    {item.icon}
                </div>
            ))}
        </div>
    );
};
