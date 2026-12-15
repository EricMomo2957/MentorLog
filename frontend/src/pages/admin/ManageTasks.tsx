import React, { Fragment, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../../services/api';
import { 
    Plus, Download, Edit2, Trash2, 
    CheckCircle2, Clock, AlertCircle, ChevronLeft, ChevronRight, X,
    Paperclip, FileText, ExternalLink, Image as ImageIcon
} from 'lucide-react';
import { KpiCard, ModernBarChartCard, SmoothLineChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';

interface User {
    id: number;
    full_name: string;
    email?: string;
    profile_pic?: string;
    role: 'admin' | 'student';
}

interface Task {
    id: number;
    user_id: number;
    title: string;
    task_description: string;
    status: 'Pending' | 'In-Progress' | 'Completed';
    due_date: string;
    attachment_url?: string;
    attachment_name?: string;
    proof_link?: string;
    proof_file_url?: string;
    submission_notes?: string;
    verified_by_mentor?: boolean;
    student_name?: string; 
    profile_pic?: string;
}

const getFullPicUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    return `http://localhost:5000${path}`;
};

const pastelAvatarStyles = [
    'bg-purple-100 text-purple-700 border-purple-200',
    'bg-blue-100 text-blue-700 border-blue-200',
    'bg-pink-100 text-pink-700 border-pink-200',
    'bg-emerald-100 text-emerald-700 border-emerald-200',
    'bg-amber-100 text-amber-700 border-amber-200',
    'bg-rose-100 text-rose-700 border-rose-200',
    'bg-indigo-100 text-indigo-700 border-indigo-200',
];

const getAvatarStyle = (id: number) => pastelAvatarStyles[id % pastelAvatarStyles.length];

const getInitials = (name?: string) => {
    if (!name) return 'UN';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
};

const isImageFile = (filename?: string) => {
    if (!filename) return false;
    const ext = filename.toLowerCase();
    return ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.webp') || ext.endsWith('.gif');
};

const ManageTasks = () => {
    const location = useLocation();
    const [tasks, setTasks] = useState<Task[]>([]);
    const [students, setStudents] = useState<User[]>([]);
    const [filter, setFilter] = useState<string>('All');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [loading, setLoading] = useState(true);
    const [selectedTasks, setSelectedTasks] = useState<number[]>([]);
    const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);
    
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
    const [formData, setFormData] = useState({
        user_id: '',
        title: '',
        task_description: '',
        due_date: '',
        status: 'Pending' as Task['status']
    });

    const fetchDatabaseData = async () => {
        setLoading(true);
        try {
            const [studentRes, taskRes] = await Promise.all([
                api.get('/admin/students'),
                api.get('/tasks/all')
            ]);

            const studentList = studentRes.data?.data || studentRes.data || [];
            const taskList = taskRes.data?.data || taskRes.data || [];
            setStudents(studentList);
            setTasks(taskList);
        } catch (err) {
            console.error("Database connection failed:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDatabaseData();
        if (location.state?.studentId) {
            setEditingTask(null);
            setFormData({
                user_id: location.state.studentId.toString(),
                title: '',
                task_description: '',
                due_date: '',
                status: 'Pending'
            });
            setIsModalOpen(true);
        }
    }, [location.state]);

    const toggleStatus = async (task: Task) => {
        const statusOrder: Task['status'][] = ['Pending', 'In-Progress', 'Completed'];
        const nextStatus = statusOrder[(statusOrder.indexOf(task.status) + 1) % statusOrder.length];

        try {
            await api.put(`/tasks/${task.id}/status`, { status: nextStatus });
            setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: nextStatus } : t));
        } catch (err) { console.error(err); }
    };

    const handleSaveTask = async (e: React.FormEvent) => {
        e.preventDefault();
        const isEditing = !!editingTask;
        const targetUserId = formData.user_id ? parseInt(formData.user_id, 10) : undefined;

        const postData = new FormData();
        if (targetUserId) postData.append('student_id', targetUserId.toString());
        postData.append('user_id', targetUserId ? targetUserId.toString() : '');
        postData.append('title', formData.title);
        postData.append('task_description', formData.task_description);
        postData.append('due_date', formData.due_date);
        postData.append('status', formData.status);

        if (attachmentFile) {
            postData.append('attachment', attachmentFile);
        }

        try {
            if (isEditing && editingTask) {
                await api.put(`/tasks/${editingTask.id}`, postData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            } else {
                await api.post('/tasks/assign', postData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            }
            await fetchDatabaseData();
            closeModal();
        } catch (err: any) {
            console.error("Task save error:", err);
            alert(err.response?.data?.message || "Action failed.");
        }
    };

    const handleDelete = async (id: number) => {
        if (!window.confirm("Delete this task directive record?")) return;
        try {
            await api.delete(`/tasks/${id}`);
            setTasks(prev => prev.filter(t => t.id !== id));
        } catch (err) { console.error(err); }
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingTask(null);
    };

    const openModal = (task?: Task) => {
        setAttachmentFile(null);
        if (task) {
            setEditingTask(task);
            let formattedDueDate = '';
            if (task.due_date) {
                const d = new Date(task.due_date);
                if (!isNaN(d.getTime())) {
                    formattedDueDate = d.toISOString().split('T')[0];
                }
            }
            setFormData({
                user_id: task.user_id ? task.user_id.toString() : '',
                title: task.title || '',
                task_description: task.task_description || '',
                due_date: formattedDueDate,
                status: task.status || 'Pending'
            });
        } else {
            setEditingTask(null);
            setFormData({ user_id: '', title: '', task_description: '', due_date: '', status: 'Pending' });
        }
        setIsModalOpen(true);
    };

    const toggleVerifyDeliverable = async (taskId: number, currentVerified?: boolean) => {
        try {
            await api.put(`/tasks/${taskId}/verify`, { verified: !currentVerified });
            fetchDatabaseData();
        } catch (error) {
            console.error("Failed to update verification status:", error);
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'Completed': 
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full"><CheckCircle2 className="w-3 h-3" /> Completed</span>;
            case 'In-Progress': 
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full"><Clock className="w-3 h-3" /> In-Progress</span>;
            default: 
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full"><AlertCircle className="w-3 h-3" /> Pending</span>;
        }
    };

    const pendingCount = tasks.filter(t => t.status === 'Pending').length;
    const inProgressCount = tasks.filter(t => t.status === 'In-Progress').length;
    const completedCount = tasks.filter(t => t.status === 'Completed').length;
    const totalCount = tasks.length;
    const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    // Task Timeline Trend (grouped by due_date)
    const taskTrendMap: Record<string, { sortKey: string; label: string; Pending: number; InProgress: number; Completed: number }> = {};
    tasks.forEach(t => {
        if (!t.due_date) return;
        const ymd = String(t.due_date).split('T')[0];
        if (!taskTrendMap[ymd]) {
            const d = new Date(ymd + 'T00:00:00');
            const label = isNaN(d.getTime()) ? ymd : d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
            taskTrendMap[ymd] = { sortKey: ymd, label, Pending: 0, InProgress: 0, Completed: 0 };
        }
        if (t.status === 'Completed') taskTrendMap[ymd].Completed += 1;
        else if (t.status === 'In-Progress') taskTrendMap[ymd].InProgress += 1;
        else taskTrendMap[ymd].Pending += 1;
    });
    const taskTrendData = Object.values(taskTrendMap).sort((a, b) => a.sortKey.localeCompare(b.sortKey)).slice(-12);

    const taskStatusBarData = [
        { status: 'Pending', count: pendingCount },
        { status: 'In-Progress', count: inProgressCount },
        { status: 'Completed', count: completedCount },
    ];

    const taskDonutData = [
        { name: 'Completed', value: completedCount, color: '#2563EB' },
        { name: 'In-Progress', value: inProgressCount, color: '#38BDF8' },
        { name: 'Pending', value: pendingCount, color: '#F59E0B' },
    ];

    const filteredTasks = tasks.filter(t => {
        const matchesFilter = filter === 'All' || t.status === filter;
        const matchesSearch = searchQuery === '' || 
            t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (t.student_name && t.student_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
            (t.task_description && t.task_description.toLowerCase().includes(searchQuery.toLowerCase()));
        return matchesFilter && matchesSearch;
    });

    const toggleSelectAll = () => {
        if (selectedTasks.length === filteredTasks.length) {
            setSelectedTasks([]);
        } else {
            setSelectedTasks(filteredTasks.map(t => t.id));
        }
    };

    const toggleSelectTask = (id: number) => {
        if (selectedTasks.includes(id)) {
            setSelectedTasks(prev => prev.filter(item => item !== id));
        } else {
            setSelectedTasks(prev => [...prev, id]);
        }
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* Executive Page Header Strip */}
            <div className="exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <FileText className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                OJT Task Directives
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Live Directives
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Manage, assign, attach resources, and track intern project tasks
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => alert("Exporting task ledger...")} 
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                        title="Export Tasks"
                    >
                        <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Export</span>
                    </button>

                    <button 
                        onClick={() => openModal()} 
                        className="bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Task</span>
                    </button>
                </div>
            </div>

            {/* 4 DORA-Style KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                    title="Total Tasks"
                    value={totalCount}
                    trendText={`${completionRate}%`}
                    trendSubtext="completion rate"
                    trendTone="blue"
                    active={filter === 'All'}
                    onClick={() => setFilter('All')}
                />
                <KpiCard
                    title="Pending Tasks"
                    value={pendingCount}
                    trendText="Awaiting start"
                    trendSubtext="assigned directives"
                    trendTone={pendingCount > 0 ? 'warning' : 'positive'}
                    active={filter === 'Pending'}
                    onClick={() => setFilter(filter === 'Pending' ? 'All' : 'Pending')}
                />
                <KpiCard
                    title="In-Progress"
                    value={inProgressCount}
                    trendText="Active work"
                    trendSubtext="in intern pipeline"
                    trendTone="blue"
                    active={filter === 'In-Progress'}
                    onClick={() => setFilter(filter === 'In-Progress' ? 'All' : 'In-Progress')}
                />
                <KpiCard
                    title="Completed Tasks"
                    value={completedCount}
                    trendText="Delivered"
                    trendSubtext="ready for review"
                    trendTone="positive"
                    active={filter === 'Completed'}
                    onClick={() => setFilter(filter === 'Completed' ? 'All' : 'Completed')}
                />
            </div>

            {/* Analytics Row: Task Timeline Line Graph + Status Bar & Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <SmoothLineChartCard
                    className="lg:col-span-5"
                    title="Task Schedule Trend"
                    subtitle="Directives grouped by target due date"
                    data={taskTrendData}
                    xKey="label"
                    height={210}
                    series={[
                        { dataKey: 'Completed', name: 'Completed', color: '#2563EB' },
                        { dataKey: 'InProgress', name: 'In-Progress', color: '#38BDF8' },
                        { dataKey: 'Pending', name: 'Pending', color: '#F59E0B' },
                    ]}
                    emptyText="Assign tasks with due dates to view timeline."
                />
                <ModernBarChartCard
                    className="lg:col-span-4"
                    title="Tasks by Status"
                    subtitle="Workload volume comparison"
                    data={taskStatusBarData}
                    xKey="status"
                    series={[{ dataKey: 'count', name: 'Tasks', color: '#2563EB' }]}
                    barColors={['#F59E0B', '#38BDF8', '#10B981']}
                    height={210}
                />
                <DonutBreakdownCard
                    className="lg:col-span-3"
                    title="Completion Split"
                    subtitle="Overall progress"
                    data={taskDonutData}
                    centerLabel={`${completionRate}%`}
                    centerCaption="Done"
                    height={175}
                />
            </div>

            {/* Executive Table Container */}
            <div className="exec-table-card">
                {loading ? (
                    <div className="py-20 text-center text-slate-400 text-xs font-medium animate-pulse">
                        Loading task directives...
                    </div>
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                    { key: 'All', label: 'All Tasks', count: totalCount },
                                    { key: 'Pending', label: 'Pending', count: pendingCount },
                                    { key: 'In-Progress', label: 'In-Progress', count: inProgressCount },
                                    { key: 'Completed', label: 'Completed', count: completedCount },
                                ].map((tab) => {
                                    const activeTab = filter === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setFilter(tab.key)}
                                            className={`exec-filter-pill ${activeTab ? 'exec-filter-pill-active' : ''}`}
                                        >
                                            <span>{tab.label}</span>
                                            <span
                                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                                                    activeTab
                                                        ? 'bg-white/15 text-teal-50'
                                                        : 'bg-teal-50 text-[#0F766E]'
                                                }`}
                                            >
                                                {tab.count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        }
                        searchValue={searchQuery}
                        onSearchChange={setSearchQuery}
                        searchPlaceholder="Search tasks or interns..."
                    >
                        {filteredTasks.length === 0 ? (
                            <div className="py-16 text-center text-slate-500 text-xs font-medium">
                                No task directives found.
                            </div>
                        ) : (
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th className="w-10 text-center">
                                        <input 
                                            type="checkbox"
                                            checked={selectedTasks.length === filteredTasks.length && filteredTasks.length > 0}
                                            onChange={toggleSelectAll}
                                            className="rounded border-teal-400/50 accent-teal-400 cursor-pointer"
                                        />
                                    </th>
                                    <th>Intern Assigned ↕</th>
                                    <th>Task Details & Resources ↕</th>
                                    <th>Due Date ↕</th>
                                    <th>Status ↕</th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {filteredTasks.map((task) => {
                                    const avatarStyle = getAvatarStyle(task.user_id || task.id);
                                    const initials = getInitials(task.student_name);
                                    const isChecked = selectedTasks.includes(task.id);
                                    const hasAttachment = !!task.attachment_url;
                                    const isHistoryOpen = expandedHistoryId === task.id;

                                    return (
                                        <Fragment key={task.id}>
                                        <tr className={`transition-colors ${isChecked ? 'bg-teal-50/50' : ''}`}>
                                            <td className="py-3.5 px-4 text-center">
                                                <input 
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelectTask(task.id)}
                                                    className="rounded border-slate-300 accent-teal-700 cursor-pointer"
                                                />
                                            </td>
                                            
                                            {/* Student Column */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3">
                                                    {task.profile_pic ? (
                                                        <img 
                                                            src={getFullPicUrl(task.profile_pic)} 
                                                            alt={task.student_name} 
                                                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 shadow-xs" 
                                                        />
                                                    ) : (
                                                        <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${avatarStyle}`}>
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-bold text-slate-900 leading-tight">{task.student_name || 'System Student'}</p>
                                                        <p className="text-[10px] text-slate-400 font-mono">ID: #{task.user_id}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Task Details & Attached Resources */}
                                            <td className="py-3.5 px-4 max-w-sm space-y-1.5">
                                                <p className="font-semibold text-slate-900 leading-snug">{task.title}</p>
                                                <p className="text-slate-500 text-[11px] line-clamp-2">{task.task_description}</p>
                                                
                                                {/* Mentor Attachment Badge */}
                                                {hasAttachment && (
                                                    <div className="pt-0.5">
                                                        <a 
                                                            href={getFullPicUrl(task.attachment_url)} 
                                                            target="_blank" 
                                                            rel="noopener noreferrer" 
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-all shadow-2xs group"
                                                        >
                                                            {isImageFile(task.attachment_name || task.attachment_url) ? (
                                                                <ImageIcon className="w-3 h-3 text-blue-600" />
                                                            ) : (
                                                                <FileText className="w-3 h-3 text-blue-600" />
                                                            )}
                                                            <span className="truncate max-w-[160px]">Mentor Resource</span>
                                                            <ExternalLink className="w-2.5 h-2.5 text-blue-400 group-hover:translate-x-0.5 transition-transform" />
                                                        </a>
                                                    </div>
                                                )}

                                                {/* Student Deliverable Link & Notes */}
                                                {task.proof_link && (
                                                    <div className="pt-0.5">
                                                        <a 
                                                            href={task.proof_link.startsWith('http') ? task.proof_link : `https://${task.proof_link}`} 
                                                            target="_blank" 
                                                            rel="noopener noreferrer" 
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-all shadow-2xs group"
                                                        >
                                                            <ExternalLink className="w-3 h-3 text-indigo-600" />
                                                            <span className="truncate max-w-[180px]">Intern Deliverable: {task.proof_link}</span>
                                                        </a>
                                                    </div>
                                                )}

                                                {task.submission_notes && (
                                                    <p className="text-[10px] text-slate-500 italic bg-slate-50 p-1.5 rounded border border-slate-100">
                                                        "{task.submission_notes}"
                                                    </p>
                                                )}
                                            </td>

                                            {/* Due Date */}
                                            <td className="py-3.5 px-4 font-mono text-slate-600">
                                                {task.due_date ? new Date(task.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'No Due Date'}
                                            </td>

                                            {/* Status & Verification */}
                                            <td className="py-3.5 px-4 space-y-1">
                                                <button onClick={() => toggleStatus(task)} title="Click to toggle status">
                                                    {getStatusBadge(task.status)}
                                                </button>
                                                {task.status === 'Completed' && (
                                                    <div>
                                                        {task.verified_by_mentor ? (
                                                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                                                                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified Output
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700">
                                                                <Clock className="w-3 h-3 text-amber-600" /> Unreviewed Output
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3.5 px-4 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <HistoryToggleButton
                                                        isOpen={isHistoryOpen}
                                                        onClick={() =>
                                                            setExpandedHistoryId(isHistoryOpen ? null : task.id)
                                                        }
                                                    />
                                                    {task.status === 'Completed' && (
                                                        <button
                                                            onClick={() => toggleVerifyDeliverable(task.id, task.verified_by_mentor)}
                                                            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                                                task.verified_by_mentor
                                                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-300'
                                                                    : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-2xs'
                                                            }`}
                                                            title="Toggle mentor verification for student deliverable"
                                                        >
                                                            <CheckCircle2 className="w-3 h-3" />
                                                            <span>{task.verified_by_mentor ? 'Verified ✓' : 'Verify Output'}</span>
                                                        </button>
                                                    )}

                                                    <button 
                                                        onClick={() => openModal(task)}
                                                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-md transition-all cursor-pointer"
                                                        title="Edit Task & Resource Attachments"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button 
                                                        onClick={() => handleDelete(task.id)}
                                                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all cursor-pointer"
                                                        title="Delete Task"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        {isHistoryOpen && (
                                            <StudentHistoryExpandableRow
                                                colSpan={6}
                                                userId={task.user_id}
                                                studentName={task.student_name || 'System Student'}
                                                studentRef={`ID: #${task.user_id}`}
                                            />
                                        )}
                                        </Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                        )}
                    </ZoomableTable>
                )}

                {/* Table Footer Pagination */}
                <div className="exec-table-footer flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                        <span>Displaying</span>
                        <select className="bg-white border border-slate-200 rounded-full px-2.5 py-1 text-xs text-slate-700 outline-none">
                            <option value="10">10</option>
                            <option value="20">20</option>
                            <option value="50">50</option>
                        </select>
                        <span>out of {filteredTasks.length} tasks</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-slate-200 bg-white text-slate-500 font-medium text-xs disabled:opacity-45" disabled>
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>Previous</span>
                        </button>
                        <button className="w-7 h-7 rounded-full bg-[#0F766E] text-white font-bold text-xs flex items-center justify-center shadow-xs">1</button>
                        <button className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-slate-200 bg-white text-slate-500 font-medium text-xs disabled:opacity-45" disabled>
                            <span>Next</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Task Add / Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white border border-slate-200 w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h2 className="text-lg font-bold text-slate-900">
                                {editingTask ? 'Edit Task Directive' : 'Assign New Task Directive'}
                            </h2>
                            <button onClick={closeModal} className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveTask} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Assignee</label>
                                    <select 
                                        required 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white"
                                        value={formData.user_id}
                                        onChange={(e) => setFormData({...formData, user_id: e.target.value})}
                                    >
                                        <option value="">Select Student</option>
                                        {students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Due Date</label>
                                    <input 
                                        type="date" 
                                        required 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white"
                                        value={formData.due_date}
                                        onChange={(e) => setFormData({...formData, due_date: e.target.value})}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Task Title</label>
                                <input 
                                    required 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white"
                                    value={formData.title}
                                    onChange={(e) => setFormData({...formData, title: e.target.value})}
                                    placeholder="e.g. Update API Integration"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Description / Guidelines</label>
                                <textarea 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs h-24 outline-none focus:border-blue-500 focus:bg-white resize-none"
                                    value={formData.task_description}
                                    onChange={(e) => setFormData({...formData, task_description: e.target.value})}
                                    placeholder="Enter detailed instructions for student..."
                                />
                            </div>

                            {/* File Resource Attachment Input */}
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600 flex items-center justify-between">
                                    <span>Photo / Document Resource</span>
                                    <span className="text-[10px] text-slate-400 font-normal">Images, PDF, DOCX, ZIP (Optional)</span>
                                </label>
                                <div className="flex items-center gap-2">
                                    <input 
                                        type="file" 
                                        onChange={(e) => setAttachmentFile(e.target.files ? e.target.files[0] : null)}
                                        className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-slate-200 rounded-lg bg-slate-50 cursor-pointer"
                                    />
                                </div>
                                {editingTask?.attachment_url && !attachmentFile && (
                                    <p className="text-[11px] text-emerald-600 font-medium flex items-center gap-1 mt-1">
                                        <Paperclip className="w-3.5 h-3.5" /> Current Resource: <a href={getFullPicUrl(editingTask.attachment_url)} target="_blank" rel="noopener noreferrer" className="underline font-bold">{editingTask.attachment_name || 'Attached File'}</a>
                                    </p>
                                )}
                            </div>

                            {editingTask && (
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-600">Task Status</label>
                                    <select 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs outline-none focus:border-blue-500 focus:bg-white"
                                        value={formData.status}
                                        onChange={(e) => setFormData({...formData, status: e.target.value as Task['status']})}
                                    >
                                        <option value="Pending">Pending</option>
                                        <option value="In-Progress">In-Progress</option>
                                        <option value="Completed">Completed</option>
                                    </select>
                                </div>
                            )}

                            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                                <button 
                                    type="button" 
                                    onClick={closeModal} 
                                    className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 font-semibold text-xs hover:bg-slate-200 transition-all"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    className="px-4 py-2 bg-blue-600 rounded-lg text-white font-semibold text-xs hover:bg-blue-700 transition-all shadow-xs"
                                >
                                    Save Task Directive
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageTasks;