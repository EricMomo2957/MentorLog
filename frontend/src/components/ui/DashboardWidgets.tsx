import React from 'react';
import { MoreVertical } from 'lucide-react';
import {
    ResponsiveContainer,
    LineChart,
    Line,
    BarChart,
    Bar,
    PieChart,
    Pie,
    Cell,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts';

const harmonizeColor = (color: string) =>
    color?.toUpperCase() === '#2563EB' ? '#0F766E' : color;

export const CHART_TOOLTIP_STYLE: React.CSSProperties = {
    backgroundColor: 'var(--chart-tooltip-bg, rgba(255, 255, 255, 0.96))',
    backdropFilter: 'blur(10px)',
    borderRadius: '14px',
    border: '1px solid var(--chart-tooltip-border, #99f6e4)',
    boxShadow: 'var(--chart-tooltip-shadow, 0 12px 28px -6px rgba(15, 118, 110, 0.16), 0 4px 10px -3px rgba(15, 23, 42, 0.06))',
    color: 'var(--chart-tooltip-text, #0f172a)',
    fontSize: '12px',
    fontWeight: 600,
    padding: '9px 13px',
};

interface KpiCardProps {
    title: string;
    value: string | number;
    unit?: string;
    trendText?: string;
    trendSubtext?: string;
    trendTone?: 'positive' | 'negative' | 'warning' | 'neutral' | 'blue';
    icon?: React.ReactNode;
    active?: boolean;
    onClick?: () => void;
    className?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
    title,
    value,
    unit,
    trendText,
    trendSubtext,
    trendTone = 'neutral',
    icon,
    active = false,
    onClick,
    className = '',
}) => {
    const toneClasses: Record<NonNullable<KpiCardProps['trendTone']>, string> = {
        positive: 'text-[#0F766E]',
        negative: 'text-rose-600',
        warning: 'text-amber-600',
        blue: 'text-[#0F766E]',
        neutral: 'text-slate-500',
    };

    const valueColorClass =
        trendTone === 'positive'
            ? 'text-[#0F766E]'
            : trendTone === 'negative'
            ? 'text-rose-600'
            : 'text-slate-900';

    const labelColorClass =
        active || trendTone === 'positive'
            ? 'text-[#0F766E]'
            : 'text-slate-500';

    return (
        <div
            onClick={onClick}
            className={`bg-white rounded-2xl border px-4 py-4 sm:px-5 sm:py-4 transition-all duration-200 ${
                active
                    ? 'border-[#0F766E]/65 ring-2 ring-teal-500/15 shadow-[0_6px_20px_-8px_rgba(15,118,110,0.22)]'
                    : 'border-slate-200/85 shadow-[0_1px_2px_rgba(16,24,40,0.03)] hover:border-teal-300/80 hover:shadow-[0_4px_16px_-6px_rgba(15,23,42,0.08)]'
            } ${onClick ? 'cursor-pointer active:scale-[0.99]' : ''} ${className}`}
        >
            <div className="flex items-center justify-between gap-2">
                <span
                    className={`text-[10px] font-extrabold uppercase tracking-[0.07em] leading-snug truncate ${labelColorClass}`}
                >
                    {title}
                </span>
                {icon ? (
                    <div className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                        {icon}
                    </div>
                ) : (
                    <MoreVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                )}
            </div>

            <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
                <span className={`text-[24px] sm:text-[26px] font-black tracking-tight leading-none ${valueColorClass}`}>
                    {value}
                </span>
                {unit && (
                    <span className="text-sm font-bold text-slate-400 leading-none">
                        {unit}
                    </span>
                )}
            </div>

            {(trendText || trendSubtext) && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] leading-snug truncate">
                    {trendText && (
                        <span className={`font-semibold ${toneClasses[trendTone]}`}>
                            {trendText}
                        </span>
                    )}
                    {trendSubtext && (
                        <span className="text-slate-400 font-medium truncate">
                            {trendSubtext}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
};

interface LegendItem {
    label: string;
    color: string;
    value?: string | number;
}

interface ChartCardProps {
    title: string;
    subtitle?: string;
    legend?: LegendItem[];
    rightAction?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}

export const ChartCard: React.FC<ChartCardProps> = ({
    title,
    subtitle,
    legend,
    rightAction,
    children,
    className = '',
}) => {
    return (
        <div
            className={`bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_3px_rgba(15,23,42,0.03),0_6px_20px_-12px_rgba(15,23,42,0.06)] p-5 flex flex-col ${className}`}
        >
            <div className="flex items-start justify-between gap-3 mb-4">
                <div className="min-w-0">
                    <h3 className="text-[15px] font-bold text-slate-900 tracking-tight leading-tight">
                        {title}
                    </h3>
                    {subtitle && (
                        <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
                    )}
                    {legend && legend.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2.5">
                            {legend.map((item) => (
                                <span
                                    key={item.label}
                                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500"
                                >
                                    <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: item.color }}
                                    />
                                    <span>{item.label}</span>
                                    {item.value !== undefined && (
                                        <span className="font-semibold text-slate-700 tabular-nums">
                                            {item.value}
                                        </span>
                                    )}
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                {rightAction ? (
                    <div className="shrink-0">{rightAction}</div>
                ) : (
                    <MoreVertical className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
                )}
            </div>

            <div className="flex-1 min-h-0">{children}</div>
        </div>
    );
};

export interface LineSeriesConfig {
    dataKey: string;
    name: string;
    color: string;
}

interface SmoothLineChartCardProps {
    title: string;
    subtitle?: string;
    data: Record<string, any>[];
    xKey: string;
    series: LineSeriesConfig[];
    height?: number;
    yAxisSuffix?: string;
    emptyText?: string;
    rightAction?: React.ReactNode;
    className?: string;
}

export const SmoothLineChartCard: React.FC<SmoothLineChartCardProps> = ({
    title,
    subtitle,
    data,
    xKey,
    series,
    height = 230,
    yAxisSuffix = '',
    emptyText = 'No timeline data available yet.',
    rightAction,
    className = '',
}) => {
    return (
        <ChartCard
            title={title}
            subtitle={subtitle}
            legend={series.map((s) => ({ label: s.name, color: harmonizeColor(s.color) }))}
            rightAction={rightAction}
            className={className}
        >
            <div style={{ height }} className="w-full">
                {data.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                            <XAxis
                                dataKey={xKey}
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: '#94A3B8', fontSize: 11 }}
                                dy={6}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: '#94A3B8', fontSize: 11 }}
                                tickFormatter={(val) => `${val}${yAxisSuffix}`}
                                allowDecimals={false}
                            />
                            <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                            {series.map((s) => {
                                const c = harmonizeColor(s.color);
                                return (
                                    <Line
                                        key={s.dataKey}
                                        type="monotone"
                                        dataKey={s.dataKey}
                                        name={s.name}
                                        stroke={c}
                                        strokeWidth={2.5}
                                        dot={{ r: 2.5, strokeWidth: 0, fill: c }}
                                        activeDot={{ r: 5, stroke: '#ffffff', strokeWidth: 2, fill: c }}
                                    />
                                );
                            })}
                        </LineChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400 italic">
                        {emptyText}
                    </div>
                )}
            </div>
        </ChartCard>
    );
};

