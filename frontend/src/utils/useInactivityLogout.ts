import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { getAdminSettings, syncAdminSettingsFromServer, type AdminSettingsState } from '../pages/admin/AdminSettings';
import { useToast } from '../components/ui/ToastProvider';

const LAST_ACTIVITY_KEY = 'mentorlog_last_activity';

/**
 * Enforces the Admin "Force Inactivity Timeout" policy across Student & Admin portals.
 * Tracks real user interaction (mouse, keyboard, touch, scroll) and automatically logs out
 * dormant sessions once `inactivityTimeoutHours` elapses.
 */
export function useInactivityLogout() {
    const navigate = useNavigate();
    const { toast } = useToast();
    const settingsRef = useRef<AdminSettingsState>(getAdminSettings());
    const loggingOutRef = useRef(false);

    useEffect(() => {
        // Initialize last activity timestamp on mount
        localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));

        // Pull authoritative settings from PostgreSQL
        syncAdminSettingsFromServer().then((loaded) => {
            settingsRef.current = loaded;
        });

        const handleSettingsUpdate = (e: Event) => {
            const detail = (e as CustomEvent<AdminSettingsState>).detail;
            settingsRef.current = detail || getAdminSettings();
        };

        let lastRecorded = Date.now();
        const recordActivity = () => {
            const now = Date.now();
            // Throttle localStorage writes to once every 15 seconds
            if (now - lastRecorded > 15_000) {
                lastRecorded = now;
                localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
            }
        };

        const checkInactivity = async () => {
            if (loggingOutRef.current) return;
            const token = localStorage.getItem('token');
            if (!token) return;

            const current = settingsRef.current;
            if (!current.autoLogout) return;

            const hours = Math.max(1, Number(current.inactivityTimeoutHours) || 12);
            const timeoutMs = hours * 60 * 60 * 1000;
            const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || Date.now());

            if (Date.now() - lastActivity >= timeoutMs) {
                loggingOutRef.current = true;
                try {
                    await api.post('/auth/logout');
                } catch {
                    // Proceed with client logout even if server call fails
                }
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                localStorage.removeItem('userId');
                localStorage.removeItem('role');
                localStorage.removeItem('userName');
                localStorage.removeItem(LAST_ACTIVITY_KEY);
                toast({
                    type: 'info',
                    title: 'Session Timed Out',
                    message: `Session timed out after ${hours}h of inactivity. Please sign in again.`,
                });
                navigate('/login?reason=timeout', { replace: true });
            }
        };

        const events: Array<keyof WindowEventMap> = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
        events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));
        window.addEventListener('mentorlog_settings_updated', handleSettingsUpdate);

        const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
                checkInactivity();
            }
        };
        document.addEventListener('visibilitychange', handleVisibility);

        const interval = window.setInterval(checkInactivity, 60_000);

        return () => {
            events.forEach((evt) => window.removeEventListener(evt, recordActivity));
            window.removeEventListener('mentorlog_settings_updated', handleSettingsUpdate);
            document.removeEventListener('visibilitychange', handleVisibility);
            window.clearInterval(interval);
        };
    }, [navigate, toast]);
}
