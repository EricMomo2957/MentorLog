import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { getAdminSettings } from '../admin/AdminSettings';
import { getStudentSettings } from './StudentSettings';
import { playPortalChime } from '../../utils/soundEffects';
import { PrintableDTRModal } from '../../components/PrintableDTRModal';
import { CertificateOfCompletionModal } from '../../components/CertificateOfCompletionModal';
import { FinalGradeSheetModal } from '../../components/FinalGradeSheetModal';
import { OJTClearancePackModal } from '../../components/OJTClearancePackModal';
import { SupervisorMagicLinkModal } from '../../components/SupervisorMagicLinkModal';
import { StudentOnboardingChecklist } from '../../components/student/StudentOnboardingChecklist';
import { StudentDailyWorkspace } from '../../components/student/StudentDailyWorkspace';
import { KpiCard, SmoothLineChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter } from '../../components/admin/TablePaginationFooter';
import { 
    Clock, Play, Square, CheckCircle2, AlertCircle, AlertTriangle, 
    Printer, Filter, X, Plus, Calendar, FileText, HelpCircle, Award, FileSpreadsheet, Compass, FolderCheck, Send 
} from 'lucide-react';

// --- INTERFACES ---
interface AttendanceLog {
    id: number;
    user_id: number;
    date: string;
    clock_in: string;
    clock_out: string | null;
    status: 'Present' | 'Late' | 'Absent';
    total_hours: number;
    is_active: boolean;
    approval_status?: 'Pending' | 'Approved' | 'Rejected';
    admin_remarks?: string | null;
    on_break?: boolean | number;
    break_start?: string | null;
    break_minutes?: number;
}

interface WeeklyReport {
    accumulated_hours: number;
    days_present: number;
    days_late: number;
}

interface TaskItem {
    id: number;
    title: string;
    task_description: string;
    due_date: string;
    status: string;
}

interface AnnouncementItem {
    id: number;
    title: string;
    content: string;
    created_at: string;
}

