import React, { Fragment, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../../services/api';
import { 
    Plus, Download, Edit2, Trash2, 
    CheckCircle2, Clock, AlertCircle, X,
    Paperclip, FileText, ExternalLink, Image as ImageIcon, Repeat
} from 'lucide-react';
import { exportToCSV } from '../../utils/exportCsv';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter, BulkActionBar } from '../../components/admin/TablePaginationFooter';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { TableSkeleton, EmptyState } from '../../components/ui/UiFeedback';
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
    recurrence?: 'none' | 'daily' | 'weekly';
    student_name?: string; 
    profile_pic?: string;
}

const getFullPicUrl = (path?: string) => getAssetUrl(path);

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
    const confirm = useConfirm();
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
        status: 'Pending' as Task['status'],
        recurrence: 'none' as 'none' | 'daily' | 'weekly',
    });
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    const isTaskOverdue = (task: Task) => {
        if (task.status === 'Completed' || !task.due_date) return false;
        const due = new Date(task.due_date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return !isNaN(due.getTime()) && due < today;
    };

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
                status: 'Pending',
                recurrence: 'none',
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
        postData.append('recurrence', formData.recurrence || 'none');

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
            showToast(isEditing ? 'Task directive updated!' : 'New task directive assigned!');
        } catch (err: any) {
            console.error("Task save error:", err);
            showToast(err.response?.data?.message || "Action failed.", "error");
        }
    };

    const handleExportCSV = (subset?: Task[]) => {
        const list = subset || filteredTasks;
        if (!list.length) {
            showToast('No task records to export.', 'error');
            return;
        }
        const rows = list.map((t) => ({
            ID: t.id,
            Intern: t.student_name || `User #${t.user_id}`,
            Title: t.title,
            Description: t.task_description || '',
            'Due Date': t.due_date ? new Date(t.due_date).toLocaleDateString() : 'No Due Date',
            Status: t.status,
            Routine: t.recurrence === 'daily' ? 'Daily Routine' : t.recurrence === 'weekly' ? 'Weekly Routine' : 'One-Time',
            Overdue: isTaskOverdue(t) ? 'Yes' : 'No',
            Verified: t.verified_by_mentor ? 'Yes' : 'No',
            Deliverable: t.proof_link || '',
        }));
        exportToCSV(`task_directives_${new Date().toISOString().split('T')[0]}`, rows);
        showToast(`Exported ${rows.length} task directive(s) to CSV.`);
    };

    const handleBulkComplete = async () => {
        if (!selectedTasks.length) return;
        try {
            await Promise.all(selectedTasks.map((id) => api.put(`/tasks/${id}/status`, { status: 'Completed' })));
            setTasks((prev) => prev.map((t) => (selectedTasks.includes(t.id) ? { ...t, status: 'Completed' } : t)));
            setSelectedTasks([]);
            showToast(`Marked ${selectedTasks.length} task(s) as Completed.`);
        } catch {
            showToast('Some tasks failed to update.', 'error');
        }
    };

    const handleBulkDelete = async () => {
        if (!selectedTasks.length) return;
        const ok = await confirm({
            title: `Delete ${selectedTasks.length} Task Directive(s)?`,
            message: `Permanently delete ${selectedTasks.length} selected task directive(s)? This cannot be undone.`,
            confirmLabel: `Delete ${selectedTasks.length} Task(s)`,
        });
        if (!ok) return;
        try {
            await Promise.all(selectedTasks.map((id) => api.delete(`/tasks/${id}`)));
            setTasks((prev) => prev.filter((t) => !selectedTasks.includes(t.id)));
            setSelectedTasks([]);
            showToast(`Deleted ${selectedTasks.length} task(s).`);
        } catch {
            showToast('Failed to delete selected tasks.', 'error');
        }
    };

    const handleDelete = async (id: number) => {
        const ok = await confirm({
            title: 'Delete Task Directive?',
            message: 'Are you sure you want to permanently remove this task directive record?',
            confirmLabel: 'Delete Task',
        });
        if (!ok) return;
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
                status: task.status || 'Pending',
                recurrence: task.recurrence || 'none',
            });
        } else {
            setEditingTask(null);
            setFormData({ user_id: '', title: '', task_description: '', due_date: '', status: 'Pending', recurrence: 'none' });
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
    const overdueCount = tasks.filter(t => isTaskOverdue(t)).length;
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
        const matchesFilter =
            filter === 'All' ||
            (filter === 'Overdue' ? isTaskOverdue(t) : t.status === filter);
        const matchesSearch = searchQuery === '' || 
            t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (t.student_name && t.student_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
            (t.task_description && t.task_description.toLowerCase().includes(searchQuery.toLowerCase()));
        return matchesFilter && matchesSearch;
    });

    const tableCtrl = useTableControls<Task>(filteredTasks, {
        initialPageSize: 10,
        initialSortKey: 'due_date',
        initialSortDir: 'asc',
        getSortValue: (t, key) => {
            if (key === 'student_name') return t.student_name || '';
            if (key === 'title') return t.title || '';
            if (key === 'due_date') return t.due_date ? new Date(t.due_date).getTime() : Number.MAX_SAFE_INTEGER;
            if (key === 'status') return t.status;
            return '';
        },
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
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                        onClick={() => handleExportCSV()} 
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                        title="Export Tasks to CSV"
                    >
                        <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Export CSV</span>
                    </button>

                    <button 
                        onClick={() => openModal()} 
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Task</span>
                    </button>
                </div>
            </div>

            {/* 4 DORA-Style KPI Cards */}
            <div className="ml-stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <div className="exec-table-card ml-page-enter">
                <BulkActionBar
                    selectedCount={selectedTasks.length}
                    itemLabel="task(s)"
                    onClear={() => setSelectedTasks([])}
                    actions={[
                        { label: 'Mark Completed', onClick: handleBulkComplete, tone: 'teal' },
                        {
                            label: 'Export Selected CSV',
                            onClick: () => handleExportCSV(filteredTasks.filter((t) => selectedTasks.includes(t.id))),
                            tone: 'neutral',
                        },
                        { label: 'Delete Selected', onClick: handleBulkDelete, tone: 'danger' },
                    ]}
                />
                {loading ? (
                    <TableSkeleton rows={6} cols={5} />
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                    { key: 'All', label: 'All Tasks', count: totalCount },
                                    { key: 'Pending', label: 'Pending', count: pendingCount },
                                    { key: 'In-Progress', label: 'In-Progress', count: inProgressCount },
                                    { key: 'Completed', label: 'Completed', count: completedCount },
                                    { key: 'Overdue', label: 'Overdue', count: overdueCount },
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
                            <EmptyState
                                title="No task directives found"
                                description="Assigned OJT deliverables and proofs of work matching your filter will appear here."
                            />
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
                                    <th onClick={() => tableCtrl.toggleSort('student_name')} className="cursor-pointer select-none hover:text-teal-200">
                                        Intern Assigned <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('student_name')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('title')} className="cursor-pointer select-none hover:text-teal-200">
                                        Task Details & Resources <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('title')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('due_date')} className="cursor-pointer select-none hover:text-teal-200">
                                        Due Date <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('due_date')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('status')} className="cursor-pointer select-none hover:text-teal-200">
                                        Status <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('status')}</span>
                                    </th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {tableCtrl.paginatedItems.map((task) => {
                                    const avatarStyle = getAvatarStyle(task.user_id || task.id);
                                    const initials = getInitials(task.student_name);
                                    const isChecked = selectedTasks.includes(task.id);
                                    const hasAttachment = !!task.attachment_url;
                                    const isHistoryOpen = expandedHistoryId === task.id;
                                    const overdue = isTaskOverdue(task);

                                    return (
                                        <Fragment key={task.id}>
                                        <tr className={`transition-colors ${isChecked ? 'bg-teal-50/50' : overdue ? 'bg-rose-50/25 border-l-4 border-l-rose-400' : ''}`}>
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
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <p className="font-semibold text-slate-900 leading-snug">{task.title}</p>
                                                    {task.recurrence && task.recurrence !== 'none' && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#0F766E] text-[10px] font-bold">
                                                            <Repeat className="w-2.5 h-2.5" />
                                                            {task.recurrence === 'daily' ? 'Daily Routine' : 'Weekly Routine'}
                                                        </span>
                                                    )}
                                                </div>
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
                                                                <ImageIcon className="w-3 h-3 text-[#0F766E]" />
                                                            ) : (
                                                                <FileText className="w-3 h-3 text-[#0F766E]" />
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
                                                <div className="space-y-1">
                                                    <div>{task.due_date ? new Date(task.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'No Due Date'}</div>
                                                    {overdue && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 font-sans">
                                                            <AlertCircle className="w-2.5 h-2.5" /> Overdue
                                                        </span>
                                                    )}
                                                </div>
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
                                                            <span>{task.verified_by_mentor ? 'Verified âœ“' : 'Verify Output'}</span>
                                                        </button>
                                                    )}

                                                    <button 
                                                        onClick={() => openModal(task)}
                                                        className="p-1.5 text-slate-400 hover:text-[#0F766E] hover:bg-slate-100 rounded-md transition-all cursor-pointer"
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
                <TablePaginationFooter
                    page={tableCtrl.page}
                    totalPages={tableCtrl.totalPages}
                    pageSize={tableCtrl.pageSize}
                    totalItems={tableCtrl.totalItems}
                    startIndex={tableCtrl.startIndex}
                    endIndex={tableCtrl.endIndex}
                    itemLabel="tasks"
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
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs outline-none focus:border-[#0F766E] focus:bg-white"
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
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs outline-none focus:border-[#0F766E] focus:bg-white"
                                        value={formData.due_date}
                                        onChange={(e) => setFormData({...formData, due_date: e.target.value})}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Task Title</label>
                                <input 
                                    required 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs outline-none focus:border-[#0F766E] focus:bg-white"
                                    value={formData.title}
                                    onChange={(e) => setFormData({...formData, title: e.target.value})}
                                    placeholder="e.g. Update API Integration"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                                    <Repeat className="w-3.5 h-3.5 text-[#0F766E]" />
                                    <span>Routine Schedule (Recurrence)</span>
                                </label>
                                <select
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs outline-none focus:border-[#0F766E] focus:bg-white"
                                    value={formData.recurrence}
                                    onChange={(e) => setFormData({ ...formData, recurrence: e.target.value as 'none' | 'daily' | 'weekly' })}
                                >
                                    <option value="none">One-Time Deliverable (Standard)</option>
                                    <option value="daily">Daily Routine (Auto-resets to Pending every morning)</option>
                                    <option value="weekly">Weekly Routine (Auto-resets to Pending every Monday)</option>
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-600">Description / Guidelines</label>
                                <textarea 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs h-24 outline-none focus:border-[#0F766E] focus:bg-white resize-none"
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
                                        className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-[#0F766E] hover:file:bg-teal-100 border border-slate-200 hover:border-[#0F766E] rounded-lg bg-slate-50 transition-colors cursor-pointer"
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
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 text-xs outline-none focus:border-[#0F766E] focus:bg-white"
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
                                    className="px-4 py-2 bg-[#0F766E] rounded-lg text-white font-semibold text-xs hover:bg-[#134E4A] transition-all shadow-xs"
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