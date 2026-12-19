import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastInput {
    type?: ToastType;
    title?: string;
    message: string;
    durationMs?: number;
}

interface ToastItem extends Required<Pick<ToastInput, 'type' | 'message'>> {
    id: number;
    title?: string;
    durationMs: number;
}

interface ToastContextValue {
    toast: (input: ToastInput | string) => void;
    dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

// Lightweight global event bridge so route guards or helpers outside hooks can fire toasts
type ToastListener = (input: ToastInput) => void;
const listeners = new Set<ToastListener>();

export const notifyToast = (input: ToastInput | string) => {
    const normalized: ToastInput = typeof input === 'string' ? { message: input } : input;
    listeners.forEach((fn) => fn(normalized));
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [items, setItems] = useState<ToastItem[]>([]);

    const dismiss = useCallback((id: number) => {
        setItems((prev) => prev.filter((item) => item.id !== id));
    }, []);

    const toast = useCallback(
        (input: ToastInput | string) => {
            const normalized: ToastInput = typeof input === 'string' ? { message: input } : input;
            const id = Date.now() + Math.floor(Math.random() * 10000);
            const durationMs = normalized.durationMs ?? 3800;
            const entry: ToastItem = {
                id,
                type: normalized.type ?? 'info',
                title: normalized.title,
                message: normalized.message,
                durationMs,
            };

            setItems((prev) => [...prev.slice(-3), entry]);
            window.setTimeout(() => {
                setItems((prev) => prev.filter((item) => item.id !== id));
            }, durationMs);
        },
        []
    );

    useEffect(() => {
        const listener: ToastListener = (input) => toast(input);
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    }, [toast]);

    const getTone = (type: ToastType) => {
        switch (type) {
            case 'success':
                return {
                    icon: <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />,
                    ring: 'border-emerald-200/90',
                    bar: 'bg-emerald-500',
                };
            case 'error':
                return {
                    icon: <XCircle className="w-4.5 h-4.5 text-rose-600 shrink-0" />,
                    ring: 'border-rose-200/90',
                    bar: 'bg-rose-500',
                };
            case 'warning':
                return {
                    icon: <AlertTriangle className="w-4.5 h-4.5 text-amber-600 shrink-0" />,
                    ring: 'border-amber-200/90',
                    bar: 'bg-amber-500',
                };
            default:
                return {
                    icon: <Info className="w-4.5 h-4.5 text-[#0F766E] shrink-0" />,
                    ring: 'border-teal-200/90',
                    bar: 'bg-[#0F766E]',
                };
        }
    };

    return (
        <ToastContext.Provider value={{ toast, dismiss }}>
            {children}
            {items.length > 0 && (
                <div
                    className="fixed top-4 right-4 z-110 flex flex-col gap-2.5 w-[340px] max-w-[calc(100vw-2rem)] pointer-events-none print:hidden"
                    role="status"
                    aria-live="polite"
                >
                    {items.map((item) => {
                        const tone = getTone(item.type);
                        return (
                            <div
                                key={item.id}
                                className={`pointer-events-auto bg-white border ${tone.ring} rounded-2xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200`}
                            >
                                <div className="p-3.5 flex items-start gap-2.5">
                                    <div className="mt-0.5">{tone.icon}</div>
                                    <div className="flex-1 min-w-0">
                                        {item.title && (
                                            <p className="text-xs font-bold text-slate-900 leading-tight mb-0.5">
                                                {item.title}
                                            </p>
                                        )}
                                        <p className="text-xs text-slate-600 leading-relaxed">{item.message}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => dismiss(item.id)}
                                        aria-label="Dismiss notification"
                                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <div className={`h-0.5 w-full ${tone.bar} opacity-75`} />
                            </div>
                        );
                    })}
                </div>
            )}
        </ToastContext.Provider>
    );
};

export const useToast = (): ToastContextValue => {
    const ctx = useContext(ToastContext);
    if (!ctx) {
        return {
            toast: notifyToast,
            dismiss: () => undefined,
        };
    }
    return ctx;
};