const StudentDashboard = () => {
    // --- STATES ---
    const [isClockedIn, setIsClockedIn] = useState(false);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [logs, setLogs] = useState<AttendanceLog[]>([]);
    const [report, setReport] = useState<WeeklyReport>({ accumulated_hours: 0, days_present: 0, days_late: 0 });
    const [totalTargetHours, setTotalTargetHours] = useState<number>(600);
    const [hasCompletedShift, setHasCompletedShift] = useState(false);
    const [activeLogItem, setActiveLogItem] = useState<AttendanceLog | null>(null);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);
    const [adminSettings, setAdminSettingsState] = useState(getAdminSettings);

    const [showExtensionModal, setShowExtensionModal] = useState(false);
    const [hasAcceptedExtension, setHasAcceptedExtension] = useState(false);

    const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
    const [pendingTasks, setPendingTasks] = useState<TaskItem[]>([]);
    const [latestAnnouncement, setLatestAnnouncement] = useState<AnnouncementItem | null>(null);

    const [dateRange, setDateRange] = useState<string>('All');
    const [isDTRModalOpen, setIsDTRModalOpen] = useState(false);
    const [isCertModalOpen, setIsCertModalOpen] = useState(false);
    const [isGradeSheetOpen, setIsGradeSheetOpen] = useState(false);
    const [isClearanceOpen, setIsClearanceOpen] = useState(false);
    const [isMagicLinkOpen, setIsMagicLinkOpen] = useState(false);
    const [studentTab, setStudentTab] = useState<'today' | 'progress' | 'history' | 'all'>(() => {
        const saved = localStorage.getItem('mentorlog_student_dashboard_tab');
        return saved === 'today' || saved === 'progress' || saved === 'history' || saved === 'all' ? saved : 'today';
    });

    useEffect(() => {
        localStorage.setItem('mentorlog_student_dashboard_tab', studentTab);
    }, [studentTab]);
    const [studentProfile, setStudentProfile] = useState<any>(null);
    const [absenceSummary, setAbsenceSummary] = useState<{
        account_created_at?: string;
        total_absences: number;
        this_month_absences: number;
        current_month_key?: string;
        monthly_breakdown: { monthKey: string; monthLabel: string; count: number; dates: string[] }[];
    } | null>(null);
    const [isReasonModalOpen, setIsReasonModalOpen] = useState(false);
    const [overtimeReason, setOvertimeReason] = useState('');
    const [isTourOpen, setIsTourOpen] = useState(false);
    const [pulseClockBtn, setPulseClockBtn] = useState(false);
    const [hasSavedWorkLogToday, setHasSavedWorkLogToday] = useState(false);
    const [isPreClockOutPromptOpen, setIsPreClockOutPromptOpen] = useState(false);
    const [quickLogSummary, setQuickLogSummary] = useState('');
    const [quickLogMood, setQuickLogMood] = useState('Productive');
    const [savingQuickLog, setSavingQuickLog] = useState(false);
    const clockButtonRef = useRef<HTMLButtonElement | null>(null);

    const handleFocusClockIn = useCallback(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        clockButtonRef.current?.focus();
        setPulseClockBtn(true);
        setTimeout(() => setPulseClockBtn(false), 1800);
    }, []);

    const formatLocalYmd = (d: Date) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    };

    // --- MANUAL ATTENDANCE REQUEST MODAL STATES ---
    const [isManualModalOpen, setIsManualModalOpen] = useState(false);
    const [manualDate, setManualDate] = useState(() => formatLocalYmd(new Date()));
    const [manualClockIn, setManualClockIn] = useState('08:00');
    const [manualClockOut, setManualClockOut] = useState('17:00');
    const [manualStatus, setManualStatus] = useState<'Present' | 'Late' | 'Absent'>('Present');
    const [manualReason, setManualReason] = useState('');
    const [isSubmittingManual, setIsSubmittingManual] = useState(false);

    const filteredLogs = logs.filter(log => {
        let matchesDate = true;
        if (log.date && dateRange !== 'All') {
            const recordDate = new Date(log.date.split('T')[0]);
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            if (dateRange === 'Today') {
                matchesDate = recordDate.toDateString() === today.toDateString();
            } else if (dateRange === 'ThisWeek') {
                const sevenDaysAgo = new Date(today);
                sevenDaysAgo.setDate(today.getDate() - 7);
                matchesDate = recordDate >= sevenDaysAgo;
            } else if (dateRange === 'ThisMonth') {
                matchesDate = recordDate.getMonth() === today.getMonth() && recordDate.getFullYear() === today.getFullYear();
            }
        }
        return matchesDate;
    });

    // --- HELPERS ---
    // Use local calendar date (not UTC toISOString) so 12:00 AM–7:59 AM PH time never matches yesterday's completed shift
    const getTodayDate = useCallback(() => {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }, []);

    const formatTimeString = (timeStr: string | null | undefined): string => {
        if (!timeStr) return '--';
        if (timeStr.includes('T')) {
            const d = new Date(timeStr);
            if (!isNaN(d.getTime())) {
                return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
            }
        }
        const parts = timeStr.trim().split(':');
        if (parts.length >= 2) {
            let hours = parseInt(parts[0], 10);
            const minutes = parts[1];
            const seconds = parts[2] ? parts[2].split(' ')[0] : undefined;
            if (timeStr.toUpperCase().includes('AM') || timeStr.toUpperCase().includes('PM')) {
                return timeStr;
            }
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12;
            hours = hours ? hours : 12;
            const pad = (n: number) => n.toString().padStart(2, '0');
            return seconds 
                ? `${pad(hours)}:${minutes}:${seconds} ${ampm}`
                : `${pad(hours)}:${minutes} ${ampm}`;
        }
        return timeStr;
    };

    const formatDateString = (dateStr: string | null | undefined): string => {
        if (!dateStr) return '--';
        const cleanDate = dateStr.split('T')[0];
        const dateObj = new Date(cleanDate + 'T00:00:00');
        if (!isNaN(dateObj.getTime())) {
            return dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' });
        }
        return cleanDate;
    };

    // --- TOAST AUTO-HIDE ---
    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => setToast(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    // --- DATA FETCHING ---
    const refreshDashboardData = useCallback(async () => {
        try {
            const [historyRes, reportRes, profileRes, taskRes, annRes] = await Promise.allSettled([
                api.get('/attendance/history'),
                api.get('/attendance/weekly-report'),
                api.get('/auth/profile'),
                api.get('/tasks/my-tasks'),
                api.get('/announcements/all')
            ]);

            const rawHistory = historyRes.status === 'fulfilled' ? historyRes.value.data : [];
            const historyData: AttendanceLog[] = Array.isArray(rawHistory) ? rawHistory : (rawHistory?.data || []);
            if (rawHistory && !Array.isArray(rawHistory) && rawHistory.absence_summary) {
                setAbsenceSummary(rawHistory.absence_summary);
            }
            const reportData = reportRes.status === 'fulfilled' ? (reportRes.value.data?.data || reportRes.value.data) : null;
            const profileData = profileRes.status === 'fulfilled' ? (profileRes.value.data?.user || profileRes.value.data) : null;
            if (profileData) {
                setStudentProfile(profileData);
            }
            const taskData = taskRes.status === 'fulfilled' 
                ? (Array.isArray(taskRes.value.data) ? taskRes.value.data : (taskRes.value.data?.data || [])) 
                : [];
            const annData = annRes.status === 'fulfilled' 
                ? (Array.isArray(annRes.value.data) ? annRes.value.data : (annRes.value.data?.data || [])) 
                : [];

            const currentSettings = getAdminSettings();
            const targetHours = currentSettings.requiredOjtHours || (profileData && Number(profileData.ojt_hours_required)) || 600;
            setTotalTargetHours(targetHours);

            if (Array.isArray(taskData)) {
                setAllTasks(taskData);
                setPendingTasks(taskData.filter((t: TaskItem) => t.status !== 'Completed'));
            }

            if (Array.isArray(annData) && annData.length > 0) {
                setLatestAnnouncement(annData[0]);
            }

            if (Array.isArray(historyData)) {
                setLogs(historyData);
                
                // Check for an active session (clock_out is null)
                const activeSession = historyData.find((log: AttendanceLog) => log.clock_out === null);
                setIsClockedIn(!!activeSession);
                setActiveLogItem(activeSession || null);

                // Check if shift is finished for today
                const todayStr = getTodayDate();
                const finishedToday = historyData.some((log: AttendanceLog) =>
                    log.date && log.date.includes(todayStr) && log.clock_out !== null
                );
                setHasCompletedShift(finishedToday);
            }

            if (reportData) {
                setReport({
                    accumulated_hours: Number(reportData.accumulated_hours) || 0,
                    days_present: reportData.days_present || 0,
                    days_late: reportData.days_late || 0
                });
            }
        } catch (error) {
            console.error("Failed to refresh data", error);
        }
    }, [getTodayDate]);

    useEffect(() => {
        refreshDashboardData();

        const clockInterval = setInterval(() => setCurrentTime(new Date()), 1000);

        const handleSettingsUpdate = () => {
            setAdminSettingsState(getAdminSettings());
            refreshDashboardData();
        };
        window.addEventListener('mentorlog_settings_updated', handleSettingsUpdate);
        window.addEventListener('storage', handleSettingsUpdate);

        return () => {
            clearInterval(clockInterval);
            window.removeEventListener('mentorlog_settings_updated', handleSettingsUpdate);
            window.removeEventListener('storage', handleSettingsUpdate);
        };
    }, [refreshDashboardData]);

    // Shift Extension & 6:30 PM Cutoff Monitor
    useEffect(() => {
        if (isClockedIn) {
            const now = currentTime;
            const currentMins = now.getHours() * 60 + now.getMinutes();

            // At or after 5:00 PM (1020 mins) up to 6:30 PM (1110 mins), prompt for shift extension if reminders are enabled
            if (
                currentMins >= 1020 &&
                currentMins < 1110 &&
                !hasAcceptedExtension &&
                !showExtensionModal &&
                getStudentSettings().shiftReminders
            ) {
                setShowExtensionModal(true);
                playPortalChime('notification');
            }

            // Automatic cutoff at 6:30 PM (1110 mins)
            if (currentMins >= 1110) {
                handleClockToggle('clock-out');
                setShowExtensionModal(false);
                setToast({
                    message: "Shift automatically ended! Maximum overtime limit (6:30 PM) reached.",
                    type: 'warning'
                });
            }
        }
    }, [currentTime, isClockedIn, hasAcceptedExtension, showExtensionModal]);

const isWithinShiftHours = (shiftStartStr: string, shiftEndStr: string): { allowed: boolean; reason?: string; isWeekendRest?: boolean } => {
    const currentSettings = adminSettings;
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const dayOfWeek = now.getDay(); // 0 = Sun, 6 = Sat

    // Check Weekend Attendance setting
    if (!currentSettings.allowWeekendAttendance && (dayOfWeek === 0 || dayOfWeek === 6)) {
        return {
            allowed: false,
            isWeekendRest: true,
            reason: "It's weekend — spend your time with your family and get rest!"
        };
    }

    const [startH, startM] = (shiftStartStr || '07:30').split(':').map(Number);
    const shiftStartMinutes = (Number.isFinite(startH) ? startH : 7) * 60 + (Number.isFinite(startM) ? startM : 30);

    // Allow early clock-in 30 mins before shiftStart (and always from 7:00 AM when shift starts <= 8:00 AM so 7:30 AM before 8:00 AM is always valid)
    const earliestClockInMinutes = shiftStartMinutes <= 8 * 60
        ? Math.min(7 * 60, Math.max(0, shiftStartMinutes - 30))
        : Math.max(0, shiftStartMinutes - 30);

    const [endH, endM] = (shiftEndStr || '17:00').split(':').map(Number);
    const shiftEndMinutes = (Number.isFinite(endH) ? endH : 17) * 60 + (Number.isFinite(endM) ? endM : 0);

    // Clock-in locks past 6:00 PM (18:00) or 1 hour past shiftEnd
    const latestClockInMinutes = Math.max(18 * 60, shiftEndMinutes + 60);

    if (currentMinutes < earliestClockInMinutes || currentMinutes >= latestClockInMinutes) {
        const earlyH = String(Math.floor(earliestClockInMinutes / 60)).padStart(2, '0');
        const earlyM = String(earliestClockInMinutes % 60).padStart(2, '0');
        return {
            allowed: false,
            reason: `Clock-in is restricted outside official duty hours (${earlyH}:${earlyM} - ${shiftEndStr}).`
        };
    }

    return { allowed: true };
};

    const handleClockToggle = async (actionOverride?: 'clock-in' | 'clock-out' | 'resume', skipWorkLogPrompt = false) => {
        const currentSettings = getAdminSettings();
        const action = actionOverride || (isClockedIn ? 'clock-out' : 'clock-in');

        // Pre-Clock-Out Daily Work Log Prompt: gently remind student if they haven't logged today's work yet
        if (action === 'clock-out' && !skipWorkLogPrompt && !hasSavedWorkLogToday) {
            setIsPreClockOutPromptOpen(true);
            return;
        }

        if (action === 'clock-in') {
            if (currentSettings.maintenanceMode) {
                setToast({
                    message: currentSettings.maintenanceNotice || "System is under maintenance. Clock-ins are temporarily restricted.",
                    type: 'warning'
                });
                return;
            }

            const shiftCheck = isWithinShiftHours(currentSettings.shiftStart, currentSettings.shiftEnd);
            const isWeekend = [0, 6].includes(new Date().getDay());
            const isAfterHours = !shiftCheck.allowed;

            if ((isWeekend || isAfterHours) && !overtimeReason.trim()) {
                setIsReasonModalOpen(true);
                return;
            }
        }

        try {
            const clientTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila';
            const response = await api.post('/attendance/toggle', { 
                action,
                shiftStart: currentSettings.shiftStart,
                shiftEnd: currentSettings.shiftEnd,
                gracePeriod: currentSettings.gracePeriod,
                allowWeekendAttendance: currentSettings.allowWeekendAttendance,
                clientTimezone,
                reason: overtimeReason
            });

            if (response.data?.success) {
                if (action === 'clock-out') {
                    playPortalChime('clockOut');
                    setToast({ message: "Shift ended and hours recorded!", type: 'success' });
                } else {
                    playPortalChime('clockIn');
                    const isLate = response.data.status === 'Late';
                    setToast({ 
                        message: isLate 
                            ? `Shift started! (Marked as Late Arrival — Clocked in after 8:00 AM)` 
                            : "Shift started! (On-Time Present)", 
                        type: isLate ? 'warning' : 'success' 
                    });
                }
                refreshDashboardData();
            } else {
                setToast({ message: response.data?.message || "Action failed", type: 'error' });
            }
        } catch (err: any) {
            setToast({ message: err.response?.data?.message || "Network error.", type: 'error' });
        }
    };

    const handleSaveQuickLogAndClockOut = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingQuickLog(true);
        try {
            if (quickLogSummary.trim()) {
                await api.post('/daily/work-logs', {
                    summary: quickLogSummary.trim(),
                    mood: quickLogMood,
                    blockers: '',
                });
                setHasSavedWorkLogToday(true);
            }
            setIsPreClockOutPromptOpen(false);
            setQuickLogSummary('');
            await handleClockToggle('clock-out', true);
        } catch (err: any) {
            setToast({ message: err.response?.data?.message || 'Could not save daily log.', type: 'error' });
        } finally {
            setSavingQuickLog(false);
        }
    };

    const handleRequestManualLog = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!manualDate || !manualClockIn || !manualClockOut) {
            setToast({ message: "Please fill in all date and time fields.", type: 'warning' });
            return;
        }

        if (!manualReason.trim()) {
            setToast({ message: "Please provide a reason or explanation for this manual log.", type: 'warning' });
            return;
        }

        try {
            setIsSubmittingManual(true);
            const response = await api.post('/attendance/request-manual', {
                date: manualDate,
                clock_in: manualClockIn,
                clock_out: manualClockOut,
                status: manualStatus,
                reason: manualReason.trim()
            });

            if (response.data?.success) {
                setToast({ 
                    message: "Manual attendance request submitted! Awaiting mentor/admin approval.", 
                    type: 'success' 
                });
                setIsManualModalOpen(false);
                setManualReason('');
                refreshDashboardData();
            } else {
                setToast({ message: response.data?.message || "Request submission failed.", type: 'error' });
            }
        } catch (err: any) {
            setToast({ message: err.response?.data?.message || "Failed to submit request.", type: 'error' });
        } finally {
            setIsSubmittingManual(false);
        }
    };

    const getElapsedTime = () => {
        if (!isClockedIn || !activeLogItem) return { formatted: '00:00:00' };

        let startTime: Date;
        if (activeLogItem.clock_in.includes('-') || activeLogItem.clock_in.includes('T')) {
            startTime = new Date(activeLogItem.clock_in);
        } else {
            const datePart = activeLogItem.date.split('T')[0];
            startTime = new Date(`${datePart} ${activeLogItem.clock_in}`);
        }

        if (isNaN(startTime.getTime())) {
            startTime = new Date();
        }

        const diffInMs = Math.max(0, currentTime.getTime() - startTime.getTime());
        const totalSecs = Math.floor(diffInMs / 1000);
        const hours = Math.floor(totalSecs / 3600);
        const minutes = Math.floor((totalSecs % 3600) / 60);
        const seconds = totalSecs % 60;

        const pad = (n: number) => n.toString().padStart(2, '0');
        const elapsedHours = totalSecs / 3600;
        const shiftProgressPct = Math.min(100, Math.round((elapsedHours / 8) * 100));
        return {
            formatted: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
            elapsedHours,
            shiftProgressPct,
        };
    };

    const progressPercentage = Math.min((report.accumulated_hours / totalTargetHours) * 100, 100);
    const remainingHours = Math.max(0, totalTargetHours - report.accumulated_hours);

    const presentCount = logs.filter(l => l.status?.toLowerCase() === 'present').length;
    const lateCount = logs.filter(l => l.status?.toLowerCase() === 'late').length;
    const absentCount = logs.filter(l => l.status?.toLowerCase() === 'absent').length;

    const pendingTasksCount = allTasks.filter(t => t.status === 'Pending').length;
    const inProgressTasksCount = allTasks.filter(t => t.status === 'In-Progress' || t.status === 'In-Process').length;
    const completedTasksCount = allTasks.filter(t => t.status === 'Completed').length;

    const studentAttendanceRate = logs.length > 0 ? Math.round(((presentCount + lateCount) / logs.length) * 100) : 100;
    const studentHoursTrend = [...logs]
        .filter((l) => l.date)
        .sort((a, b) => String(a.date).localeCompare(String(b.date)))
        .slice(-14)
        .map((l) => {
            const ymd = String(l.date).split('T')[0];
            const d = new Date(ymd + 'T00:00:00');
            return {
                label: isNaN(d.getTime()) ? ymd : d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
                Hours: Number(Number(l.total_hours || 0).toFixed(1)),
            };
        });

    const studentDonutData = [
        { name: 'Present', value: presentCount, color: '#0F766E' },
        { name: 'Late', value: lateCount, color: '#38BDF8' },
        { name: 'Absent', value: absentCount, color: '#F59E0B' },
    ];

    const logTableCtrl = useTableControls<AttendanceLog>(filteredLogs, {
        initialPageSize: 10,
        initialSortKey: 'date',
        initialSortDir: 'desc',
        getSortValue: (row, key) => {
            if (key === 'date') return row.date ? new Date(row.date).getTime() : 0;
            if (key === 'total_hours') return Number(row.total_hours) || 0;
            if (key === 'status') return row.status;
            if (key === 'approval_status') return row.approval_status || 'Approved';
            return '';
        },
    });

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Toast Notification System */}
            {toast && (
                <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 ${
                    toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 
                    toast.type === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-800' :
                    'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                    {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : 
                     toast.type === 'warning' ? <AlertTriangle className="w-4 h-4 text-amber-600" /> :
                     <AlertCircle className="w-4 h-4 text-rose-600" />}
                    <span>{toast.message}</span>
                </div>
            )}


            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Clock className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Student Dashboard
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Time Tracking Portal
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium">
                            {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                        </p>
                    </div>
                </div>

                {/* Main Action Button: Begin Shift / End Shift */}
                <div className="flex items-center gap-2 w-full md:w-auto">
                    <button
                        type="button"
                        onClick={() => setIsTourOpen(true)}
                        className="px-3.5 py-2 rounded-full text-xs font-semibold bg-white hover:bg-teal-50 text-slate-600 hover:text-[#0F766E] border border-slate-200 hover:border-teal-200 transition-all flex items-center gap-1.5 cursor-pointer"
                        title="Open MentorLog Quick Tour"
                    >
                        <Compass className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span className="hidden sm:inline">Tour</span>
                    </button>
                    <button
                        ref={clockButtonRef}
                        onClick={() => handleClockToggle()}
                        disabled={
                            (!isClockedIn && hasCompletedShift) ||
                            (!isClockedIn && adminSettings.maintenanceMode) ||
                            (!isClockedIn && !isWithinShiftHours(adminSettings.shiftStart, adminSettings.shiftEnd).allowed)
                        }
                        className={`px-5 py-2 rounded-full text-xs font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer ${
                            pulseClockBtn ? 'ring-4 ring-teal-400/50 scale-[1.03]' : ''
                        } ${
                            isClockedIn
                                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                : (!isClockedIn && adminSettings.maintenanceMode)
                                    ? 'bg-amber-50 text-amber-700 cursor-not-allowed border border-amber-200'
                                    : (!isClockedIn && !isWithinShiftHours(adminSettings.shiftStart, adminSettings.shiftEnd).allowed)
                                        ? 'bg-slate-100 text-slate-500 cursor-not-allowed border border-slate-200'
                                        : hasCompletedShift
                                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                                            : 'ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white shadow-teal-900/15'
                        }`}
                    >
                        {!isClockedIn && adminSettings.maintenanceMode ? (
                            <>
                                <AlertTriangle className="w-4 h-4 text-amber-600" />
                                <span>Maintenance Locked</span>
                            </>
                        ) : !isClockedIn && isWithinShiftHours(adminSettings.shiftStart, adminSettings.shiftEnd).isWeekendRest ? (
                            <>
                                <Clock className="w-4 h-4 text-amber-500" />
                                <span>It's weekend — spend your time with your family and get rest!</span>
                            </>
                        ) : !isClockedIn && !isWithinShiftHours(adminSettings.shiftStart, adminSettings.shiftEnd).allowed ? (
                            <>
                                <Clock className="w-4 h-4 text-slate-500" />
                                <span>Duty Locked (6:00 PM - 7:00 AM)</span>
                            </>
                        ) : !isClockedIn && hasCompletedShift ? (
                            <>
                                <CheckCircle2 className="w-4 h-4 text-slate-500" />
                                <span>Shift Completed</span>
                            </>
                        ) : isClockedIn ? (
                            <>
                                <Square className="w-3.5 h-3.5 fill-current" />
                                <span>End Shift</span>
                            </>
                        ) : (
                            <>
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Begin Shift</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Live Active Shift Banner Widget */}
            {isClockedIn && activeLogItem && (
                <div className={`rounded-xl p-5 shadow-xs relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-4 text-white ${
                    hasAcceptedExtension 
                        ? 'bg-amber-600 border border-amber-700'
                        : activeLogItem.status === 'Late' 
                            ? 'bg-amber-500' 
                            : 'bg-emerald-600'
                }`}>
                    <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                            <Clock className="w-5 h-5 text-white animate-spin" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-white/90">
                                    {hasAcceptedExtension 
                                        ? 'Extended Shift (Overtime — Max 6:30 PM)'
                                        : activeLogItem.status === 'Late' 
                                            ? 'Active Shift (Marked as Late Arrival — Clocked in after 8:30 AM)' 
                                            : 'Active Shift (On-Time Present — Grace period 7:30 AM - 8:30 AM)'
                                    }
                                </span>
                            </div>
                            <h2 className="text-lg font-bold tracking-tight mt-0.5">
                                Shift In Progress — Clocked In at {activeLogItem.clock_in}
                            </h2>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {/* If past 5:00 PM and shift is active but not yet marked as extended, offer prompt trigger */}
                        {currentTime.getHours() >= 17 && !hasAcceptedExtension && (
                            <button
                                onClick={() => setShowExtensionModal(true)}
                                className="bg-white text-amber-900 hover:bg-amber-50 px-3.5 py-2 rounded-lg text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 border border-white/30"
                            >
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                <span>Extend Shift?</span>
                            </button>
                        )}

                        <div className="bg-white/10 px-6 py-2.5 rounded-lg border border-white/20 text-center font-mono min-w-[190px]">
                            <span className="text-2xl font-black tracking-wider">{getElapsedTime().formatted}</span>
                            <span className="text-[10px] uppercase block tracking-wider text-white/90 mt-0.5">Elapsed (HH : MM : SS)</span>
                            <div className="mt-2 space-y-1 font-sans">
                                <div className="w-full h-1.5 bg-white/25 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-white rounded-full transition-all duration-700"
                                        style={{ width: `${getElapsedTime().shiftProgressPct ?? 0}%` }}
                                    />
                                </div>
                                <span className="text-[9.5px] font-bold text-white/90 block">
                                    {getElapsedTime().shiftProgressPct ?? 0}% of 8h daily shift
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            )}


            {/* Clean Student Dashboard Tabs */}
            <div className="bg-white border border-slate-200/85 rounded-2xl p-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                    {[
                        { key: 'today', label: "Today's Shift & Work Log" },
                        { key: 'progress', label: 'Progress & Clearance' },
                        { key: 'history', label: 'Attendance History' },
                        { key: 'all', label: 'Show All' },
                    ].map((tab) => {
                        const active = studentTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setStudentTab(tab.key as any)}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                    active
                                        ? 'bg-[#0F766E] text-white shadow-xs'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setIsMagicLinkOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold cursor-pointer"
                    >
                        <Send className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Supervisor Sign-Off</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsClearanceOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-[#0F766E] border border-teal-200 text-xs font-bold cursor-pointer"
                    >
                        <FolderCheck className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Clearance Pack</span>
                    </button>
                </div>
            </div>

            {(studentTab === 'today' || studentTab === 'all') && (
                <>
                    {/* First-Login Onboarding Checklist & Interactive Tour */}
                    <StudentOnboardingChecklist
                        studentProfile={studentProfile}
                        attendanceCount={logs.length}
                        isClockedIn={isClockedIn}
                        onFocusClockIn={handleFocusClockIn}
                        tourOpen={isTourOpen}
                        onOpenTour={() => setIsTourOpen(true)}
                        onCloseTour={() => setIsTourOpen(false)}
                    />

                    {/* Daily Student Workspace: Auto-Checking Routine, Missed Clock-Out Guard, Break Timer, Streak, Absences Preview, Work Log & Leave Slips */}
                    <StudentDailyWorkspace
                        logs={logs}
                        pendingTasks={pendingTasks}
                        renderedHours={Number(report.accumulated_hours) || 0}
                        requiredHours={totalTargetHours}
                        isClockedIn={isClockedIn}
                        hasCompletedShift={hasCompletedShift}
                        activeLogItem={activeLogItem}
                        currentTime={currentTime}
                        accountCreatedAt={studentProfile?.created_at}
                        absenceSummary={absenceSummary}
                        onRefreshDashboard={refreshDashboardData}
                        onEndShiftClick={() => handleClockToggle()}
                        onFocusClockIn={handleFocusClockIn}
                        onWorkLogStatusChange={setHasSavedWorkLogToday}
                    />
                </>
            )}

            {/* Pre-Clock-Out Daily Work Log Prompt (Portaled to document.body) */}
            {isPreClockOutPromptOpen && createPortal(
                <div
                    className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setIsPreClockOutPromptOpen(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Save Daily Work Log Before Clocking Out"
                        onClick={(e) => e.stopPropagation()}
                        className="ml-modal-enter bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden"
                    >
                        <div className="px-5 py-4 bg-[#134E4A] text-white flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold">Before You Clock Out</h3>
                                <p className="text-[11px] text-teal-100/90">
                                    Jot 1 quick line of what you worked on today (auto-fills your Friday journal!)
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsPreClockOutPromptOpen(false)}
                                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                                aria-label="Cancel clock out"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveQuickLogAndClockOut} className="p-5 space-y-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                                    Mood:
                                </span>
                                {(['Productive', 'Great', 'Focused', 'Challenging'] as const).map((m) => (
                                    <button
                                        key={m}
                                        type="button"
                                        onClick={() => setQuickLogMood(m)}
                                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                                            quickLogMood === m
                                                ? 'bg-[#0F766E] text-white'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {m}
                                    </button>
                                ))}
                            </div>

                            <textarea
                                rows={3}
                                value={quickLogSummary}
                                onChange={(e) => setQuickLogSummary(e.target.value)}
                                placeholder="• Completed assigned OJT module&#10;• Assisted mentor with testing and documentation"
                                className="w-full rounded-xl border border-slate-200 bg-[#F6F8FB] focus:bg-white focus:border-[#0F766E] p-3 text-xs text-slate-800 placeholder:text-slate-400 outline-none resize-none"
                            />

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    disabled={savingQuickLog}
                                    onClick={() => {
                                        setIsPreClockOutPromptOpen(false);
                                        handleClockToggle('clock-out', true);
                                    }}
                                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                    Skip &amp; End Shift
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingQuickLog || !quickLogSummary.trim()}
                                    className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                                >
                                    {savingQuickLog ? 'Saving & Clocking Out...' : 'Save Log & End Shift'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* Shift Extension / Urgent Work Modal Prompt */}
            {showExtensionModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 text-center">
                        <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-2 shadow-xs">
                            <Clock className="w-7 h-7 text-amber-600" />
                        </div>

                        <div>
                            <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">Do you want to extend your shift time?</h3>
                            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed font-medium">
                                Regular OJT shift ended at <span className="font-bold text-slate-700">5:00 PM</span>. You have an extension allowance of up to <span className="font-bold text-amber-600">1 hr 30 mins (until 6:30 PM max)</span> for urgent tasks or overtime.
                            </p>
                        </div>

                        <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-3.5 text-left text-xs space-y-1.5">
                            <div className="font-bold text-amber-900 flex items-center gap-1.5">
                                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                                Shift Extension Rules:
                            </div>
                            <ul className="text-amber-800 text-[11px] list-disc list-inside space-y-0.5 pt-0.5">
                                <li>Overtime extension is permitted up to <strong>6:30 PM maximum</strong>.</li>
                                <li>Clock-in system completely locks from <strong>6:00 PM</strong> to <strong>7:30 AM</strong>.</li>
                            </ul>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                            <button
                                onClick={() => {
                                    setHasAcceptedExtension(true);
                                    setShowExtensionModal(false);
                                    setToast({ message: "Shift extended! You may work until 6:30 PM max.", type: 'success' });
                                }}
                                className="w-full sm:w-1/2 py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5"
                            >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Extend Shift</span>
                            </button>

                            <button
                                onClick={() => {
                                    setShowExtensionModal(false);
                                    handleClockToggle('clock-out');
                                }}
                                className="w-full sm:w-1/2 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5"
                            >
                                <Square className="w-3.5 h-3.5 fill-current" />
                                <span>End Shift Now</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}


            {/* Student Analytics & Progress Section */}
            {(studentTab === 'progress' || studentTab === 'all') && (
                <>
                    {/* 4 DORA-Style Top KPI Cards */}
                    <div className="ml-stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <KpiCard
                            title="OJT Hours Rendered"
                            value={report.accumulated_hours.toFixed(1)}
                            unit="hrs"
                            trendText={`${progressPercentage.toFixed(1)}%`}
                            trendSubtext={`of ${totalTargetHours} required hrs`}
                            trendTone="blue"
                        />
                        <KpiCard
                            title="Remaining Hours"
                            value={remainingHours.toFixed(1)}
                            unit="hrs"
                            trendText={remainingHours === 0 ? 'Completed!' : 'To target'}
                            trendSubtext="OJT requirement"
                            trendTone={remainingHours === 0 ? 'positive' : 'warning'}
                        />
                        <KpiCard
                            title="Attendance Rate"
                            value={`${studentAttendanceRate}%`}
                            trendText={`${presentCount} present`}
                            trendSubtext={`• ${lateCount} late • ${absentCount} absent`}
                            trendTone="positive"
                        />
                        <KpiCard
                            title="Assigned Tasks"
                            value={allTasks.length}
                            trendText={`${completedTasksCount} done`}
                            trendSubtext={`• ${pendingTasksCount} pending`}
                            trendTone="blue"
                        />
                    </div>

                    {/* OJT Progress Bar Card (Crisp White) */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="text-[15px] font-bold text-slate-900">Total OJT Progress</span>
                                <span className="text-xs font-semibold text-[#0F766E] bg-teal-50 px-2.5 py-0.5 rounded-full">
                                    {progressPercentage.toFixed(1)}% Complete
                                </span>
                            </div>
                            <span className="text-xs font-medium text-slate-500 tabular-nums">
                                {report.accumulated_hours.toFixed(1)} / {totalTargetHours} hrs •{' '}
                                <strong className="text-slate-800">
                                    {remainingHours === 0 ? 'Target Reached!' : `${remainingHours.toFixed(1)} hrs left`}
                                </strong>
                            </span>
                        </div>
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                            <div
                                className="bg-[#0F766E] h-full rounded-full transition-all duration-700"
                                style={{ width: `${progressPercentage}%` }}
                            />
                        </div>

                        <div className="pt-2 flex flex-wrap gap-2">
                            <button
                                onClick={() => setIsClearanceOpen(true)}
                                className="bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold text-xs px-4 py-2 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <FolderCheck className="w-4 h-4" />
                                <span>Export Complete OJT Clearance Pack</span>
                            </button>
                            <button
                                onClick={() => setIsMagicLinkOpen(true)}
                                className="bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-semibold text-xs px-4 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <Send className="w-3.5 h-3.5" />
                                <span>Request Supervisor Magic-Link Sign-Off</span>
                            </button>
                            {remainingHours === 0 && (
                                <>
                                    <button
                                        onClick={() => setIsCertModalOpen(true)}
                                        className="bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold text-xs px-4 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <Award className="w-4 h-4 text-amber-600" />
                                        <span>Claim Certificate</span>
                                    </button>
                                    <button
                                        onClick={() => setIsGradeSheetOpen(true)}
                                        className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs px-4 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <FileSpreadsheet className="w-4 h-4 text-[#0F766E]" />
                                        <span>Grade Sheet</span>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Student Analytics Row: Hours Line Graph + Attendance Donut */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <SmoothLineChartCard
                            className="lg:col-span-8"
                            title="Daily Credited Hours Trend"
                            subtitle="Your logged OJT hours across recent shifts"
                            data={studentHoursTrend}
                            xKey="label"
                            yAxisSuffix="h"
                            height={220}
                            series={[{ dataKey: 'Hours', name: 'Credited Hours', color: '#2563EB' }]}
                            emptyText="Clock in and complete shifts to track your daily hours curve."
                        />
                        <DonutBreakdownCard
                            className="lg:col-span-4"
                            title="Attendance Verification"
                            subtitle="Present, Late, and Absent logs"
                            data={studentDonutData}
                            centerLabel={logs.length}
                            centerCaption="Shifts"
                            height={180}
                        />
                    </div>

                    {/* Overview Grid: Pending Tasks & Office Bulletin (Crisp White Cards) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        
                        {/* Task Directives Overview Widget */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between">
                            <div>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5 pb-3 border-b border-slate-100">
                                    <h4 className="text-[15px] font-bold text-slate-900">
                                        Assigned Directives &amp; Status
                                    </h4>

                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700">
                                            {pendingTasksCount} Pending
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700">
                                            {inProgressTasksCount} Active
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                                            {completedTasksCount} Done
                                        </span>
                                    </div>
                                </div>

                                {pendingTasks.length > 0 ? (
                                    <div className="space-y-2.5">
                                        {pendingTasks.slice(0, 3).map((task) => (
                                            <div key={task.id} className="bg-[#F6F8FB] p-3 rounded-xl border border-slate-200/70 flex items-center justify-between">
                                                <div className="space-y-0.5 max-w-[65%]">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                                                            task.status === 'In-Progress' || task.status === 'In-Process'
                                                                ? 'bg-sky-50 text-sky-700'
                                                                : 'bg-amber-50 text-amber-700'
                                                        }`}>
                                                            {task.status}
                                                        </span>
                                                        <p className="text-xs font-bold text-slate-900 truncate">{task.title}</p>
                                                    </div>
                                                    <p className="text-[11px] text-slate-500 truncate">{task.task_description || 'No description'}</p>
                                                </div>
                                                <span className="text-[11px] font-medium text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200/80 shrink-0">
                                                    Due {task.due_date ? new Date(task.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'N/A'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-slate-400 text-xs italic py-6 text-center">No active task directives assigned.</p>
                                )}
                            </div>
                        </div>

                        {/* Latest Office Bulletin Widget */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between">
                            <div>
                                <div className="flex justify-between items-center mb-3.5 pb-3 border-b border-slate-100">
                                    <h4 className="text-[15px] font-bold text-slate-900">
                                        Office Bulletin
                                    </h4>
                                    <span className="text-[10px] font-semibold text-[#0F766E] bg-teal-50 px-2.5 py-0.5 rounded-full">
                                        Latest Announcement
                                    </span>
                                </div>

                                {latestAnnouncement ? (
                                    <div className="bg-[#F6F8FB] p-4 rounded-xl border border-slate-200/70 space-y-1.5">
                                        <h5 className="text-xs font-bold text-slate-900">{latestAnnouncement.title}</h5>
                                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{latestAnnouncement.content}</p>
                                        <p className="text-[11px] text-slate-400 font-medium text-right pt-1">
                                            Posted {new Date(latestAnnouncement.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                        </p>
                                    </div>
                                ) : (
                                    <p className="text-amber-700/70 text-xs italic py-6 text-center">No announcements posted yet.</p>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* Attendance History Executive Ocean Teal Table */}
            {(studentTab === 'history' || studentTab === 'all') && (
            <div className="exec-table-card ml-page-enter">
                <div className="p-4 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Attendance History Logs</h4>
                        <span className="text-[11px] text-slate-500">{filteredLogs.length} Total Logs</span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <div className="relative">
                            <select 
                                value={dateRange}
                                onChange={(e) => setDateRange(e.target.value)}
                                className="appearance-none bg-white border border-slate-200 rounded-lg px-3 py-1.5 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-[#0F766E] cursor-pointer"
                            >
                                <option value="All">Date Range: All Time</option>
                                <option value="Today">Today</option>
                                <option value="ThisWeek">Past 7 Days</option>
                                <option value="ThisMonth">This Month</option>
                            </select>
                            <Filter className="w-3 h-3 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        <button 
                            onClick={() => setIsManualModalOpen(true)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-98"
                        >
                            <Plus className="w-3.5 h-3.5 text-white" />
                            <span>Request Manual Log</span>
                        </button>

                        <button 
                            onClick={() => setIsGradeSheetOpen(true)}
                            className="bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold px-3 py-1.5 rounded-lg shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-98"
                        >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Grade Sheet</span>
                        </button>

                        <button 
                            onClick={() => setIsDTRModalOpen(true)}
                            className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-98"
                        >
                            <Printer className="w-3.5 h-3.5 text-blue-400" />
                            <span>Print My DTR (Form 48)</span>
                        </button>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="exec-table text-left text-xs">
                        <thead>
                            <tr>
                                <th onClick={() => logTableCtrl.toggleSort('date')} className="cursor-pointer select-none hover:text-teal-200">
                                    Log Date <span className="opacity-70 text-[10px]">{logTableCtrl.getSortIndicator('date')}</span>
                                </th>
                                <th>Clock In</th>
                                <th>Clock Out</th>
                                <th onClick={() => logTableCtrl.toggleSort('total_hours')} className="cursor-pointer select-none hover:text-teal-200">
                                    Credit Hours <span className="opacity-70 text-[10px]">{logTableCtrl.getSortIndicator('total_hours')}</span>
                                </th>
                                <th onClick={() => logTableCtrl.toggleSort('status')} className="text-center cursor-pointer select-none hover:text-teal-200">
                                    Duty Status <span className="opacity-70 text-[10px]">{logTableCtrl.getSortIndicator('status')}</span>
                                </th>
                                <th onClick={() => logTableCtrl.toggleSort('approval_status')} className="text-right cursor-pointer select-none hover:text-teal-200">
                                    Approval Status <span className="opacity-70 text-[10px]">{logTableCtrl.getSortIndicator('approval_status')}</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="text-slate-700">
                            {logTableCtrl.paginatedItems.length > 0 ? logTableCtrl.paginatedItems.map((row) => (
                                <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{formatDateString(row.date)}</td>
                                    <td className="py-3.5 px-4 font-mono text-emerald-700 font-semibold">{formatTimeString(row.clock_in)}</td>
                                    <td className="py-3.5 px-4 font-mono text-slate-600">
                                        {row.clock_out ? formatTimeString(row.clock_out) : <span className="italic text-[#0F766E] font-semibold">Active...</span>}
                                    </td>
                                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">
                                        {row.total_hours ? (
                                            <span>
                                                {Number(row.total_hours).toFixed(2)} hrs
                                                {Number(row.total_hours) >= 4.0 && (
                                                    <span className="text-[10px] text-slate-400 ml-1 block">(-1hr lunch break applied)</span>
                                                )}
                                            </span>
                                        ) : '--'}
                                    </td>
                                    <td className="py-3.5 px-4 text-center">
                                        <span className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold border rounded-full ${
                                            row.status === 'Present' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                            row.status === 'Late' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                            'bg-rose-50 text-rose-700 border-rose-200'
                                        }`}>
                                            {row.status}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-4 text-right">
                                        {row.approval_status === 'Pending' ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-300">
                                                <Clock className="w-3 h-3 text-amber-600 animate-spin" />
                                                Pending Review
                                            </span>
                                        ) : row.approval_status === 'Rejected' ? (
                                            <span 
                                                title={row.admin_remarks ? `Remarks: ${row.admin_remarks}` : 'Rejected by mentor/admin'} 
                                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-300 cursor-help"
                                            >
                                                <AlertCircle className="w-3 h-3 text-rose-600" />
                                                Rejected
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-300">
                                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                                Approved
                                            </span>
                                        )}
                                        {row.approval_status === 'Rejected' && row.admin_remarks && (
                                            <p className="text-[10px] text-rose-600 mt-0.5 max-w-[150px] ml-auto truncate italic">
                                                {row.admin_remarks}
                                            </p>
                                        )}
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400 text-xs italic">No attendance records found for this period.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <TablePaginationFooter
                    page={logTableCtrl.page}
                    totalPages={logTableCtrl.totalPages}
                    pageSize={logTableCtrl.pageSize}
                    totalItems={logTableCtrl.totalItems}
                    startIndex={logTableCtrl.startIndex}
                    endIndex={logTableCtrl.endIndex}
                    itemLabel="attendance logs"
                    onPageChange={logTableCtrl.setPage}
                    onPageSizeChange={logTableCtrl.setPageSize}
                />
            </div>
            )}

            {/* Complete OJT Clearance Pack Modal */}
            <OJTClearancePackModal
                isOpen={isClearanceOpen}
                onClose={() => setIsClearanceOpen(false)}
                studentId="mine"
            />

            {/* Host Company Supervisor Magic-Link Sign-Off Modal */}
            <SupervisorMagicLinkModal
                isOpen={isMagicLinkOpen}
                onClose={() => setIsMagicLinkOpen(false)}
                studentName={studentProfile?.full_name || localStorage.getItem('userName') || 'Student Intern'}
                defaultSupervisorName={studentProfile?.supervisor_name || ''}
                defaultSupervisorEmail={studentProfile?.supervisor_email || ''}
            />

            {/* Printable DTR Modal */}
            <PrintableDTRModal 
                isOpen={isDTRModalOpen}
                onClose={() => setIsDTRModalOpen(false)}
                studentName={localStorage.getItem('userName') || 'Student Intern'}
                records={filteredLogs
                    .filter(l => l.approval_status !== 'Rejected')
                    .map(l => ({
                        id: l.id,
                        student_name: localStorage.getItem('userName') || 'Student Intern',
                        date: formatDateString(l.date),
                        clock_in: formatTimeString(l.clock_in),
                        clock_out: l.clock_out ? formatTimeString(l.clock_out) : null,
                        total_hours: Number(l.total_hours) || 0,
                        status: l.status as 'Present' | 'Late' | 'Absent'
                    }))
                }
            />

            {/* Certificate of Completion Modal */}
            <CertificateOfCompletionModal
                isOpen={isCertModalOpen}
                onClose={() => setIsCertModalOpen(false)}
                studentName={studentProfile?.full_name || localStorage.getItem('userName') || 'Student Intern'}
                studentId={studentProfile?.student_id || studentProfile?.id || ''}
                course={studentProfile?.course || 'Bachelor of Science in Information Technology'}
                companyName={studentProfile?.company_name || 'Host Training Establishment'}
                renderedHours={report.accumulated_hours}
                requiredHours={totalTargetHours}
            />

            {/* Final Grade Sheet Modal */}
            <FinalGradeSheetModal
                isOpen={isGradeSheetOpen}
                onClose={() => setIsGradeSheetOpen(false)}
                studentName={studentProfile?.full_name || localStorage.getItem('userName') || 'Student Intern'}
            />

            {/* Request Manual Attendance Log Modal */}
            {isManualModalOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
                    <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-slate-100 space-y-4">
                        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                            <div>
                                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                    <FileText className="w-5 h-5 text-indigo-600" />
                                    Request Manual Attendance Log
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Missed a punch or attended fieldwork? Submit a log for mentor review.
                                </p>
                            </div>
                            <button onClick={() => setIsManualModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* OJT Policy Alert */}
                        <div className="bg-indigo-50 border border-indigo-200/80 rounded-xl p-3.5 text-xs text-indigo-900 space-y-1">
                            <div className="font-bold flex items-center gap-1.5">
                                <HelpCircle className="w-4 h-4 text-indigo-600 shrink-0" />
                                â±ï¸ Company & Academic OJT Deduction Rule:
                            </div>
                            <p className="text-indigo-800 text-[11px] leading-relaxed">
                                Shifts lasting <strong>5 hours or longer</strong> automatically deduct a standard <strong>1-hour unpaid lunch break</strong>. Requests enter the <em>Pending Review</em> queue and must be approved by your mentor before hours count toward your OJT total.
                            </p>
                        </div>

                        <form onSubmit={handleRequestManualLog} className="space-y-3.5 text-xs">
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Log Date</label>
                                <div className="relative">
                                    <input
                                        type="date"
                                        required
                                        value={manualDate}
                                        onChange={(e) => setManualDate(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:border-indigo-500 outline-none"
                                    />
                                    <Calendar className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Clock In Time</label>
                                    <input
                                        type="time"
                                        required
                                        value={manualClockIn}
                                        onChange={(e) => setManualClockIn(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:border-indigo-500 outline-none font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Clock Out Time</label>
                                    <input
                                        type="time"
                                        required
                                        value={manualClockOut}
                                        onChange={(e) => setManualClockOut(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:border-indigo-500 outline-none font-mono"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Duty Status</label>
                                <select
                                    value={manualStatus}
                                    onChange={(e) => setManualStatus(e.target.value as any)}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:border-indigo-500 outline-none"
                                >
                                    <option value="Present">Present (Full Day / Regular Shift)</option>
                                    <option value="Late">Late Arrival</option>
                                    <option value="Absent">Official Absent / Make-up Duty</option>
                                </select>
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1">
                                    Reason & Remarks <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                    required
                                    rows={3}
                                    value={manualReason}
                                    onChange={(e) => setManualReason(e.target.value)}
                                    placeholder="Explain why manual logging is requested (e.g. Off-site client onboarding fieldwork, forgot to punch out due to sudden power outage)..."
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 placeholder-slate-400 focus:border-indigo-500 outline-none transition-all"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsManualModalOpen(false)}
                                    className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingManual || !manualReason.trim()}
                                    className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                                >
                                    {isSubmittingManual ? 'Submitting...' : 'Submit Request for Approval'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}


            {/* Weekend / Overtime Clock-In Reason Modal */}
            {isReasonModalOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
                    <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-4">
                        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <Clock className="w-5 h-5 text-amber-500" />
                                Weekend / Overtime Clock-In Reason
                            </h3>
                            <button onClick={() => setIsReasonModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <p className="text-xs text-slate-500 leading-relaxed">
                            You are clocking in outside regular office hours or on a weekend. Please provide a brief note or reason for your overtime duty:
                        </p>

                        <textarea
                            rows={3}
                            value={overtimeReason}
                            onChange={(e) => setOvertimeReason(e.target.value)}
                            placeholder="e.g. Working on urgent client presentation & server deployment..."
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-amber-500 outline-none transition-all"
                        />

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                onClick={() => setIsReasonModalOpen(false)}
                                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    setIsReasonModalOpen(false);
                                    handleClockToggle('clock-in');
                                }}
                                disabled={!overtimeReason.trim()}
                                className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 rounded-xl transition-all shadow-xs"
                            >
                                Submit & Clock In
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};

export default StudentDashboard;