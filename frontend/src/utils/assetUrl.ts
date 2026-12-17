import api from '../services/api';

/**
 * Resolves relative upload paths (e.g. `/uploads/profiles/...`) against the
 * configured backend origin (Render in production, localhost:5000 in dev).
 */
export const getBackendOrigin = (): string => {
    const base =
        (import.meta as any).env?.VITE_API_URL ||
        api.defaults.baseURL ||
        'http://localhost:5000/api';
    return String(base).replace(/\/api\/?$/i, '').replace(/\/$/, '');
};

export const getAssetUrl = (path?: string | null): string => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:') || path.startsWith('blob:')) {
        return path;
    }
    const clean = path.replace(/\\/g, '/');
    const normalized = clean.startsWith('/') ? clean : `/${clean}`;
    return `${getBackendOrigin()}${normalized}`;
};
