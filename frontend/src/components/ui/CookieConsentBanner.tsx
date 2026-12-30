import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import { COOKIE_CONSENT_KEY, getCookieConsent, setCookieConsent } from '../../utils/siteAnalytics';

export const CookieConsentBanner: React.FC = () => {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const existing = getCookieConsent();
        if (!existing) {
            const timer = window.setTimeout(() => setVisible(true), 600);
            return () => window.clearTimeout(timer);
        }
    }, []);

    const handleChoice = (choice: 'essential' | 'all') => {
        setCookieConsent(choice);
        setVisible(false);
    };

    if (!visible) return null;

    return (
        <aside
            role="dialog"
            aria-label="Cookie and storage preferences"
            aria-live="polite"
            data-consent-key={COOKIE_CONSENT_KEY}
            className="fixed bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-md z-50 ml-modal-enter"
        >
            <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_12px_36px_-10px_rgba(15,23,42,0.18)]">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-[#F0FDFA] border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                            <Cookie className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-xs font-bold text-slate-900 tracking-tight">
                                Cookie &amp; Privacy Preferences
                            </h2>
                            <p className="text-[11px] font-medium text-slate-500">
                                Zero third-party ads or data sharing
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleChoice('essential')}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                        aria-label="Dismiss and keep essential cookies only"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>

                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                    MentorLog uses essential storage for sign-in sessions and theme settings, plus optional privacy-first page analytics to improve OJT workflows. Read our{' '}
                    <Link to="/privacy" className="text-[#0F766E] font-semibold hover:underline">
                        Privacy Policy
                    </Link>
                    .
                </p>

                <div className="mt-3.5 flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => handleChoice('essential')}
                        className="flex-1 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                        Essential Only
                    </button>
                    <button
                        type="button"
                        onClick={() => handleChoice('all')}
                        className="flex-1 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#134E4A] transition-colors shadow-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Accept All</span>
                    </button>
                </div>
            </div>
        </aside>
    );
};
