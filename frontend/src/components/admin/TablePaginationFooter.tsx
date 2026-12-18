import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface TablePaginationFooterProps {
    page: number;
    totalPages: number;
    pageSize: number;
    totalItems: number;
    startIndex: number;
    endIndex: number;
    itemLabel?: string;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
}

export const TablePaginationFooter: React.FC<TablePaginationFooterProps> = ({
    page,
    totalPages,
    pageSize,
    totalItems,
    startIndex,
    endIndex,
    itemLabel = 'records',
    onPageChange,
    onPageSizeChange,
}) => {
    // Build compact page number list (max 5 visible bubbles)
    const getVisiblePages = (): number[] => {
        if (totalPages <= 5) {
            return Array.from({ length: totalPages }, (_, i) => i + 1);
        }
        const start = Math.max(1, Math.min(page - 2, totalPages - 4));
        return Array.from({ length: 5 }, (_, i) => start + i);
    };

    const visiblePages = getVisiblePages();

    return (
        <div className="exec-table-footer flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
                <span>Rows:</span>
                <select
                    value={pageSize}
                    onChange={(e) => onPageSizeChange(Number(e.target.value))}
                    className="bg-white border border-slate-200 rounded-full px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-[#0F766E] cursor-pointer"
                >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                </select>
                <span className="tabular-nums">
                    Showing <strong className="text-slate-700">{startIndex}–{endIndex}</strong> of{' '}
                    <strong className="text-slate-700">{totalItems}</strong> {itemLabel}
                </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 w-full sm:w-auto justify-between sm:justify-end">
                <button
                    type="button"
                    onClick={() => onPageChange(Math.max(1, page - 1))}
                    disabled={page <= 1}
                    aria-label="Previous page"
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-medium text-xs disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Previous</span>
                </button>

                <div className="flex items-center gap-1">
                    {visiblePages.map((p) => (
                        <button
                            key={p}
                            type="button"
                            onClick={() => onPageChange(p)}
                            className={`w-7 h-7 rounded-full font-bold text-xs flex items-center justify-center transition-all cursor-pointer tabular-nums ${
                                p === page
                                    ? 'bg-[#0F766E] text-white shadow-xs'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300 hover:text-[#0F766E]'
                            }`}
                        >
                            {p}
                        </button>
                    ))}
                </div>

                <button
                    type="button"
                    onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                    disabled={page >= totalPages}
                    aria-label="Next page"
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-medium text-xs disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    );
};

export interface BulkActionItem {
    label: string;
    onClick: () => void;
    tone?: 'teal' | 'neutral' | 'danger';
}

interface BulkActionBarProps {
    selectedCount: number;
    itemLabel?: string;
    onClear: () => void;
    actions?: BulkActionItem[];
    children?: React.ReactNode;
}

export const BulkActionBar: React.FC<BulkActionBarProps> = ({
    selectedCount,
    itemLabel,
    onClear,
    actions,
    children,
}) => {
    if (selectedCount <= 0) return null;
    const labelText = itemLabel || `item${selectedCount === 1 ? '' : 's'}`;
    return (
        <div className="px-4 py-2.5 bg-teal-50/90 border-b border-teal-200/90 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
            <div className="flex items-center gap-2 text-xs font-bold text-[#134E4A]">
                <span className="px-2.5 py-0.5 rounded-full bg-[#0F766E] text-white tabular-nums">
                    {selectedCount}
                </span>
                <span>{labelText} selected</span>
                <button
                    type="button"
                    onClick={onClear}
                    className="ml-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                    Clear
                </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                {actions?.map((act, idx) => {
                    const cls =
                        act.tone === 'danger'
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : act.tone === 'neutral'
                            ? 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200'
                            : 'bg-[#0F766E] hover:bg-[#134E4A] text-white';
                    return (
                        <button
                            key={idx}
                            type="button"
                            onClick={act.onClick}
                            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold shadow-2xs transition-all cursor-pointer ${cls}`}
                        >
                            {act.label}
                        </button>
                    );
                })}
                {children}
            </div>
        </div>
    );
};
