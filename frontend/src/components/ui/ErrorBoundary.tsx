import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface ErrorBoundaryState {
    hasError: boolean;
    errorMessage: string;
}

export class ErrorBoundary extends React.Component<
    { children: React.ReactNode },
    ErrorBoundaryState
> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, errorMessage: '' };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return {
            hasError: true,
            errorMessage: error?.message || 'An unexpected interface error occurred.',
        };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('MentorLog UI ErrorBoundary caught:', error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-5">
                    <div className="ml-modal-enter max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 shadow-lg text-center space-y-4">
                        <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-lg font-extrabold text-slate-900">Something went wrong</h1>
                            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                MentorLog hit an unexpected display error. Your saved OJT data is safe.
                            </p>
                            {this.state.errorMessage && (
                                <p className="mt-2 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-600 break-words">
                                    {this.state.errorMessage}
                                </p>
                            )}
                        </div>
                        <div className="flex items-center justify-center gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => window.location.reload()}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold cursor-pointer"
                            >
                                <RefreshCw className="w-3.5 h-3.5" /> Reload Page
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    window.location.href = '/';
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                            >
                                <Home className="w-3.5 h-3.5" /> Home
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}
