import React, { useEffect, useState } from 'react';

interface AnimatedCounterProps {
    value: string | number;
    durationMs?: number;
}

/**
 * Smoothly animates numeric KPI values while keeping formatted strings (e.g. "96%", "1,240", "48.5") intact.
 * Respects prefers-reduced-motion automatically.
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({ value, durationMs = 520 }) => {
    const rawStr = String(value);
    const match = rawStr.match(/^([^0-9.-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/);
    const [display, setDisplay] = useState(rawStr);

    useEffect(() => {
        if (!match) {
            setDisplay(rawStr);
            return;
        }
        const prefersReduced =
            typeof window !== 'undefined' &&
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReduced) {
            setDisplay(rawStr);
            return;
        }

        const prefix = match[1] || '';
        const numericStr = match[2];
        const suffix = match[3] || '';
        const target = parseFloat(numericStr.replace(/,/g, ''));

        if (!Number.isFinite(target) || target === 0) {
            setDisplay(rawStr);
            return;
        }

        const hasCommas = numericStr.includes(',');
        const decimalPlaces = numericStr.includes('.') ? numericStr.split('.')[1].length : 0;
        let rafId = 0;
        const start = performance.now();

        const step = (now: number) => {
            const progress = Math.min(1, (now - start) / durationMs);
            // Ease-out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            const current = target * eased;
            const formatted = decimalPlaces > 0
                ? current.toFixed(decimalPlaces)
                : hasCommas
                ? Math.round(current).toLocaleString()
                : String(Math.round(current));
            setDisplay(`${prefix}${formatted}${suffix}`);
            if (progress < 1) {
                rafId = requestAnimationFrame(step);
            } else {
                setDisplay(rawStr);
            }
        };

        rafId = requestAnimationFrame(step);
        return () => cancelAnimationFrame(rafId);
    }, [rawStr, durationMs]);

    return <>{display}</>;
};
