import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'mentorlog_pwa_dismissed_at';
const DISMISS_DAYS = 14;

export const PwaInstallBanner = () => {
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [showIosHint, setShowIosHint] = useState(false);
    const [visible, setVisible] = useState(false);
    const [installing, setInstalling] = useState(false);

    useEffect(() => {
        // Don't show if already running as installed standalone PWA
        const isStandalone =
            window.matchMedia('(display-mode: standalone)').matches ||
            (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
        if (isStandalone) return;

        // Respect recent dismissal
        const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || '0');
        if (dismissedAt && Date.now() - dismissedAt < DISMISS_DAYS * 86400_000) {
            return;
        }

        const onBeforeInstallPrompt = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
            setVisible(true);
        };

        const onAppInstalled = () => {
            setVisible(false);
            setDeferredPrompt(null);
        };

        window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
        window.addEventListener('appinstalled', onAppInstalled);

        // iOS Safari detection (no beforeinstallprompt event on iOS)
        const ua = window.navigator.userAgent;
        const isIos = /iPad|iPhone|iPod/.test(ua) && !(window as Window & { MSStream?: unknown }).MSStream;
        const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
        if (isIos && isSafari) {
            setShowIosHint(true);
            setVisible(true);
        }

        return () => {
            window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
            window.removeEventListener('appinstalled', onAppInstalled);
        };
    }, []);

    const handleDismiss = () => {
        localStorage.setItem(DISMISS_KEY, String(Date.now()));
        setVisible(false);
    };

    const handleInstall = async () => {
        if (!deferredPrompt) return;
        setInstalling(true);
        try {
            await deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === 'accepted') {
                setVisible(false);
            }
        } catch {
            // User cancelled or browser blocked prompt
        } finally {
            setInstalling(false);
            setDeferredPrompt(null);
        }
    };

    if (!visible) return null;

    return (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-40 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="bg-white border border-teal-200/90 rounded-2xl p-3.5 shadow-[0_12px_32px_-8px_rgba(15,118,110,0.22)] flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-slate-900 leading-tight">
                            Install MentorLog App
                        </h4>
                        <button
                            type="button"
                            onClick={handleDismiss}
                            className="p-0.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                            aria-label="Dismiss install prompt"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    {showIosHint ? (
                        <p className="text-[11px] text-slate-500 leading-relaxed mt-1">
                            Tap <Share className="w-3 h-3 inline text-[#0F766E] mx-0.5 -mt-0.5" />{' '}
                            <strong className="text-slate-700">Share</strong> then{' '}
                            <strong className="text-slate-700">Add to Home Screen</strong> for 1-tap OJT clock-in.
                        </p>
                    ) : (
                        <>
                            <p className="text-[11px] text-slate-500 leading-relaxed mt-1">
                                Add MentorLog to your home screen for faster mobile clock-in and instant portal access.
                            </p>
                            <div className="mt-2.5 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleInstall}
                                    disabled={installing}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>{installing ? 'Installing...' : 'Add to Home Screen'}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDismiss}
                                    className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                                >
                                    Not now
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
