import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';

export interface ConfirmOptions {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    tone?: 'danger' | 'teal';
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export const useConfirm = (): ConfirmFn => {
    const ctx = useContext(ConfirmContext);
    if (!ctx) {
        return async (opts) => window.confirm(opts.message);
    }
    return ctx;
};

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [request, setRequest] = useState<{
        options: ConfirmOptions;
        resolve: (value: boolean) => void;
    } | null>(null);

    const confirm = useCallback<ConfirmFn>((options) => {
        return new Promise<boolean>((resolve) => {
            setRequest({ options, resolve });
        });
    }, []);

    const handleClose = useCallback(
        (result: boolean) => {
            if (!request) return;
            request.resolve(result);
            setRequest(null);
        },
        [request]
    );

    useEffect(() => {
        if (!request) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') handleClose(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [request, handleClose]);

    const isDanger = (request?.options.tone ?? 'danger') === 'danger';

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}
            {request && (
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs animate-in fade-in duration-150"
                    onClick={() => handleClose(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        className="ml-modal-enter bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-5"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <div
                                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                                        isDanger
                                            ? 'bg-rose-50 text-rose-600 border-rose-200'
                                            : 'bg-teal-50 text-[#0F766E] border-teal-200'
                                    }`}
                                >
                                    {isDanger ? (
                                        <AlertTriangle className="w-5 h-5" />
                                    ) : (
                                        <ShieldAlert className="w-5 h-5" />
                                    )}
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                                        {request.options.title}
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                        {request.options.message}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleClose(false)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
                                aria-label="Close dialog"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => handleClose(false)}
                                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                            >
                                {request.options.cancelLabel || 'Cancel'}
                            </button>
                            <button
                                type="button"
                                autoFocus
                                onClick={() => handleClose(true)}
                                className={`px-4 py-2 rounded-xl text-white text-xs font-bold shadow-xs transition-all cursor-pointer ${
                                    isDanger
                                        ? 'bg-rose-600 hover:bg-rose-700'
                                        : 'bg-[#0F766E] hover:bg-[#134E4A]'
                                }`}
                            >
                                {request.options.confirmLabel || (isDanger ? 'Yes, Delete' : 'Confirm')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ConfirmContext.Provider>
    );
};
