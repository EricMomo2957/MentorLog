import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Keyboard, X } from 'lucide-react';

interface ShortcutItem {
    keys: string[];
    label: string;
    detail: string;
}

const SHORTCUTS: ShortcutItem[] = [
    {
        keys: ['Ctrl', 'K'],
        label: 'Quick Jump Command Palette',
        detail: 'Search interns, jump to any portal page, or switch Light/Dark mode (Cmd + K on Mac)',
    },
    {
        keys: ['?'],
        label: 'Keyboard Shortcuts Help',
        detail: 'Open or close this quick keyboard reference card from anywhere',
    },
    {
        keys: ['Esc'],
        label: 'Close Active Overlay',
        detail: 'Dismiss any open modal, mobile navigation drawer, or command palette',
    },
    {
        keys: ['↑', '↓', 'Enter'],
        label: 'Navigate Quick Jump Results',
        detail: 'Move through command palette matches and open the highlighted item',
    },
    {
        keys: ['Tab'],
        label: 'Skip to Main Content',
        detail: 'Press Tab at the top of any portal page to reveal the accessibility skip link',
    },
];

const isTypingTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
    if (target.isContentEditable) return true;
    return Boolean(target.closest('[contenteditable="true"]'));
};

export const openKeyboardShortcutsModal = () => {
    window.dispatchEvent(new CustomEvent('mentorlog:open-shortcuts'));
};

export const KeyboardShortcutsModal: React.FC = () => {
    const [open, setOpen] = useState(false);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && open) {
                setOpen(false);
                return;
            }
            if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
                if (isTypingTarget(e.target)) return;
                e.preventDefault();
                setOpen((prev) => !prev);
            }
        };

        const handleOpenEvent = () => setOpen(true);

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('mentorlog:open-shortcuts', handleOpenEvent);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('mentorlog:open-shortcuts', handleOpenEvent);
        };
    }, [open]);

    if (!open) return null;

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label="MentorLog keyboard shortcuts"
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs print:hidden"
            onClick={() => setOpen(false)}
        >
            <div
                className="ml-modal-enter bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                            <Keyboard className="w-4.5 h-4.5" />
                        </div>
                        <div>
                            <h2 className="text-sm font-extrabold text-slate-900 leading-tight">
                                Keyboard Shortcuts
                            </h2>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Navigate MentorLog faster without leaving the keyboard
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label="Close keyboard shortcuts"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-4 divide-y divide-slate-100">
                    {SHORTCUTS.map((item) => (
                        <div
                            key={item.label}
                            className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-4"
                        >
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900">{item.label}</p>
                                <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                                    {item.detail}
                                </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0 pt-0.5">
                                {item.keys.map((k, idx) => (
                                    <React.Fragment key={`${item.label}-${k}`}>
                                        {idx > 0 && (
                                            <span className="text-[10px] font-semibold text-slate-400">+</span>
                                        )}
                                        <kbd className="inline-flex items-center justify-center min-w-[24px] px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200/90 text-[10.5px] font-bold text-slate-700 font-mono shadow-2xs">
                                            {k}
                                        </kbd>
                                    </React.Fragment>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                        Press <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono font-bold text-[10px]">?</kbd> anytime to toggle
                    </span>
                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="font-semibold text-[#0F766E] hover:underline cursor-pointer"
                    >
                        Done
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};
