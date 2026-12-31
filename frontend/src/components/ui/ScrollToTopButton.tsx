import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export const ScrollToTopButton: React.FC = () => {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onScroll = () => {
            setVisible(window.scrollY > 320);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const handleScrollTop = () => {
        const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({
            top: 0,
            behavior: prefersReduced ? 'auto' : 'smooth',
        });
    };

    return (
        <button
            type="button"
            onClick={handleScrollTop}
            aria-label="Back to top"
            title="Back to top"
            className={`fixed bottom-20 left-4 lg:bottom-6 lg:left-6 z-40 w-11 h-11 rounded-full bg-[#0F766E] hover:bg-[#134E4A] text-white shadow-[0_10px_24px_-6px_rgba(15,118,110,0.55)] ring-2 ring-white/80 dark:ring-slate-900/80 flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95 print:hidden ${
                visible
                    ? 'opacity-100 translate-y-0 pointer-events-auto'
                    : 'opacity-0 translate-y-4 pointer-events-none'
            }`}
        >
            <ArrowUp className="w-4.5 h-4.5 stroke-[2.5]" />
        </button>
    );
};
