const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

export const COOKIE_CONSENT_KEY = 'mentorlog_cookie_consent';
export type CookieConsentChoice = 'essential' | 'all' | null;

export const getCookieConsent = (): CookieConsentChoice => {
    try {
        const val = localStorage.getItem(COOKIE_CONSENT_KEY);
        if (val === 'essential' || val === 'all') return val;
        return null;
    } catch {
        return null;
    }
};

export const setCookieConsent = (choice: 'essential' | 'all') => {
    try {
        localStorage.setItem(COOKIE_CONSENT_KEY, choice);
        window.dispatchEvent(new CustomEvent('mentorlog-consent-updated', { detail: choice }));
    } catch {
        // Storage unavailable
    }
};

let lastTrackedPath = '';
let lastTrackedAt = 0;

/**
 * Privacy-first, zero-PII route pageview tracker.
 * Only transmits aggregate path counts when the user opts into analytics cookies.
 */
export const trackPageView = (pathname: string) => {
    if (getCookieConsent() !== 'all') return;

    // Strip dynamic secret tokens (e.g. /supervisor-signoff/<token>) so no sensitive paths are logged
    const safePath = pathname.startsWith('/supervisor-signoff/')
        ? '/supervisor-signoff/:token'
        : pathname.split('?')[0].slice(0, 120) || '/';

    const now = Date.now();
    if (safePath === lastTrackedPath && now - lastTrackedAt < 5000) return;
    lastTrackedPath = safePath;
    lastTrackedAt = now;

    // Optional Google Analytics hook if VITE_GA_MEASUREMENT_ID is ever configured in Vercel
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag === 'function') {
        gtag('event', 'page_view', { page_path: safePath });
    }

    // First-party aggregate pageview ping (non-blocking, zero PII)
    try {
        const payload = JSON.stringify({
            path: safePath,
            referrer: document.referrer ? new URL(document.referrer).hostname : 'direct',
            viewport: window.innerWidth < 640 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop',
        });

        fetch(`${API_BASE}/api/analytics/pageview`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true,
        }).catch(() => {
            // Silently ignore offline or server-wake telemetry errors
        });
    } catch {
        // Ignore analytics errors
    }
};