export interface BarSeriesConfig {
    dataKey: string;
    name: string;
    color: string;
}

interface ModernBarChartCardProps {
    title: string;
    subtitle?: string;
    data: Record<string, any>[];
    xKey: string;
    series: BarSeriesConfig[];
    height?: number;
    yAxisSuffix?: string;
    emptyText?: string;
    rightAction?: React.ReactNode;
    className?: string;
    barColors?: string[];
}

export const ModernBarChartCard: React.FC<ModernBarChartCardProps> = ({
    title,
    subtitle,
    data,
    xKey,
    series,
    height = 230,
    yAxisSuffix = '',
    emptyText = 'No chart data available yet.',
    rightAction,
    className = '',
    barColors,
}) => {
    return (
        <ChartCard
            title={title}
            subtitle={subtitle}
            legend={series.length > 1 ? series.map((s) => ({ label: s.name, color: harmonizeColor(s.color) })) : undefined}
            rightAction={rightAction}
            className={className}
        >
            <div style={{ height }} className="w-full">
                {data.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }} barGap={4}>
                            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                            <XAxis
                                dataKey={xKey}
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: '#94A3B8', fontSize: 11 }}
                                dy={6}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: '#94A3B8', fontSize: 11 }}
                                tickFormatter={(val) => `${val}${yAxisSuffix}`}
                                allowDecimals={false}
                            />
                            <Tooltip
                                cursor={{ fill: '#F1F5F9', radius: 6 }}
                                contentStyle={CHART_TOOLTIP_STYLE}
                            />
                            {series.map((s) => (
                                <Bar
                                    key={s.dataKey}
                                    dataKey={s.dataKey}
                                    name={s.name}
                                    fill={harmonizeColor(s.color)}
                                    radius={[6, 6, 0, 0]}
                                    maxBarSize={36}
                                >
                                    {barColors &&
                                        data.map((_, idx) => (
                                            <Cell key={`bar-${idx}`} fill={harmonizeColor(barColors[idx % barColors.length])} />
                                        ))}
                                </Bar>
                            ))}
                        </BarChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400 italic">
                        {emptyText}
                    </div>
                )}
            </div>
        </ChartCard>
    );
};

