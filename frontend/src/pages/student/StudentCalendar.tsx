import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { exportToCSV } from '../../utils/exportCsv';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { 
    ChevronLeft, ChevronRight, Plus, 
    MapPin, Clock, Download, X, CheckCircle2, AlertCircle
} from 'lucide-react';
import { 
  format, addMonths, subMonths, startOfMonth, endOfMonth, 
  startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay 
} from 'date-fns';

interface CalendarEvent {
    id?: number;
    user_id: string;
    title: string;
    description: string;
    location: string;
    start_time: string;
    end_time: string;
}

const StudentCalendar = () => {
    const confirm = useConfirm();
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    const initialFormState: CalendarEvent = {
        user_id: localStorage.getItem('userId') || '',
        title: '',
        description: '',
        location: '',
        start_time: '',
        end_time: ''
    };

    const [formData, setFormData] = useState<CalendarEvent>(initialFormState);

    // --- DATA FETCHING ---
    const fetchMyEvents = useCallback(async () => {
        const userId = localStorage.getItem('userId');
        if (!userId) return;
        try {
            const response = await api.get('/events', {
                params: { user_id: userId }
            });
            const data = Array.isArray(response.data) ? response.data : (response.data?.data || []);
            setEvents(data);
        } catch (err) {
            console.error("Error loading personal calendar", err);
        }
    }, []);

    useEffect(() => {
        let isMounted = true;
        const loadData = async () => {
            if (isMounted) await fetchMyEvents();
        };
        loadData();
        return () => { isMounted = false; };
    }, [fetchMyEvents]);

    // --- HANDLERS ---
    const openAddModal = () => {
        setFormData(initialFormState);
        setIsEditing(false);
        setIsModalOpen(true);
    };

    const formatForInput = (dateStr: string | undefined) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return '';
        return format(date, "yyyy-MM-dd'T'HH:mm");
    };

    const openEditModal = (event: CalendarEvent) => {
        setFormData({
            ...event,
            start_time: formatForInput(event.start_time),
            end_time: formatForInput(event.end_time)
        });
        setIsEditing(true);
        setIsModalOpen(true);
    };

    const openAddModalForDay = (day: Date) => {
        const ymd = format(day, 'yyyy-MM-dd');
        setFormData({
            ...initialFormState,
            start_time: `${ymd}T09:00`,
            end_time: `${ymd}T10:00`,
        });
        setIsEditing(false);
        setIsModalOpen(true);
    };

    const handleExportCSV = () => {
        if (!events.length) {
            showToast('No scheduled events to export.', 'error');
            return;
        }
        const rows = events.map((e) => ({
            Title: e.title,
            Description: e.description || '',
            Location: e.location || 'Online / Internal',
            'Start Time': e.start_time ? new Date(e.start_time).toLocaleString() : '',
            'End Time': e.end_time ? new Date(e.end_time).toLocaleString() : '',
        }));
        exportToCSV(`student_schedule_${new Date().toISOString().split('T')[0]}`, rows);
        showToast(`Exported ${rows.length} event(s) to CSV.`);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        const userId = localStorage.getItem('userId');
        if (!userId) {
            showToast("User session expired.", "error");
            return;
        }

        const payload = { ...formData, user_id: userId };

        try {
            if (isEditing && formData.id) {
                await api.put(`/events/${formData.id}`, payload);
                showToast('Event updated!');
            } else {
                await api.post('/events/add', payload);
                showToast('New event added to your schedule!');
            }
            setIsModalOpen(false);
            fetchMyEvents(); 
            setSelectedEvent(null);
        } catch (err) {
            console.error("Error saving event", err);
            showToast("Failed to save event.", "error");
        }
    };

    const handleDelete = async (id: number) => {
        const userId = localStorage.getItem('userId');
        if (!userId) return;
        const ok = await confirm({
            title: 'Delete Personal Event?',
            message: 'Are you sure you want to remove this event from your schedule?',
            confirmLabel: 'Delete Event',
        });
        if (!ok) return;
        
        try {
            await api.delete(`/events/${id}`, { params: { user_id: userId } });
            showToast('Event removed from schedule.');
            fetchMyEvents(); 
            setSelectedEvent(null);
        } catch (err) {
            console.error("Error deleting event", err);
            showToast("Could not delete event.", "error");
        }
    };

    // --- CALENDAR GENERATION ---
    const days = eachDayOfInterval({
        start: startOfWeek(startOfMonth(currentMonth)),
        end: endOfWeek(endOfMonth(currentMonth))
    });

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
                                Personal Schedule &amp; Calendar
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Events &amp; Deadlines
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Manage your personal OJT schedule, deadlines, and academic events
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
                        onClick={openAddModal}
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create Event</span>
                    </button>
                </div>
            </div>

            {/* Control Bar (Automoor Style) */}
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

                <span className="text-xs font-mono text-slate-500">
                    {events.length} Scheduled Events
                </span>
            </div>

            {/* Calendar Main Split View */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Calendar Main Grid */}
                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                    <div className="overflow-x-auto touch-scroll-x">
                    <div className="min-w-[580px]">
                    <div className="grid grid-cols-7 bg-slate-50/80 border-b border-slate-200 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                            <div key={d} className="py-2.5 border-r border-slate-200/60 last:border-r-0">{d}</div>
                        ))}
                    </div>

                    <div className="grid grid-cols-7">
                        {days.map((day, i) => {
                            const dayEvents = events.filter(e => isSameDay(new Date(e.start_time), day));
                            const isToday = isSameDay(day, new Date());
                            const isCurrentMonth = isSameMonth(day, currentMonth);

                            return (
                                <div 
                                    key={i} 
                                    onClick={() => openAddModalForDay(day)}
                                    title={`Click to add event on ${format(day, 'MMM dd, yyyy')}`}
                                    className={`min-h-24 p-2 border-r border-b border-slate-200/60 transition-all cursor-pointer ${!isCurrentMonth ? 'bg-slate-50/50 opacity-40' : 'hover:bg-teal-50/40'}`}
                                >
                                    <div className="flex justify-between items-start mb-1">
                                        <span className={`text-xs font-mono font-bold w-5 h-5 rounded-md flex items-center justify-center ${
                                            isToday ? 'bg-[#0F766E] text-white shadow-xs' : 'text-slate-500'
                                        }`}>
                                            {format(day, 'd')}
                                        </span>
                                    </div>
                                    
                                    <div className="space-y-1">
                                        {dayEvents.slice(0, 3).map(e => (
                                            <div 
                                                key={e.id} 
                                                onClick={(ev) => { ev.stopPropagation(); setSelectedEvent(e); }}
                                                className="text-[10px] bg-teal-50 text-[#0F766E] p-1 px-1.5 rounded-md border border-teal-200 font-semibold cursor-pointer hover:bg-teal-100 transition-colors truncate shadow-2xs"
                                            >
                                                {e.title}
                                            </div>
                                        ))}
                                        {dayEvents.length > 3 && (
                                            <p className="text-[9px] text-slate-400 font-semibold px-1">+{dayEvents.length - 3} more</p>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    </div>
                    </div>
                </div>

                {/* Focus View Sidebar */}
                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4 h-fit sticky top-20">
                    <div className="border-b border-slate-100 pb-3">
                        <h3 className="text-sm font-bold text-slate-900">Event Details & Focus</h3>
                        <p className="text-[11px] text-slate-500">Select any event on the calendar to inspect</p>
                    </div>

                    {selectedEvent ? (
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <span className="inline-block px-2.5 py-0.5 text-[10px] font-semibold text-[#0F766E] bg-teal-50 border border-teal-200 rounded-full">
                                    Selected Event
                                </span>
                                <h4 className="text-base font-bold text-slate-900">{selectedEvent.title}</h4>
                                <p className="text-xs text-slate-600 leading-relaxed">{selectedEvent.description || "No description provided."}</p>
                            </div>

                            <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                                <div className="flex items-center gap-2">
                                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                    <span>{selectedEvent.location || "Online / Internal"}</span>
                                </div>
                                <div className="flex items-center gap-2 font-mono">
                                    <Clock className="w-3.5 h-3.5 text-[#0F766E]" />
                                    <span>{format(new Date(selectedEvent.start_time), 'MMM dd, yyyy - hh:mm a')}</span>
                                </div>
                            </div>

                            <div className="flex gap-2 pt-3 border-t border-slate-100">
                                <button 
                                    onClick={() => openEditModal(selectedEvent)}
                                    className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-all"
                                >
                                    Edit Event
                                </button>
                                <button 
                                    onClick={() => selectedEvent.id && handleDelete(selectedEvent.id)}
                                    className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs rounded-lg transition-all"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="py-12 text-center text-slate-400 text-xs italic">
                            Click an event in the calendar grid to view full details.
                        </div>
                    )}
                </div>
            </div>

            {/* Event Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <h2 className="text-base font-bold text-slate-900">
                                {isEditing ? 'Edit Personal Event' : 'Create New Event'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Event Title</label>
                                <input 
                                    type="text"
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                    placeholder="Event Title" 
                                    value={formData.title}
                                    onChange={e => setFormData({...formData, title: e.target.value})}
                                    required 
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Description</label>
                                <textarea 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 h-20 outline-none focus:border-[#0F766E] focus:bg-white resize-none"
                                    placeholder="Description"
                                    value={formData.description}
                                    onChange={e => setFormData({...formData, description: e.target.value})}
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Location</label>
                                <input 
                                    type="text"
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                    placeholder="Location"
                                    value={formData.location}
                                    onChange={e => setFormData({...formData, location: e.target.value})}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Start Time</label>
                                    <input 
                                        type="datetime-local" 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                        value={formData.start_time}
                                        onChange={e => setFormData({...formData, start_time: e.target.value})}
                                        required 
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">End Time</label>
                                    <input 
                                        type="datetime-local" 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                        value={formData.end_time}
                                        onChange={e => setFormData({...formData, end_time: e.target.value})}
                                        required 
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 font-semibold text-xs hover:bg-slate-200 transition-all cursor-pointer">Cancel</button>
                                <button type="submit" className="px-4 py-2 bg-[#0F766E] text-white font-semibold text-xs rounded-lg hover:bg-[#134E4A] transition-all shadow-xs cursor-pointer">Save Event</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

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
        </div>
    );
};

export default StudentCalendar;