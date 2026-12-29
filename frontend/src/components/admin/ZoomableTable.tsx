import React, { useState, useRef, useCallback } from 'react';
import { ZoomIn, ZoomOut, Search, X } from 'lucide-react';

interface ZoomableTableProps {
    children: React.ReactNode;
    defaultZoom?: number;
    minZoom?: number;
    maxZoom?: number;
    step?: number;
    label?: string;
    toolbarLeft?: React.ReactNode;
    toolbarRight?: React.ReactNode;
    searchValue?: string;
    onSearchChange?: (value: string) => void;
    searchPlaceholder?: string;
}

/**
 * Wraps any Admin table with an executive unified toolbar:
 * Left: filter pills or section label
 * Right: sleek zoom pill ([ 🔍-  100%  🔍+  Fit ]) + optional integrated search input
 */
export const ZoomableTable: React.FC<ZoomableTableProps> = ({
    children,
    defaultZoom = 100,
    minZoom = 60,
    maxZoom = 130,
    step = 5,
    label,
    toolbarLeft,
    toolbarRight,
    searchValue,
    onSearchChange,
    searchPlaceholder = 'Search records...',
}) => {
    const [zoom, setZoom] = useState<number>(defaultZoom);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const innerRef = useRef<HTMLDivElement>(null);

    const handleZoomOut = useCallback(() => {
        setZoom((prev) => Math.max(minZoom, prev - step));
    }, [minZoom, step]);

    const handleZoomIn = useCallback(() => {
        setZoom((prev) => Math.min(maxZoom, prev + step));
    }, [maxZoom, step]);

    const handleReset = useCallback(() => {
        setZoom(100);
    }, []);

    const handleFit = useCallback(() => {
        const container = scrollContainerRef.current;
        const inner = innerRef.current;
        if (!container || !inner) {
            setZoom(100);
            return;
        }

        const tableEl = inner.querySelector('table');
        if (!tableEl) {
            setZoom(100);
            return;
        }

        const containerWidth = container.clientWidth;
        const currentFactor = zoom / 100;
        const renderedWidth = tableEl.getBoundingClientRect().width;
        const naturalWidth = Math.max(tableEl.scrollWidth, renderedWidth / (currentFactor || 1));

        if (!naturalWidth || naturalWidth <= containerWidth) {
            setZoom(100);
            return;
        }

        const rawFit = Math.floor((containerWidth / naturalWidth) * 100);
        const clamped = Math.max(minZoom, Math.min(100, rawFit));
        setZoom(clamped);
    }, [zoom, minZoom]);

    const hasSearch = typeof onSearchChange === 'function';

    return (
        <div>
            {/* Unified Executive Toolbar: Filter Pills (Left) + Zoom Pill & Search (Right) */}
            <div className="ml-page-enter px-3 sm:px-4 py-2.5 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    {toolbarLeft ? (
                        toolbarLeft
                    ) : label ? (
                        <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 tracking-tight">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0F766E]" />
                            {label}
                        </span>
                    ) : (
                        <span className="text-[11px] font-medium text-slate-400">
                            Table View
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto sm:ml-auto">
                    {/* Pill Zoom Control: [ 🔍-  100%  🔍+  Fit ] */}
                    <div
                        className="inline-flex items-center gap-2 bg-slate-100/90 border border-slate-200/80 rounded-full px-3 py-1 shadow-2xs select-none"
                        role="group"
                        aria-label="Table zoom controls"
                    >
                        <button
                            type="button"
                            onClick={handleZoomOut}
                            disabled={zoom <= minZoom}
                            title={`Zoom Out (-${step}%)`}
                            aria-label="Zoom out table"
                            className="p-0.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-white/80 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                            <ZoomOut className="w-3.5 h-3.5" />
                        </button>

                        <button
                            type="button"
                            onClick={handleReset}
                            title="Click to reset zoom to 100%"
                            className="text-[11.5px] font-bold text-slate-700 hover:text-[#0F766E] tabular-nums min-w-[36px] text-center transition-colors cursor-pointer"
                        >
                            {zoom}%
                        </button>

                        <button
                            type="button"
                            onClick={handleZoomIn}
                            disabled={zoom >= maxZoom}
                            title={`Zoom In (+${step}%)`}
                            aria-label="Zoom in table"
                            className="p-0.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-white/80 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                            <ZoomIn className="w-3.5 h-3.5" />
                        </button>

                        <span className="w-px h-3.5 bg-slate-200/90" aria-hidden="true" />

                        <button
                            type="button"
                            onClick={handleFit}
                            title="Auto-fit table to screen width"
                            className="text-[11.5px] font-extrabold text-[#0F766E] hover:text-[#134E4A] px-0.5 transition-colors cursor-pointer"
                        >
                            Fit
                        </button>
                    </div>

                    {/* Optional Integrated Pill Search Box (matching enterprise screenshot) */}
                    {hasSearch && (
                        <div className="relative w-full sm:w-56">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchValue ?? ''}
                                onChange={(e) => onSearchChange?.(e.target.value)}
                                placeholder={searchPlaceholder}
                                className="w-full bg-[#F6F8FB] border border-slate-200/90 rounded-full pl-8 pr-7 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:bg-white focus:border-[#0F766E] transition-all"
                            />
                            {searchValue && (
                                <button
                                    type="button"
                                    onClick={() => onSearchChange?.('')}
                                    aria-label="Clear search"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            )}
                        </div>
                    )}

                    {toolbarRight}
                </div>
            </div>

            {/* Mobile Horizontal Swipe Helper */}
            <div className="sm:hidden px-3 py-1.5 bg-[#F6F8FB] border-b border-slate-100 flex items-center justify-between text-[10.5px] text-slate-400 font-medium">
                <span>Swipe horizontally to view all columns</span>
                <button
                    type="button"
                    onClick={handleFit}
                    className="text-[#0F766E] font-bold cursor-pointer"
                >
                    Auto-Fit
                </button>
            </div>

            {/* Horizontally scrollable zoomable viewport */}
            <div ref={scrollContainerRef} className="overflow-x-auto touch-scroll-x">
                <div
                    ref={innerRef}
                    style={{ zoom: zoom / 100 } as React.CSSProperties}
                    className="min-w-full transition-[zoom] duration-150"
                >
                    {children}
                </div>
            </div>
        </div>
    );
};

export default ZoomableTable;