export interface DonutSlice {
    name: string;
    value: number;
    color: string;
}

interface DonutBreakdownCardProps {
    title: string;
    subtitle?: string;
    data: DonutSlice[];
    centerLabel?: string | number;
    centerCaption?: string;
    height?: number;
    emptyText?: string;
    rightAction?: React.ReactNode;
    className?: string;
}

export const DonutBreakdownCard: React.FC<DonutBreakdownCardProps> = ({
    title,
    subtitle,
    data,
    centerLabel,
    centerCaption,
    height = 200,
    emptyText = 'No breakdown data yet.',
    rightAction,
    className = '',
}) => {
    const activeData = data.filter((d) => d.value > 0);
    const total = data.reduce((sum, d) => sum + d.value, 0);
    const displayCenter = centerLabel !== undefined ? centerLabel : total;

    return (
        <ChartCard
            title={title}
            subtitle={subtitle}
            rightAction={rightAction}
            className={className}
        >
            <div style={{ height }} className="w-full relative flex items-center justify-center">
                {activeData.length > 0 ? (
                    <>
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={activeData}
                                    innerRadius="56%"
                                    outerRadius="82%"
                                    paddingAngle={3}
                                    dataKey="value"
                                    stroke="#ffffff"
                                    strokeWidth={2}
                                >
                                    {activeData.map((entry, idx) => (
                                        <Cell key={`slice-${idx}`} fill={harmonizeColor(entry.color)} />
                                    ))}
                                </Pie>
                                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-2xl font-bold text-slate-900 tabular-nums leading-none">
                                {displayCenter}
                            </span>
                            {centerCaption && (
                                <span className="text-[10px] font-medium text-slate-400 mt-1 uppercase tracking-wider">
                                    {centerCaption}
                                </span>
                            )}
                        </div>
                    </>
                ) : (
                    <span className="text-xs text-slate-400 italic">{emptyText}</span>
                )}
            </div>

            {data.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                    {data.map((slice) => (
                        <span
                            key={slice.name}
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600"
                        >
                            <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: harmonizeColor(slice.color) }}
                            />
                            <span>{slice.name}</span>
                            <span className="font-bold text-slate-900 tabular-nums">{slice.value}</span>
                        </span>
                    ))}
                </div>
            )}
        </ChartCard>
    );
};
