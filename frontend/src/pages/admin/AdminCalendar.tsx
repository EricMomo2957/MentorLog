import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { exportToCSV } from '../../utils/exportCsv';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter } from '../../components/admin/TablePaginationFooter';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { 
    ChevronLeft, ChevronRight, Plus, 
    MapPin, Clock, Edit2, Trash2, Search, Download, X, CheckCircle2, AlertCircle, CalendarOff, Sparkles
} from 'lucide-react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay 
} from 'date-fns';

interface CalendarEvent {
    id?: number;
    title: string;
    description: string;
    location: string;
    start_time: string;
    end_time: string;
}

interface HolidayEntry {
    id: number;
    holiday_date: string;
    title: string;
    category: string;
}

const AdminCalendar = () => {
    const confirm = useConfirm();
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [holidays, setHolidays] = useState<HolidayEntry[]>([]);
    const [holidayDate, setHolidayDate] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    });
    const [holidayTitle, setHolidayTitle] = useState('');
    const [holidayCategory, setHolidayCategory] = useState('Public Holiday');
    const [savingHoliday, setSavingHoliday] = useState(false);
    const [seedingHolidays, setSeedingHolidays] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editId, setEditId] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [timeFilter, setTimeFilter] = useState<'All' | 'Upcoming' | 'Past'>('All');
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };
    
    const [eventData, setEventData] = useState({
        title: '',
        description: '',
        location: '',
        start_time: '',
        end_time: ''
    });

    const formatForInput = (dateStr: string) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        const pad = (n: number) => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    const fetchEvents = useCallback(async () => {
        const storedId = localStorage.getItem('id') || 
                         localStorage.getItem('userId') || 
                         JSON.parse(localStorage.getItem('user') || '{}').id;

        if (!storedId) return;

        try {
            const response = await api.get('/events', {
                params: { user_id: storedId }
            });
            const data = Array.isArray(response.data) ? response.data : (response.data?.data || []);
            setEvents(data);
        } catch (err) {
            console.error("Error fetching events", err);
        }
    }, []);

    const fetchHolidays = useCallback(async () => {
        try {
            const res = await api.get('/admin/holidays');
            if (res.data?.success) {
                setHolidays(res.data.data || []);
            }
        } catch (err) {
            console.error('Error fetching holidays', err);
        }
    }, []);

    useEffect(() => {
        fetchEvents();
        fetchHolidays();
    }, [fetchEvents, fetchHolidays]);

    const handleAddHoliday = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!holidayDate || !holidayTitle.trim()) return;
        setSavingHoliday(true);
        try {
            const res = await api.post('/admin/holidays', {
                holiday_date: holidayDate,
                title: holidayTitle.trim(),
                category: holidayCategory,
            });
            if (res.data?.success) {
                showToast(res.data.message || 'Holiday/suspension saved!');
                setHolidayTitle('');
                fetchHolidays();
            }
        } catch (err: any) {
            showToast(err?.response?.data?.message || 'Failed to save holiday date.', 'error');
        } finally {
            setSavingHoliday(false);
        }
    };

    const handleSeedPhHolidays = async () => {
        const year = currentMonth.getFullYear();
        setSeedingHolidays(true);
        try {
            const res = await api.post('/admin/holidays/seed-ph', { year });
            if (res.data?.success) {
                showToast(res.data.message || `Loaded Philippine holidays for ${year}!`);
                fetchHolidays();
            }
        } catch (err: any) {
            showToast(err?.response?.data?.message || 'Failed to load PH holidays.', 'error');
        } finally {
            setSeedingHolidays(false);
        }
    };

    const handleDeleteHoliday = async (id: number) => {
        const ok = await confirm({
            title: 'Remove Holiday / Suspension?',
            message: 'Removing this date means interns without attendance on this weekday will be evaluated normally.',
            confirmLabel: 'Remove Date',
        });
        if (!ok) return;
        try {
            await api.delete(`/admin/holidays/${id}`);
            showToast('Holiday/suspension date removed.');
            fetchHolidays();
        } catch {
            showToast('Failed to remove holiday date.', 'error');
        }
    };

    const handleSaveEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        const storedId = localStorage.getItem('id') || localStorage.getItem('userId') || JSON.parse(localStorage.getItem('user') || '{}').id;
        if (!storedId || !eventData.title || !eventData.start_time) return;

        try {
            const payload = {
                ...eventData,
                user_id: parseInt(storedId),
                start_time: eventData.start_time.replace('T', ' '),
                end_time: eventData.end_time ? eventData.end_time.replace('T', ' ') : eventData.start_time.replace('T', ' ')
            };

            if (isEditing && editId) {
                await api.put(`/events/${editId}`, payload);
            } else {
                await api.post('/events/add', payload);
            }
            setShowModal(false);
            showToast(isEditing ? 'Event schedule updated!' : 'New event added to calendar!');
            fetchEvents();
        } catch (err) {
            console.error("Save error", err);
            showToast('Failed to save event.', 'error');
        }
    };

    const handleDeleteEvent = async (id: number | undefined) => {
        if (id === undefined) return;
        const ok = await confirm({
            title: 'Delete Scheduled Event?',
            message: 'This event will be permanently removed from the admin calendar.',
            confirmLabel: 'Delete Event',
        });
        if (!ok) return;
        try {
            await api.delete(`/events/${id}`);
            fetchEvents();
        } catch (err) {
            console.error("Delete error", err);
        }
    };

    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);
    const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

    const nowTs = Date.now();
    const upcomingCount = events.filter((e) => new Date(e.start_time).getTime() >= nowTs).length;
    const pastCount = events.filter((e) => new Date(e.start_time).getTime() < nowTs).length;

    const filteredEvents = events.filter(e => {
        const matchesSearch =
            e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (e.description && e.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (e.location && e.location.toLowerCase().includes(searchTerm.toLowerCase()));
        const evTs = new Date(e.start_time).getTime();
        const matchesTime =
            timeFilter === 'All' ||
            (timeFilter === 'Upcoming' && evTs >= nowTs) ||
            (timeFilter === 'Past' && evTs < nowTs);
        return matchesSearch && matchesTime;
    });

    const tableCtrl = useTableControls<CalendarEvent>(filteredEvents, {
        initialPageSize: 10,
        initialSortKey: 'start_time',
        initialSortDir: 'asc',
        getSortValue: (e, key) => {
            if (key === 'title') return e.title || '';
            if (key === 'start_time') return e.start_time ? new Date(e.start_time).getTime() : 0;
            if (key === 'location') return e.location || '';
            return '';
        },
    });

    const handleDayQuickCreate = (day: Date) => {
        const ymd = format(day, 'yyyy-MM-dd');
        setIsEditing(false);
        setEditId(null);
        setEventData({
            title: '',
            description: '',
            location: '',
            start_time: `${ymd}T09:00`,
            end_time: `${ymd}T10:00`,
        });
        setShowModal(true);
    };

    const handleExportCSV = () => {
        if (!filteredEvents.length) {
            showToast('No scheduled events to export.', 'error');
            return;
        }
        const rows = filteredEvents.map((e) => ({
            Title: e.title,
            Description: e.description || '',
            Location: e.location || 'Internal Office',
            'Start Time': e.start_time ? new Date(e.start_time).toLocaleString() : '',
            'End Time': e.end_time ? new Date(e.end_time).toLocaleString() : '',
        }));
        exportToCSV(`admin_calendar_events_${new Date().toISOString().split('T')[0]}`, rows);
        showToast(`Exported ${rows.length} event(s) to CSV.`);
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Clock className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Admin Schedule &amp; Calendar
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Live Schedule
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Schedule evaluation events, company meetings, and training sessions
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={handleExportCSV} 
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                        title="Export Calendar to CSV"
                    >
                        <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Export CSV</span>
                    </button>

                    <button 
                        onClick={() => { setIsEditing(false); setEventData({title:'', description:'', location:'', start_time:'', end_time:''}); setShowModal(true); }}
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create Event</span>
                    </button>
                </div>
            </div>

            {/* Filter & Control Bar (Automoor Style) */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                
                {/* Month Navigator Pills */}
                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                        className="p-1.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-600 transition-all"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>

                    <span className="px-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 font-mono">
                        {format(currentMonth, 'MMMM yyyy')}
                    </span>

                    <button 
                        onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                        className="p-1.5 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-600 transition-all"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>

                    <button 
                        onClick={() => setCurrentMonth(new Date())}
                        className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-all"
                    >
                        Today
                    </button>
                </div>

                {/* Right Search Input */}
                <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input 
                        type="text"
                        placeholder="Search events..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:bg-white focus:border-[#0F766E] transition-all"
                    />
                </div>
            </div>

            {/* Calendar Grid Container */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto touch-scroll-x">
                <div className="min-w-[600px]">
                <div className="grid grid-cols-7 bg-slate-50/80 border-b border-slate-200 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                        <div key={day} className="py-2.5 border-r border-slate-200/60 last:border-r-0">{day}</div>
                    ))}
                </div>

                <div className="grid grid-cols-7">
                    {calendarDays.map((day, idx) => {
                        const dayYmd = format(day, 'yyyy-MM-dd');
                        const dayHoliday = holidays.find((h) => h.holiday_date === dayYmd);
                        const dayEvents = events.filter(event => isSameDay(new Date(event.start_time), day));
                        const isCurrentMonth = isSameMonth(day, monthStart);
                        const isToday = isSameDay(day, new Date());
                        
                        return (
                            <div
                                key={idx}
                                onClick={() => handleDayQuickCreate(day)}
                                title={
                                    dayHoliday
                                        ? `${dayHoliday.category}: ${dayHoliday.title} (Excluded from Absences)`
                                        : `Click to schedule event on ${format(day, 'MMM dd, yyyy')}`
                                }
                                className={`min-h-24 p-2 border-r border-b border-slate-200/60 transition-all cursor-pointer ${
                                    !isCurrentMonth
                                        ? 'bg-slate-50/50 opacity-40'
                                        : dayHoliday
                                            ? 'bg-amber-50/50 hover:bg-amber-50'
                                            : 'hover:bg-teal-50/40'
                                }`}
                            >
                                <div className="flex justify-between items-start mb-1.5">
                                    <span className={`text-xs font-mono font-bold w-5 h-5 rounded-md flex items-center justify-center ${
                                        isToday ? 'bg-[#0F766E] text-white shadow-xs' : 'text-slate-500'
                                    }`}>
                                        {format(day, 'd')}
                                    </span>
                                    {dayHoliday && (
                                        <span className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                            No Duty
                                        </span>
                                    )}
                                </div>
                                <div className="space-y-1">
                                    {dayHoliday && (
                                        <div
                                            onClick={(ev) => ev.stopPropagation()}
                                            className="text-[10px] bg-amber-100/90 text-amber-900 p-1 px-1.5 rounded-md border border-amber-300/80 font-bold truncate"
                                        >
                                            {dayHoliday.title}
                                        </div>
                                    )}
                                    {dayEvents.map((event, eIdx) => (
                                        <div 
                                            key={eIdx} 
                                            onClick={(ev) => { ev.stopPropagation(); setIsEditing(true); setEditId(event.id || null); setEventData({...event, start_time: formatForInput(event.start_time), end_time: formatForInput(event.end_time)}); setShowModal(true); }}
                                            className="text-[10px] bg-teal-50 text-[#0F766E] p-1 px-1.5 rounded-md border border-teal-200 font-semibold cursor-pointer hover:bg-teal-100 transition-colors truncate shadow-2xs"
                                        >
                                            {event.title}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
                </div>
                </div>
            </div>

            {/* Holidays & Class/Typhoon Suspensions (No-Absence Exclusion Manager) */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                            <CalendarOff className="w-4.5 h-4.5" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">
                                Holidays &amp; Class/Typhoon Suspensions (No-Absence Days)
                            </h3>
                            <p className="text-xs text-slate-500">
                                Dates listed here are automatically excluded from intern absence counts (e.g., Dec 25, Rizal Day, typhoon suspensions).
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        disabled={seedingHolidays}
                        onClick={handleSeedPhHolidays}
                        className="ml-btn-press inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
                    >
                        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                        <span>{seedingHolidays ? 'Loading...' : `Load PH Holidays (${currentMonth.getFullYear()})`}</span>
                    </button>
                </div>

                <form onSubmit={handleAddHoliday} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-[#F6F8FB] p-3.5 rounded-xl border border-slate-200/80">
                    <input
                        type="date"
                        required
                        value={holidayDate}
                        onChange={(e) => setHolidayDate(e.target.value)}
                        className="sm:col-span-3 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 outline-none focus:border-[#0F766E]"
                    />
                    <input
                        type="text"
                        required
                        value={holidayTitle}
                        onChange={(e) => setHolidayTitle(e.target.value)}
                        placeholder="e.g. Typhoon Suspension / Christmas Day"
                        className="sm:col-span-4 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                    />
                    <select
                        value={holidayCategory}
                        onChange={(e) => setHolidayCategory(e.target.value)}
                        className="sm:col-span-3 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#0F766E]"
                    >
                        <option value="Public Holiday">Public Holiday</option>
                        <option value="Typhoon / Weather Suspension">Typhoon / Weather Suspension</option>
                        <option value="University No-Duty Day">University No-Duty Day</option>
                    </select>
                    <button
                        type="submit"
                        disabled={savingHoliday}
                        className="sm:col-span-2 bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-bold rounded-xl px-3 py-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                        {savingHoliday ? 'Saving...' : '+ Mark Date'}
                    </button>
                </form>

                {holidays.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-3">
                        No holidays or suspensions configured yet. Click <strong>Load PH Holidays</strong> above or add a date manually.
                    </p>
                ) : (
                    <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-1">
                        {holidays.map((h) => (
                            <div
                                key={h.id}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs"
                            >
                                <span className="font-mono font-bold text-amber-900">{h.holiday_date}</span>
                                <span className="font-semibold text-slate-800">{h.title}</span>
                                <span className="text-[10px] font-bold text-amber-700 bg-white px-1.5 py-0.5 rounded-md border border-amber-200/70">
                                    {h.category}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => handleDeleteHoliday(h.id)}
                                    className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                                    title="Remove date"
                                    aria-label={`Remove ${h.title}`}
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Executive Table Container for Events */}
            <div className="exec-table-card ml-page-enter">
                <div className="px-6 py-4 bg-white flex justify-between items-center">
                    <h3 className="text-[15px] font-bold text-slate-900">Upcoming Events List</h3>
                    <span className="text-xs font-mono text-slate-500">{filteredEvents.length} Events Scheduled</span>
                </div>
                <ZoomableTable
                    toolbarLeft={
                        <div className="flex items-center gap-1.5 flex-wrap">
                            {(
                                [
                                    { key: 'All', label: 'All Events', count: events.length },
                                    { key: 'Upcoming', label: 'Upcoming', count: upcomingCount },
                                    { key: 'Past', label: 'Past', count: pastCount },
                                ] as const
                            ).map((tab) => {
                                const active = timeFilter === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setTimeFilter(tab.key)}
                                        className={`exec-filter-pill ${active ? 'exec-filter-pill-active' : ''}`}
                                    >
                                        <span>{tab.label}</span>
                                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${active ? 'bg-white/15 text-teal-50' : 'bg-teal-50 text-[#0F766E]'}`}>
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    }
                    searchValue={searchTerm}
                    onSearchChange={setSearchTerm}
                    searchPlaceholder="Filter scheduled events..."
                >
                    <table className="exec-table text-left text-xs">
                        <thead>
                            <tr>
                                <th onClick={() => tableCtrl.toggleSort('title')} className="cursor-pointer select-none hover:text-teal-200">
                                    Event Details <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('title')}</span>
                                </th>
                                <th onClick={() => tableCtrl.toggleSort('start_time')} className="cursor-pointer select-none hover:text-teal-200">
                                    Schedule Date <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('start_time')}</span>
                                </th>
                                <th onClick={() => tableCtrl.toggleSort('location')} className="cursor-pointer select-none hover:text-teal-200">
                                    Location <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('location')}</span>
                                </th>
                                <th className="text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="text-slate-700">
                            {tableCtrl.paginatedItems.length > 0 ? (
                                tableCtrl.paginatedItems.map((event, idx) => (
                                    <tr key={idx} className="transition-colors">
                                        <td className="py-3.5 px-4 max-w-xs">
                                            <p className="font-bold text-slate-900 leading-snug">{event.title}</p>
                                            <p className="text-slate-500 text-[11px] line-clamp-1 mt-0.5">{event.description || 'No description specified.'}</p>
                                        </td>
                                        
                                        <td className="py-3.5 px-4 font-mono text-slate-700">
                                            <div className="flex items-center gap-1.5">
                                                <Clock className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                                                <div>
                                                    <p className="font-bold text-slate-800">{format(new Date(event.start_time), 'MMM dd, yyyy')}</p>
                                                    <p className="text-[10px] text-slate-400">{format(new Date(event.start_time), 'hh:mm a')} - {format(new Date(event.end_time), 'hh:mm a')}</p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-semibold">
                                                <MapPin className="w-3 h-3 text-slate-400" />
                                                {event.location || 'Internal Office'}
                                            </span>
                                        </td>

                                        <td className="py-3.5 px-4 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <button 
                                                    onClick={() => { setIsEditing(true); setEditId(event.id || null); setEventData({...event, start_time: formatForInput(event.start_time), end_time: formatForInput(event.end_time)}); setShowModal(true); }}
                                                    className="p-1.5 text-slate-400 hover:text-[#0F766E] hover:bg-slate-100 rounded-md transition-all"
                                                    title="Edit Event"
                                                >
                                                    <Edit2 className="w-3.5 h-3.5" />
                                                </button>
                                                <button 
                                                    onClick={() => handleDeleteEvent(event.id)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all"
                                                    title="Delete Event"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={4} className="py-12 text-center text-slate-400 text-xs italic">
                                        No events scheduled.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </ZoomableTable>

                <TablePaginationFooter
                    page={tableCtrl.page}
                    totalPages={tableCtrl.totalPages}
                    pageSize={tableCtrl.pageSize}
                    totalItems={tableCtrl.totalItems}
                    startIndex={tableCtrl.startIndex}
                    endIndex={tableCtrl.endIndex}
                    itemLabel="scheduled events"
                    onPageChange={tableCtrl.setPage}
                    onPageSizeChange={tableCtrl.setPageSize}
                />
            </div>

            {toast && (
                <div
                    className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
                        toast.type === 'error'
                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                            : 'bg-[#134E4A] border-teal-700 text-white'
                    }`}
                >
                    {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-teal-300" />}
                    <span>{toast.message}</span>
                </div>
            )}

            {/* Clean White Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <h2 className="text-base font-bold text-slate-900">
                                {isEditing ? 'Edit Event Schedule' : 'Create New Event'}
                            </h2>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveEvent} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Event Title</label>
                                <input 
                                    type="text" 
                                    required 
                                    value={eventData.title} 
                                    onChange={(e) => setEventData({...eventData, title: e.target.value})} 
                                    placeholder="e.g. Weekly Intern Sync" 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white" 
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Location / Room</label>
                                <input 
                                    type="text" 
                                    value={eventData.location} 
                                    onChange={(e) => setEventData({...eventData, location: e.target.value})} 
                                    placeholder="e.g. Conference Room B / Zoom" 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white" 
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Start Date / Time</label>
                                    <input 
                                        type="datetime-local" 
                                        required 
                                        value={eventData.start_time} 
                                        onChange={(e) => setEventData({...eventData, start_time: e.target.value})} 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white" 
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">End Date / Time</label>
                                    <input 
                                        type="datetime-local" 
                                        required 
                                        value={eventData.end_time} 
                                        onChange={(e) => setEventData({...eventData, end_time: e.target.value})} 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white" 
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Description</label>
                                <textarea 
                                    value={eventData.description} 
                                    onChange={(e) => setEventData({...eventData, description: e.target.value})} 
                                    placeholder="Enter event details..." 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 h-20 outline-none focus:border-[#0F766E] focus:bg-white resize-none" 
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                                <button 
                                    type="button" 
                                    onClick={() => setShowModal(false)} 
                                    className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 font-semibold text-xs hover:bg-slate-200 transition-all"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    className="px-4 py-2 bg-[#0F766E] rounded-lg text-white font-semibold text-xs hover:bg-[#134E4A] transition-all shadow-xs"
                                >
                                    Save Event
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminCalendar;