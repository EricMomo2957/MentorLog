import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { Clock, Coffee, CheckCircle2, Sparkles } from 'lucide-react';

interface ShiftStatusData {
    state: 'On Duty' | 'On Break' | 'Clocked Out' | 'Excused' | 'Off Duty';
    clockIn: string | null;
    clockOut: string | null;
    breakMinutes: number;
    todayLogged: boolean;
}

/**
 * Persistent Live Shift Status Pill rendered in the Student top navigation bar across all pages.
 * Gives interns instant visibility into their live shift state and jumps straight to the dashboard.
 */
export const LiveShiftStatusPill: React.FC = () => {
    const navigate = useNavigate();
    const [status, setStatus] = useState<ShiftStatusData | null>(null);

    useEffect(() => {
        let mounted = true;
        const load = () => {
            api.get('/daily/my-shift-status')
                .then((res) => {
                    if (mounted && res.data?.success) {
                        setStatus(res.data.data);
                    }
                })
                .catch(() => {});
        };
        load();
        const interval = window.setInterval(load, 90_000);
        return () => {
            mounted = false;
            window.clearInterval(interval);
        };
    }, []);

    if (!status) return null;

    const pillConfig = (() => {
        switch (status.state) {
            case 'On Duty':
                return {
                    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/80',
                    dot: 'bg-emerald-500 ml-live-beacon',
                    icon: Clock,
                    label: status.clockIn ? `On Duty · ${status.clockIn}` : 'On Duty',
                };
            case 'On Break':
                return {
                    cls: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/80',
                    dot: 'bg-amber-500 animate-pulse',
                    icon: Coffee,
                    label: 'On Break',
                };
            case 'Clocked Out':
                return {
                    cls: 'bg-teal-50 text-[#0F766E] border-teal-200 hover:bg-teal-100/80',
                    dot: 'bg-[#0F766E]',
                    icon: CheckCircle2,
                    label: status.todayLogged ? 'Shift Done · Logged' : 'Shift Done',
                };
            case 'Excused':
                return {
                    cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100/80',
                    dot: 'bg-indigo-500',
                    icon: Sparkles,
                    label: 'Excused Today',
                };
            default:
                return {
                    cls: 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70',
                    dot: 'bg-slate-400',
                    icon: Clock,
                    label: 'Off Duty',
                };
        }
    })();

    const Icon = pillConfig.icon;

    return (
        <button
            type="button"
            onClick={() => navigate('/student-dashboard')}
            title="Live OJT shift status — click to open Shift & Work Log"
            className={`ml-btn-press hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer transition-all ${pillConfig.cls}`}
        >
            <span className={`w-2 h-2 rounded-full shrink-0 ${pillConfig.dot}`} />
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="max-w-[165px] truncate">{pillConfig.label}</span>
        </button>
    );
};
