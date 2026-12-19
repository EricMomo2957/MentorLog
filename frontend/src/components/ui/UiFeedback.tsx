import React, { useState, useEffect } from 'react';
import { ArrowUp, Inbox } from 'lucide-react';

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({
    rows = 5,
    cols = 5,
}) => (
    <div className="p-5 space-y-3 animate-pulse">
        <div className="h-9 bg-teal-900/10 rounded-xl w-full" />
        {Array.from({ length: rows }).map((_, rIdx) => (
            <div
                key={rIdx}
                className="grid gap-4 items-center py-2.5 px-2 border-b border-slate-100 last:border-b-0"
                style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
                {Array.from({ length: cols }).map((__, cIdx) => (
                    <div
                        key={cIdx}
                        className={`h-3.5 rounded-full bg-slate-200/80 ${
                            cIdx === 0 ? 'w-3/4' : cIdx === cols - 1 ? 'w-1/2 ml-auto' : 'w-5/6'
                        }`}
                    />
                ))}
            </div>
        ))}
    </div>
);

export const CardSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {Array.from({ length: count }).map((_, idx) => (
            <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3"
            >
                <div className="h-3 w-24 bg-slate-200 rounded-full" />
                <div className="h-7 w-16 bg-slate-200 rounded-lg" />
                <div className="h-2.5 w-32 bg-slate-100 rounded-full" />
            </div>
        ))}
    </div>
);

export const EmptyState: React.FC<{
    title: string;
    description?: string;
    actionLabel?: string;
    onAction?: () => void;
    icon?: React.ReactNode;
}> = ({ title, description, actionLabel, onAction, icon }) => (
    <div className="py-14 px-6 text-center flex flex-col items-center justify-center space-y-2.5">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center">
            {icon || <Inbox className="w-5 h-5" />}
        </div>
        <h4 className="text-sm font-bold text-slate-800">{title}</h4>
        {description && (
            <p className="text-xs text-slate-500 max-w-sm leading-relaxed">{description}</p>
        )}
        {actionLabel && onAction && (
            <button
                type="button"
                onClick={onAction}
                className="mt-1 px-4 py-2 rounded-full bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
                {actionLabel}
            </button>
        )}
    </div>
);

export const ScrollToTopButton: React.FC = () => {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onScroll = () => setVisible(window.scrollY > 360);
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    if (!visible) return null;

    return (
        <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            title="Back to top"
            aria-label="Scroll to top"
            className="fixed bottom-20 left-4 lg:bottom-6 lg:left-6 z-40 w-10 h-10 rounded-full bg-[#0F766E] hover:bg-[#134E4A] text-white shadow-lg shadow-teal-900/25 flex items-center justify-center transition-all hover:-translate-y-0.5 cursor-pointer animate-in fade-in duration-150 print:hidden"
        >
            <ArrowUp className="w-4 h-4" />
        </button>
    );
};
