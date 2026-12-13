import React, { useState, useRef, useCallback } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';

interface ZoomableTableProps {
    children: React.ReactNode;
    defaultZoom?: number;
    minZoom?: number;
    maxZoom?: number;
    step?: number;
    label?: string;
    toolbarLeft?: React.ReactNode;
}

/**
 * Wraps any Admin table with a sleek pill zoom bar ([ 🔍-  100%  🔍+  Fit ]).
 * Uses standard CSS `zoom` so the table's layout box scales cleanly without
 * leaving dead vertical whitespace below the table.
 */
export const ZoomableTable: React.FC<ZoomableTableProps> = ({
    children,
    defaultZoom = 100,
    minZoom = 60,
    maxZoom = 130,
    step = 5,
    label,
    toolbarLeft,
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
        // Measure unscaled table width accurately
        const renderedWidth = tableEl.getBoundingClientRect().width;
        const naturalWidth = Math.max(tableEl.scrollWidth, renderedWidth / (currentFactor || 1));

        if (!naturalWidth || naturalWidth <= containerWidth) {
            // Table already fits at 100%, or toggle back from a zoomed state
            setZoom(100);
            return;
        }

        const rawFit = Math.floor((containerWidth / naturalWidth) * 100);
        // Snap neatly to nearest step (or clamp cleanly)
        const clamped = Math.max(minZoom, Math.min(100, rawFit));
        setZoom(clamped);
    }, [zoom, minZoom]);

    return (
        <div>
            {/* Compact Table Zoom Utility Strip */}
            <div className="px-4 py-2 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    {toolbarLeft ? (
                        toolbarLeft
                    ) : label ? (
                        <span className="text-[11px] font-semibold text-slate-400 tracking-wide">
                            {label}
                        </span>
                    ) : (
                        <span className="text-[11px] font-medium text-slate-400">
                            Table View
                        </span>
                    )}
                </div>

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
            </div>

            {/* Horizontally scrollable zoomable viewport */}
            <div ref={scrollContainerRef} className="overflow-x-auto">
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
