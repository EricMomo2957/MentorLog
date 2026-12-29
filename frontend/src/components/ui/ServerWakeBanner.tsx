import React, { useEffect, useState } from 'react';
import { Cloud, Loader2 } from 'lucide-react';

export const ServerWakeBanner: React.FC = () => {
    const [isWaking, setIsWaking] = useState(false);

    useEffect(() => {
        const handler = (e: Event) => {
            const detail = (e as CustomEvent<{ waking: boolean }>).detail;
            setIsWaking(Boolean(detail?.waking));
        };
        window.addEventListener('mentorlog_server_waking', handler);
        return () => window.removeEventListener('mentorlog_server_waking', handler);
    }, []);

    if (!isWaking) return null;

    return (
        <div
            role="status"
            aria-live="polite"
            className="ml-modal-enter fixed top-4 left-1/2 -translate-x-1/2 z-[120] print:hidden px-4 py-2.5 rounded-full bg-[#134E4A] text-white shadow-xl border border-teal-400/30 flex items-center gap-2.5 text-xs font-semibold max-w-[92vw]"
        >
            <Loader2 className="w-4 h-4 animate-spin text-teal-300 shrink-0" />
            <Cloud className="w-3.5 h-3.5 text-teal-200 shrink-0 hidden sm:block" />
            <span className="truncate">
                Waking up MentorLog cloud server — first morning load may take 20–40 seconds...
            </span>
        </div>
    );
};
