import { Fragment, useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { exportToCSV } from '../../utils/exportCsv';
import { 
    Download, Edit2, Trash2, CheckCircle2, 
    XCircle, X, UserPlus,
    Eye, School, 
    Briefcase, User, ShieldCheck, Mail, Award, FileSpreadsheet,
    Building2, AlertCircle, Link2, Upload, Archive, FolderCheck, Send
} from 'lucide-react';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter, BulkActionBar } from '../../components/admin/TablePaginationFooter';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { TableSkeleton, EmptyState } from '../../components/ui/UiFeedback';
import CertificateOfCompletionModal from '../../components/CertificateOfCompletionModal';
import FinalGradeSheetModal from '../../components/FinalGradeSheetModal';
import { OJTClearancePackModal } from '../../components/OJTClearancePackModal';
import { BulkImportStudentsModal } from '../../components/admin/BulkImportStudentsModal';
import { SupervisorMagicLinkModal } from '../../components/SupervisorMagicLinkModal';
import { KpiCard, ModernBarChartCard, DonutBreakdownCard } from '../../components/ui/DashboardWidgets';
import {
    HistoryToggleButton,
    StudentHistoryExpandableRow,
} from '../../components/admin/StudentLoginHistoryPanel';
import { ZoomableTable } from '../../components/admin/ZoomableTable';

interface Student {
    id: number;
    full_name: string;
    member_title?: string;
    first_name?: string;
    middle_name?: string;
    last_name?: string;
    id_number?: string;
    student_id: string;
    email: string;
    phone?: string;
    date_of_birth?: string;
    age?: number | string;
    gender?: string;
    civil_status?: string;
    address?: string;
    school_name?: string;
    course?: string;
    year_level?: string;
    it_position?: string;
    profile_pic?: string;
    ojt_hours_required: number;
    rendered_hours?: number;
    total_absences?: number;
    this_month_absences?: number;
    enrollment_date?: string;
    enrollment_month?: string;
    enrollment_year?: number;
    semester?: string;
    last_log_date?: string | null;
    ojt_batch?: string;
    is_archived?: boolean;
    is_active: boolean;
    created_at?: string;
    // Industry Training Supervisor
    supervisor_name?: string;
    supervisor_designation?: string;
    supervisor_email?: string;
    supervisor_phone?: string;
    supervisor_department?: string;
    // Emergency Contact
    emergency_contact_name?: string;
    emergency_contact_relationship?: string;
    emergency_contact_phone?: string;
    emergency_contact_address?: string;
}

const IT_POSITIONS = [
    'Software Engineer / Developer',
    'Frontend Web Developer',
    'Backend Web Developer',
    'Full Stack Web Developer',
    'Mobile App Developer (iOS / Android)',
    'UI/UX Designer & Researcher',
    'Quality Assurance (QA) Tester / Software QA',
    'Data Analyst / Business Intelligence',
    'Data Scientist / AI & ML Engineer',
    'Database Administrator (DBA)',
    'DevOps & Cloud Infrastructure Engineer',
    'Cybersecurity / Information Security Specialist',
    'Network & Systems Administrator',
    'IT Technical Support & Helpdesk',
    'IT Technical Writer & Systems Analyst',
    'IT Project Manager / Scrum Master',
    'Administrator / OJT Supervisor',
    'Other IT Specialization'
];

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

const getFullPicUrl = (path?: string) => getAssetUrl(path);

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

const resolveStudentScheduleMeta = (s: Student) => {
    const rawDate = s.enrollment_date || (s.created_at ? String(s.created_at).split('T')[0] : '');
    let dateObj = rawDate ? new Date(`${rawDate}T00:00:00`) : new Date();
    if (isNaN(dateObj.getTime())) dateObj = new Date();

    const year = s.enrollment_year || dateObj.getFullYear();
    const month = s.enrollment_month || MONTH_NAMES[dateObj.getMonth()] || 'January';
    const monthIdx = dateObj.getMonth();
    const semester =
        (s.semester || s.ojt_batch || '').trim() ||
        (monthIdx >= 7 && monthIdx <= 11
            ? `1st Sem AY ${year}-${year + 1}`
            : monthIdx <= 4
                ? `2nd Sem AY ${year - 1}-${year}`
                : `Summer Term ${year}`);

    const formattedDate = rawDate
        ? dateObj.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
        : 'N/A';

    return { month, year, semester, rawDate, formattedDate };
};

const ManageStudents = () => {
    const confirm = useConfirm();
    const [students, setStudents] = useState<Student[]>([]);
    const [coordinatorScope, setCoordinatorScope] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState<string>('All');
    const [filterBatch, setFilterBatch] = useState<string>('All');
    const [filterMonth, setFilterMonth] = useState<string>('All');
    const [filterYear, setFilterYear] = useState<string>('All');
    const [archiveView, setArchiveView] = useState<'active' | 'archived'>('active');
    const [selectedStudents, setSelectedStudents] = useState<number[]>([]);
    const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);
    
    // View Detail Modal State
    const [viewingStudent, setViewingStudent] = useState<Student | null>(null);

    // Edit Modal State
    const [editingStudent, setEditingStudent] = useState<Student | null>(null);

    // Certificate, Grade Sheet, Clearance Pack, CSV Import & Supervisor Link Modal States
    const [isCertModalOpen, setIsCertModalOpen] = useState(false);
    const [selectedStudentForCert, setSelectedStudentForCert] = useState<Student | null>(null);
    const [isGradeSheetOpen, setIsGradeSheetOpen] = useState(false);
    const [selectedStudentForGrade, setSelectedStudentForGrade] = useState<Student | null>(null);
    const [clearanceStudentId, setClearanceStudentId] = useState<number | null>(null);
    const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
    const [magicLinkStudent, setMagicLinkStudent] = useState<Student | null>(null);

    // Create Intern Account Modal & Toast
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [creatingStudent, setCreatingStudent] = useState(false);
    const [newStudentForm, setNewStudentForm] = useState({
        full_name: '',
        email: '',
        password: '',
        student_id: '',
        school_name: '',
        course: 'BS Information Technology',
        year_level: '4th Year',
        it_position: 'Software Engineer / Developer',
        ojt_hours_required: 600,
    });
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    const fetchStudents = useCallback(async () => {
        setLoading(true);
        try {
            const response = await api.get('/admin/students');
            if (response.data?.success) {
                setStudents(response.data.data || []);
                setCoordinatorScope(response.data.coordinator_scope || null);
            }
        } catch (error) {
            console.error("Error fetching students:", error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStudent) return;
        try {
            const response = await api.put(`/admin/students/${editingStudent.id}`, editingStudent);

            if (response.data?.success) {
                setStudents(prev => prev.map(s => s.id === editingStudent.id ? editingStudent : s));
                setEditingStudent(null);
                showToast("Student record updated successfully!");
            }
        } catch (error) { 
            console.error("Update Student Error:", error); 
            showToast("Failed to update student record.", "error");
        }
    };

    const handleCreateStudent = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreatingStudent(true);
        try {
            const response = await api.post('/admin/students', newStudentForm);
            if (response.data?.success) {
                setIsAddModalOpen(false);
                setNewStudentForm({
                    full_name: '',
                    email: '',
                    password: '',
                    student_id: '',
                    school_name: '',
                    course: 'BS Information Technology',
                    year_level: '4th Year',
                    it_position: 'Software Engineer / Developer',
                    ojt_hours_required: 600,
                });
                showToast('New OJT intern account created successfully!');
                fetchStudents();
            } else {
                showToast(response.data?.message || 'Could not create intern account.', 'error');
            }
        } catch (error: any) {
            showToast(error?.response?.data?.message || 'Failed to create intern account.', 'error');
        } finally {
            setCreatingStudent(false);
        }
    };

    const handleCopyRegistrationLink = () => {
        const regUrl = `${window.location.origin}/register`;
        navigator.clipboard.writeText(regUrl).then(() => {
            showToast('Registration link copied to clipboard!');
        }).catch(() => {
            showToast(`Registration link: ${regUrl}`);
        });
    };

    const handleBulkStatusUpdate = async (active: boolean) => {
        if (selectedStudents.length === 0) return;
        const targets = students.filter(s => selectedStudents.includes(s.id));
        try {
            await Promise.all(
                targets.map(s => api.put(`/admin/students/${s.id}`, { ...s, is_active: active }))
            );
            setStudents(prev => prev.map(s => selectedStudents.includes(s.id) ? { ...s, is_active: active } : s));
            setSelectedStudents([]);
            showToast(`${active ? 'Enabled' : 'Disabled'} ${targets.length} intern account(s).`);
        } catch {
            showToast('Failed to update selected intern accounts.', 'error');
        }
    };

    const handleExportSelectedCSV = () => {
        const chosen = filteredStudents.filter(s => selectedStudents.includes(s.id));
        if (!chosen.length) return;
        const exportData = chosen.map((s, idx) => {
            const meta = resolveStudentScheduleMeta(s);
            return {
                '#': idx + 1,
                ID: s.id,
                Name: s.full_name,
                'Student ID': s.id_number || s.student_id,
                Email: s.email,
                School: s.school_name || 'N/A',
                Course: s.course || 'N/A',
                Position: s.it_position || 'N/A',
                Supervisor: s.supervisor_name || 'N/A',
                Month: meta.month,
                Year: meta.year,
                Semester: meta.semester,
                Date: meta.formattedDate,
                'Rendered Hours': Number(s.rendered_hours || 0).toFixed(2),
                'Required Hours': s.ojt_hours_required || 600,
                'Total Absences': s.total_absences ?? 0,
                'This Month Absences': s.this_month_absences ?? 0,
                Status: s.is_active ? 'Active' : 'Inactive'
            };
        });
        exportToCSV(`student_roster_selected_${new Date().toISOString().split('T')[0]}`, exportData);
        showToast(`Exported ${chosen.length} intern record(s) to CSV.`);
    };

    const handleDelete = async (id: number) => {
        const ok = await confirm({
            title: 'Delete Intern Account?',
            message: 'Permanently delete this intern account and remove access to MentorLog? This cannot be undone.',
            confirmLabel: 'Delete Account',
        });
        if (!ok) return;
        try {
            const response = await api.delete(`/admin/students/${id}`);
            if (response.data?.success) setStudents(prev => prev.filter(s => s.id !== id));
        } catch (error) { console.error(error); }
    };

    const toggleStatus = (id: number) => {
        setStudents(prev => prev.map(s => 
            s.id === id ? { ...s, is_active: !s.is_active } : s
        ));
    };

    const handleArchiveToggle = async (target: { studentIds?: number[]; batch?: string }, archived: boolean) => {
        const label = target.batch ? `entire batch "${target.batch}"` : `${target.studentIds?.length || 1} intern(s)`;
        const ok = await confirm({
            title: archived ? 'Archive Cohort / Interns?' : 'Restore Archived Interns?',
            message: archived
                ? `Archive ${label}? Archived interns are hidden from active Roll-Call boards while keeping their DTR, journals, and clearance records safely stored.`
                : `Restore ${label} back into active OJT cohorts?`,
            confirmLabel: archived ? 'Archive' : 'Restore',
        });
        if (!ok) return;
        try {
            const res = await api.post('/admin/students/archive', { ...target, archived });
            showToast(res.data?.message || (archived ? 'Archived successfully.' : 'Restored successfully.'));
            setSelectedStudents([]);
            fetchStudents();
        } catch (error: any) {
            showToast(error?.response?.data?.message || 'Failed to update archive state.', 'error');
        }
    };

    const availableBatches = Array.from(
        new Set(students.map((s) => resolveStudentScheduleMeta(s).semester))
    ).sort();

    const availableYears = Array.from(
        new Set(students.map((s) => String(resolveStudentScheduleMeta(s).year)))
    ).sort((a, b) => b.localeCompare(a));

    const availableMonths = MONTH_NAMES.filter((m) =>
        students.some((s) => resolveStudentScheduleMeta(s).month === m)
    );

    const filteredStudents = students.filter(s => {
        const isArchivedRow = Boolean(s.is_archived);
        const matchesArchive = archiveView === 'archived' ? isArchivedRow : !isArchivedRow;
        const meta = resolveStudentScheduleMeta(s);
        const matchesBatch = filterBatch === 'All' || meta.semester === filterBatch;
        const matchesMonth = filterMonth === 'All' || meta.month === filterMonth;
        const matchesYear = filterYear === 'All' || String(meta.year) === filterYear;

        const matchesSearch = s.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
            (s.email && s.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (s.phone && s.phone.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (s.student_id && s.student_id.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (s.id_number && s.id_number.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (s.school_name && s.school_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (s.it_position && s.it_position.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (s.supervisor_name && s.supervisor_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
            meta.semester.toLowerCase().includes(searchTerm.toLowerCase()) ||
            meta.month.toLowerCase().includes(searchTerm.toLowerCase()) ||
            String(meta.year).includes(searchTerm.trim());
        
        const matchesStatus = filterStatus === 'All' || 
            (filterStatus === 'Active' && s.is_active) || 
            (filterStatus === 'Disabled' && !s.is_active);

        return matchesArchive && matchesBatch && matchesMonth && matchesYear && matchesSearch && matchesStatus;
    });

    const tableCtrl = useTableControls<Student>(filteredStudents, {
        initialPageSize: 10,
        initialSortKey: 'enrollment_date',
        initialSortDir: 'desc',
        getSortValue: (s, key) => {
            const meta = resolveStudentScheduleMeta(s);
            if (key === 'full_name') return s.full_name;
            if (key === 'school_name') return s.school_name || '';
            if (key === 'semester') return `${meta.year}-${meta.month}-${meta.semester}`;
            if (key === 'enrollment_date') return meta.rawDate || '';
            if (key === 'rendered_hours') return Number(s.rendered_hours) || 0;
            if (key === 'ojt_hours_required') return Number(s.ojt_hours_required) || 0;
            if (key === 'is_active') return s.is_active ? 1 : 0;
            return '';
        },
    });

    const toggleSelectAll = () => {
        if (selectedStudents.length === filteredStudents.length) {
            setSelectedStudents([]);
        } else {
            setSelectedStudents(filteredStudents.map(s => s.id));
        }
    };

    const toggleSelectStudent = (id: number) => {
        if (selectedStudents.includes(id)) {
            setSelectedStudents(prev => prev.filter(item => item !== id));
        } else {
            setSelectedStudents(prev => [...prev, id]);
        }
    };

    const activeCount = students.filter(s => s.is_active).length;
    const disabledCount = students.filter(s => !s.is_active).length;
    const totalHoursRequired = students.reduce((acc, curr) => acc + (curr.ojt_hours_required || 0), 0);
    const totalCount = students.length;
    const avgRequiredHours = totalCount > 0 ? Math.round(totalHoursRequired / totalCount) : 0;

    // Bar Graph: Interns grouped by Course / Program
    const courseCountsMap: Record<string, number> = {};
    students.forEach(s => {
        const key = (s.course || 'Unspecified').trim();
        const shortKey = key.length > 18 ? key.slice(0, 18) + '...' : key;
        courseCountsMap[shortKey] = (courseCountsMap[shortKey] || 0) + 1;
    });
    const courseBarData = Object.entries(courseCountsMap)
        .map(([course, count]) => ({ course, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

    const statusDonutData = [
        { name: 'Active', value: activeCount, color: '#2563EB' },
        { name: 'Disabled', value: disabledCount, color: '#F59E0B' },
    ];

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12">
            
            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <User className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                OJT Intern Directory
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Live Roster
                            </span>
                            {coordinatorScope && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-[10px] font-extrabold uppercase tracking-wider">
                                    <Building2 className="w-3 h-3" />
                                    Dept Scope: {coordinatorScope}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Manage enrolled OJT students, inspect full profile verification details, and edit records
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => {
                            if (!filteredStudents.length) return;
                            const exportData = filteredStudents.map((s, idx) => {
                                const meta = resolveStudentScheduleMeta(s);
                                return {
                                    '#': idx + 1,
                                    ID: s.id,
                                    Name: s.full_name,
                                    'Student ID': s.id_number || s.student_id,
                                    Email: s.email,
                                    Course: s.course || 'N/A',
                                    Position: s.it_position || 'N/A',
                                    Supervisor: s.supervisor_name || 'N/A',
                                    Month: meta.month,
                                    Year: meta.year,
                                    Semester: meta.semester,
                                    Date: meta.formattedDate,
                                    'Rendered Hours': Number(s.rendered_hours || 0).toFixed(2),
                                    'Required Hours': s.ojt_hours_required || 600,
                                    'Total Absences': s.total_absences ?? 0,
                                    'This Month Absences': s.this_month_absences ?? 0,
                                    Status: s.is_active ? 'Active' : 'Inactive'
                                };
                            });
                            exportToCSV('student_roster', exportData);
                        }} 
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-full shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                        title="Export Directory to CSV"
                    >
                        <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Export CSV</span>
                    </button>

                    <button 
                        onClick={() => setIsBulkImportOpen(true)}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-full shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                        title="Bulk Import Intern Roster from CSV"
                    >
                        <Upload className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Import CSV</span>
                    </button>

                    <button 
                        onClick={handleCopyRegistrationLink}
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-full shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                        title="Copy Intern Self-Registration Link"
                    >
                        <Link2 className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Copy Invite Link</span>
                    </button>

                    <button 
                        onClick={() => setIsAddModalOpen(true)} 
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add Student</span>
                    </button>
                </div>
            </div>

            {/* Cohort / Batch Filter & Archiving Bar */}
            <div className="bg-white border border-slate-200/85 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-xl bg-slate-100 p-1">
                        <button
                            type="button"
                            onClick={() => setArchiveView('active')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                archiveView === 'active' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Active Cohorts ({students.filter(s => !s.is_archived).length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setArchiveView('archived')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                archiveView === 'archived' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Archived ({students.filter(s => Boolean(s.is_archived)).length})
                        </button>
                    </div>

                    <select
                        value={filterBatch}
                        onChange={(e) => setFilterBatch(e.target.value)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:border-[#0F766E] outline-none"
                    >
                        <option value="All">All Semesters / Batches</option>
                        {availableBatches.map((b) => (
                            <option key={b} value={b}>{b}</option>
                        ))}
                    </select>

                    <select
                        value={filterMonth}
                        onChange={(e) => setFilterMonth(e.target.value)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:border-[#0F766E] outline-none"
                    >
                        <option value="All">All Months</option>
                        {availableMonths.map((m) => (
                            <option key={m} value={m}>{m}</option>
                        ))}
                    </select>

                    <select
                        value={filterYear}
                        onChange={(e) => setFilterYear(e.target.value)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:border-[#0F766E] outline-none"
                    >
                        <option value="All">All Years</option>
                        {availableYears.map((y) => (
                            <option key={y} value={y}>{y}</option>
                        ))}
                    </select>

                    {(filterBatch !== 'All' || filterMonth !== 'All' || filterYear !== 'All') && (
                        <button
                            type="button"
                            onClick={() => {
                                setFilterBatch('All');
                                setFilterMonth('All');
                                setFilterYear('All');
                            }}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-[#0F766E] bg-teal-50 hover:bg-teal-100 border border-teal-200 cursor-pointer"
                        >
                            Reset Term Filters
                        </button>
                    )}
                </div>

                {filterBatch !== 'All' && (
                    <button
                        type="button"
                        onClick={() => handleArchiveToggle({ batch: filterBatch }, archiveView === 'active')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold cursor-pointer"
                    >
                        <Archive className="w-3.5 h-3.5" />
                        {archiveView === 'active' ? `Archive "${filterBatch}"` : `Restore "${filterBatch}"`}
                    </button>
                )}
            </div>

            {/* 4 DORA-Style KPI Cards */}
            <div className="ml-stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                    title="Total Interns"
                    value={totalCount}
                    trendText={`${Object.keys(courseCountsMap).length} programs`}
                    trendSubtext="enrolled in portal"
                    trendTone="blue"
                    active={filterStatus === 'All'}
                    onClick={() => setFilterStatus('All')}
                />
                <KpiCard
                    title="Active Interns"
                    value={activeCount}
                    trendText={totalCount > 0 ? `${Math.round((activeCount / totalCount) * 100)}%` : '0%'}
                    trendSubtext="currently active"
                    trendTone="positive"
                    active={filterStatus === 'Active'}
                    onClick={() => setFilterStatus(filterStatus === 'Active' ? 'All' : 'Active')}
                />
                <KpiCard
                    title="Disabled Accounts"
                    value={disabledCount}
                    trendText={disabledCount > 0 ? 'Inactive' : 'All clear'}
                    trendSubtext="account status"
                    trendTone={disabledCount > 0 ? 'warning' : 'positive'}
                    active={filterStatus === 'Disabled'}
                    onClick={() => setFilterStatus(filterStatus === 'Disabled' ? 'All' : 'Disabled')}
                />
                <KpiCard
                    title="Target OJT Hours"
                    value={totalHoursRequired.toLocaleString()}
                    unit="hrs"
                    trendText={`Avg ${avgRequiredHours} hrs`}
                    trendSubtext="per intern"
                    trendTone="blue"
                    onClick={() => setFilterStatus('All')}
                />
            </div>

            {/* Analytics Row: Interns by Course Bar Graph + Status Donut Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <ModernBarChartCard
                    className="lg:col-span-8"
                    title="Interns by Academic Program"
                    subtitle="Enrolled student distribution across courses"
                    data={courseBarData}
                    xKey="course"
                    series={[{ dataKey: 'count', name: 'Interns', color: '#2563EB' }]}
                    barColors={['#2563EB', '#38BDF8', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899']}
                    height={220}
                    emptyText="No course distribution data available."
                />
                <DonutBreakdownCard
                    className="lg:col-span-4"
                    title="Account Status"
                    subtitle="Active vs. disabled intern accounts"
                    data={statusDonutData}
                    centerLabel={totalCount}
                    centerCaption="Interns"
                    height={180}
                />
            </div>

            {/* Executive Directory Table */}
            <div className="exec-table-card ml-page-enter">
                <BulkActionBar
                    selectedCount={selectedStudents.length}
                    itemLabel="intern(s)"
                    onClear={() => setSelectedStudents([])}
                    actions={[
                        { label: 'Enable Selected', onClick: () => handleBulkStatusUpdate(true), tone: 'teal' },
                        { label: 'Disable Selected', onClick: () => handleBulkStatusUpdate(false), tone: 'danger' },
                        { label: 'Export Selected CSV', onClick: handleExportSelectedCSV, tone: 'neutral' },
                    ]}
                />
                {loading ? (
                    <TableSkeleton rows={6} cols={9} />
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                    { key: 'All', label: 'All Interns', count: totalCount },
                                    { key: 'Active', label: 'Active', count: activeCount },
                                    { key: 'Disabled', label: 'Disabled', count: disabledCount },
                                ].map((tab) => {
                                    const activeTab = filterStatus === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setFilterStatus(tab.key)}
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
                        searchValue={searchTerm}
                        onSearchChange={setSearchTerm}
                        searchPlaceholder="Search student, school, ID..."
                    >
                        {filteredStudents.length === 0 ? (
                            <EmptyState
                                title="No student records found"
                                description="No interns match your search or filter criteria. Try clearing filters or enroll a new intern."
                            />
                        ) : (
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th className="w-10 text-center">
                                        <input 
                                            type="checkbox"
                                            checked={selectedStudents.length === filteredStudents.length && filteredStudents.length > 0}
                                            onChange={toggleSelectAll}
                                            className="rounded border-teal-400/50 accent-teal-400 cursor-pointer"
                                        />
                                    </th>
                                    <th className="w-12 text-center">#</th>
                                    <th onClick={() => tableCtrl.toggleSort('full_name')} className="cursor-pointer select-none hover:text-teal-200">
                                        Student Info &amp; Photo <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('full_name')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('school_name')} className="cursor-pointer select-none hover:text-teal-200">
                                        School, Course &amp; ID <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('school_name')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('semester')} className="cursor-pointer select-none hover:text-teal-200">
                                        Month / Year &amp; Semester <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('semester')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('enrollment_date')} className="cursor-pointer select-none hover:text-teal-200">
                                        Date <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('enrollment_date')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('rendered_hours')} className="cursor-pointer select-none hover:text-teal-200">
                                        Hours &amp; Absences <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('rendered_hours')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('is_active')} className="cursor-pointer select-none hover:text-teal-200">
                                        Status <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('is_active')}</span>
                                    </th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {tableCtrl.paginatedItems.map((student, idx) => {
                                    const rowNumber = tableCtrl.startIndex + idx + 1;
                                    const meta = resolveStudentScheduleMeta(student);
                                    const avatarStyle = getAvatarStyle(student.id);
                                    const initials = getInitials(student.full_name);
                                    const isChecked = selectedStudents.includes(student.id);
                                    const picUrl = student.profile_pic ? getFullPicUrl(student.profile_pic) : null;
                                    const isHistoryOpen = expandedHistoryId === student.id;
                                    const renderedHrs = Number(student.rendered_hours || 0);
                                    const requiredHrs = Number(student.ojt_hours_required || 600);
                                    const hrsPct = Math.min(100, Math.round((renderedHrs / Math.max(1, requiredHrs)) * 100));
                                    const totalAbs = student.total_absences ?? 0;
                                    const monthAbs = student.this_month_absences ?? 0;

                                    return (
                                        <Fragment key={student.id}>
                                        <tr className={`transition-colors ${isChecked ? 'bg-teal-50/50' : ''}`}>
                                            <td className="py-3.5 px-4 text-center">
                                                <input 
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelectStudent(student.id)}
                                                    className="rounded border-slate-300 accent-teal-700 cursor-pointer"
                                                />
                                            </td>

                                            {/* Sequential Row Number (#1, #2, #3...) */}
                                            <td className="py-3.5 px-2 text-center">
                                                <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded-lg bg-slate-100 border border-slate-200/80 text-[11px] font-extrabold text-slate-700 tabular-nums">
                                                    {rowNumber}
                                                </span>
                                            </td>
                                            
                                            {/* Contact Column with Photo or Avatar */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3">
                                                    {picUrl ? (
                                                        <img 
                                                            src={picUrl} 
                                                            alt={student.full_name} 
                                                            className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0 shadow-xs" 
                                                        />
                                                    ) : (
                                                        <div className={`w-10 h-10 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${avatarStyle}`}>
                                                            {initials}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <div className="flex items-center gap-1.5">
                                                            {student.member_title && (
                                                                <span className="text-[10px] font-bold text-slate-400 uppercase">{student.member_title}</span>
                                                            )}
                                                            <p className="font-bold text-slate-900 leading-tight">{student.full_name}</p>
                                                        </div>
                                                        <p className="text-[11px] text-slate-500 font-mono">{student.email}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* School, Course, Track & Student ID */}
                                            <td className="py-3.5 px-4">
                                                <p className="font-bold text-slate-800 leading-tight">{student.school_name || 'School Unspecified'}</p>
                                                <p className="text-[11px] text-slate-500">{student.course || 'IT Track'} — {student.year_level || 'N/A'}</p>
                                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold">
                                                        ID: {student.id_number || student.student_id || 'NOT_SET'}
                                                    </span>
                                                    {student.it_position && (
                                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-semibold">
                                                            <Briefcase className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                                                            <span className="truncate max-w-[130px]">{student.it_position}</span>
                                                        </span>
                                                    )}
                                                </div>
                                                {student.supervisor_name && (
                                                    <p className="text-[10px] text-indigo-700 font-medium flex items-center gap-1 truncate mt-0.5">
                                                        <Building2 className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
                                                        <span>Sup: {student.supervisor_name}</span>
                                                    </p>
                                                )}
                                            </td>

                                            {/* Month, Year & Semester */}
                                            <td className="py-3.5 px-4">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200/80 text-sky-800 text-[10.5px] font-bold">
                                                            {meta.month}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200/80 text-indigo-800 text-[10.5px] font-bold tabular-nums">
                                                            {meta.year}
                                                        </span>
                                                    </div>
                                                    <span className="inline-block text-[10.5px] font-semibold text-[#0F766E] bg-teal-50 border border-teal-200/70 px-2 py-0.5 rounded-md">
                                                        {meta.semester}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Date (Account Created + Last Shift Logged) */}
                                            <td className="py-3.5 px-4">
                                                <p className="font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                    {meta.formattedDate}
                                                </p>
                                                <p className="text-[10.5px] text-slate-500 mt-0.5 whitespace-nowrap">
                                                    {student.last_log_date
                                                        ? `Last shift: ${new Date(`${student.last_log_date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}`
                                                        : 'No shift logged yet'}
                                                </p>
                                            </td>

                                            {/* Hours (Rendered / Required) & Absences */}
                                            <td className="py-3.5 px-4 min-w-[145px]">
                                                <div className="space-y-1">
                                                    <div className="flex items-baseline justify-between gap-1.5 font-mono">
                                                        <span className="font-extrabold text-[#0F766E] tabular-nums">
                                                            {renderedHrs.toFixed(1)}
                                                        </span>
                                                        <span className="text-[10px] text-slate-500 tabular-nums">
                                                            / {requiredHrs} hrs ({hrsPct}%)
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full bg-[#0F766E] rounded-full transition-all"
                                                            style={{ width: `${hrsPct}%` }}
                                                        />
                                                    </div>
                                                    <p className="text-[10.5px] font-semibold text-slate-600 tabular-nums">
                                                        Absent:{' '}
                                                        <span className={totalAbs > 0 ? 'text-rose-600 font-bold' : 'text-emerald-700 font-bold'}>
                                                            {totalAbs} total
                                                        </span>
                                                        <span className="text-slate-400"> • </span>
                                                        <span>{monthAbs} this mo</span>
                                                    </p>
                                                </div>
                                            </td>

                                            {/* Status */}
                                            <td className="py-3.5 px-4">
                                                <button onClick={() => toggleStatus(student.id)} className="cursor-pointer">
                                                    {student.is_active ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full">
                                                            <CheckCircle2 className="w-3 h-3" /> Active
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-full">
                                                            <XCircle className="w-3 h-3" /> Disabled
                                                        </span>
                                                    )}
                                                </button>
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3.5 px-4 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <HistoryToggleButton
                                                        isOpen={isHistoryOpen}
                                                        onClick={() =>
                                                            setExpandedHistoryId(isHistoryOpen ? null : student.id)
                                                        }
                                                    />
                                                    {/* 1-CLICK OJT CLEARANCE PACK BUTTON */}
                                                    <button 
                                                        onClick={() => setClearanceStudentId(student.id)}
                                                        className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition-all cursor-pointer"
                                                        title="Export Complete OJT Clearance Pack"
                                                    >
                                                        <FolderCheck className="w-4 h-4" />
                                                    </button>

                                                    {/* SUPERVISOR MAGIC-LINK SIGN-OFF BUTTON */}
                                                    <button 
                                                        onClick={() => setMagicLinkStudent(student)}
                                                        className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-all cursor-pointer"
                                                        title="Send Supervisor Magic Sign-Off Link"
                                                    >
                                                        <Send className="w-4 h-4" />
                                                    </button>

                                                    {/* GRADE SHEET BUTTON */}
                                                    <button 
                                                        onClick={() => {
                                                            setSelectedStudentForGrade(student);
                                                            setIsGradeSheetOpen(true);
                                                        }}
                                                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all cursor-pointer"
                                                        title="Generate OJT Final Grade Sheet"
                                                    >
                                                        <FileSpreadsheet className="w-4 h-4" />
                                                    </button>

                                                    {/* CERTIFICATE BUTTON */}
                                                    <button 
                                                        onClick={() => {
                                                            setSelectedStudentForCert(student);
                                                            setIsCertModalOpen(true);
                                                        }}
                                                        className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all cursor-pointer"
                                                        title="Issue Official Certificate of Completion"
                                                    >
                                                        <Award className="w-4 h-4" />
                                                    </button>

                                                    {/* VIEW DETAIL EYE BUTTON */}
                                                    <button 
                                                        onClick={() => setViewingStudent(student)}
                                                        className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all cursor-pointer"
                                                        title="View Complete Verification Details"
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </button>

                                                    <button 
                                                        onClick={() => setEditingStudent(student)}
                                                        className="p-1.5 text-slate-400 hover:text-[#0F766E] hover:bg-blue-50 rounded-lg transition-all cursor-pointer"
                                                        title="Edit Student Record"
                                                    >
                                                        <Edit2 className="w-4 h-4" />
                                                    </button>

                                                    <button 
                                                        onClick={() => handleDelete(student.id)}
                                                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all cursor-pointer"
                                                        title="Delete Student Account"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        {isHistoryOpen && (
                                            <StudentHistoryExpandableRow
                                                colSpan={9}
                                                userId={student.id}
                                                studentName={student.full_name}
                                                studentRef={student.id_number || student.student_id || student.email}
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
                    itemLabel="students"
                    onPageChange={tableCtrl.setPage}
                    onPageSizeChange={tableCtrl.setPageSize}
                />
            </div>

            {/* Toast Notification */}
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

            {/* Create OJT Intern Account Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
                    <div className="bg-white border border-slate-200 w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
                                    <UserPlus className="w-4.5 h-4.5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Create OJT Intern Account</h3>
                                    <p className="text-xs text-slate-500">Enroll a new student directly into MentorLog</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateStudent} className="space-y-3.5 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                                    <input
                                        type="text"
                                        required
                                        value={newStudentForm.full_name}
                                        onChange={(e) => setNewStudentForm({ ...newStudentForm, full_name: e.target.value })}
                                        placeholder="Juan Dela Cruz"
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Student ID Number</label>
                                    <input
                                        type="text"
                                        value={newStudentForm.student_id}
                                        onChange={(e) => setNewStudentForm({ ...newStudentForm, student_id: e.target.value })}
                                        placeholder="2026-00142"
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                                    <input
                                        type="email"
                                        required
                                        value={newStudentForm.email}
                                        onChange={(e) => setNewStudentForm({ ...newStudentForm, email: e.target.value })}
                                        placeholder="intern@school.edu.ph"
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Temporary Password *</label>
                                    <input
                                        type="password"
                                        required
                                        minLength={6}
                                        value={newStudentForm.password}
                                        onChange={(e) => setNewStudentForm({ ...newStudentForm, password: e.target.value })}
                                        placeholder="Min. 6 characters"
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">School / University</label>
                                    <input
                                        type="text"
                                        value={newStudentForm.school_name}
                                        onChange={(e) => setNewStudentForm({ ...newStudentForm, school_name: e.target.value })}
                                        placeholder="University Name"
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Course / Program</label>
                                    <input
                                        type="text"
                                        value={newStudentForm.course}
                                        onChange={(e) => setNewStudentForm({ ...newStudentForm, course: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="sm:col-span-2">
                                    <label className="block font-semibold text-slate-700 mb-1">IT Track / Role</label>
                                    <select
                                        value={newStudentForm.it_position}
                                        onChange={(e) => setNewStudentForm({ ...newStudentForm, it_position: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] outline-none focus:border-[#0F766E]"
                                    >
                                        {IT_POSITIONS.map((pos) => (
                                            <option key={pos} value={pos}>{pos}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Required Hours</label>
                                    <input
                                        type="number"
                                        min={100}
                                        max={2000}
                                        value={newStudentForm.ojt_hours_required}
                                        onChange={(e) => setNewStudentForm({ ...newStudentForm, ojt_hours_required: Number(e.target.value) })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-[#F6F8FB] outline-none focus:border-[#0F766E]"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={creatingStudent}
                                    className="px-5 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#134E4A] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                                >
                                    {creatingStudent ? 'Creating...' : 'Create Intern Account'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* --- 1. VIEW DETAILED STUDENT VERIFICATION MODAL --- */}
            {viewingStudent && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white border border-slate-200 w-full max-w-3xl rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
                        
                        {/* Header */}
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">Student Profile & Verification Card</h3>
                                <p className="text-xs text-slate-500">Complete registered info, personal identification, and academic track</p>
                            </div>
                            <button onClick={() => setViewingStudent(null)} className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 transition-all cursor-pointer">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Top Hero Banner */}
                        <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-2xl flex flex-col sm:flex-row items-center gap-5">
                            {viewingStudent.profile_pic ? (
                                <img 
                                    src={getFullPicUrl(viewingStudent.profile_pic)} 
                                    alt={viewingStudent.full_name} 
                                    className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-sm shrink-0" 
                                />
                            ) : (
                                <div className={`w-20 h-20 rounded-full border-4 border-white font-extrabold text-xl flex items-center justify-center shrink-0 shadow-sm ${getAvatarStyle(viewingStudent.id)}`}>
                                    {getInitials(viewingStudent.full_name)}
                                </div>
                            )}

                            <div className="space-y-1.5 text-center sm:text-left flex-1">
                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                    {viewingStudent.member_title && (
                                        <span className="text-xs font-bold text-slate-400 uppercase">{viewingStudent.member_title}</span>
                                    )}
                                    <h4 className="text-xl font-black text-slate-900">{viewingStudent.full_name}</h4>
                                    {viewingStudent.is_active ? (
                                        <span className="px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full flex items-center gap-1">
                                            <ShieldCheck className="w-3 h-3" /> Active Intern
                                        </span>
                                    ) : (
                                        <span className="px-2.5 py-0.5 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-full flex items-center gap-1">
                                            <XCircle className="w-3 h-3" /> Account Disabled
                                        </span>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
                                    {viewingStudent.it_position && (
                                        <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg font-semibold flex items-center gap-1">
                                            <Briefcase className="w-3.5 h-3.5 text-amber-600" />
                                            {viewingStudent.it_position}
                                        </span>
                                    )}
                                    {viewingStudent.school_name && (
                                        <span className="px-3 py-1 bg-purple-50 text-purple-800 border border-purple-200 rounded-lg font-semibold flex items-center gap-1">
                                            <School className="w-3.5 h-3.5 text-purple-600" />
                                            {viewingStudent.school_name}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Detailed Grid Info Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            
                            {/* Personal Identification Card */}
                            <div className="p-4 bg-slate-50/60 border border-slate-200/80 rounded-2xl space-y-3">
                                <h5 className="font-bold text-emerald-700 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                    <User className="w-3.5 h-3.5" /> Personal Identification
                                </h5>

                                <div className="grid grid-cols-2 gap-2.5">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">I.D / Student Number</p>
                                        <p className="font-semibold font-mono text-slate-900">{viewingStudent.id_number || viewingStudent.student_id || 'Not Set'}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Member Title</p>
                                        <p className="font-semibold text-slate-900">{viewingStudent.member_title || 'Mr.'}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">First Name</p>
                                        <p className="font-semibold text-slate-900">{viewingStudent.first_name || viewingStudent.full_name.split(' ')[0]}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Middle Name</p>
                                        <p className="font-semibold text-slate-900">{viewingStudent.middle_name || 'N/A'}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Last Name</p>
                                        <p className="font-semibold text-slate-900">{viewingStudent.last_name || viewingStudent.full_name.split(' ').slice(1).join(' ') || 'N/A'}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Date of Birth</p>
                                        <p className="font-semibold text-slate-900">{viewingStudent.date_of_birth || 'Not Provided'}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Age</p>
                                        <p className="font-extrabold text-emerald-600">{viewingStudent.age || 'N/A'}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Sex / Gender</p>
                                        <p className="font-semibold text-slate-900">{viewingStudent.gender || 'Male'}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Civil Status</p>
                                        <p className="font-semibold text-slate-900">{viewingStudent.civil_status || 'Single'}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Contact & Location Card */}
                            <div className="p-4 bg-slate-50/60 border border-slate-200/80 rounded-2xl space-y-3">
                                <h5 className="font-bold text-blue-700 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                    <Mail className="w-3.5 h-3.5" /> Contact & Address Info
                                </h5>

                                <div className="space-y-2.5">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Email Address</p>
                                        <p className="font-bold font-mono text-slate-900">{viewingStudent.email}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Phone Number</p>
                                        <p className="font-bold font-mono text-slate-900">{viewingStudent.phone || 'Not Provided'}</p>
                                    </div>

                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Residential Address</p>
                                        <p className="font-semibold text-slate-800">{viewingStudent.address || 'Not Provided'}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Academic Track Card */}
                            <div className="p-4 bg-slate-50/60 border border-slate-200/80 rounded-2xl space-y-3">
                                <h5 className="font-bold text-purple-700 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                    <School className="w-3.5 h-3.5" /> Academic Track & School
                                </h5>

                                <div className="space-y-2.5">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Name of School / University</p>
                                        <p className="font-extrabold text-slate-900 text-sm">{viewingStudent.school_name || 'Not Provided'}</p>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Course / Program</p>
                                            <p className="font-semibold text-slate-900">{viewingStudent.course || 'BS Information Technology'}</p>
                                        </div>

                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Year Level</p>
                                            <p className="font-semibold text-slate-900">{viewingStudent.year_level || '4th Year'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* IT Track & OJT Hours Card */}
                            <div className="p-4 bg-slate-50/60 border border-slate-200/80 rounded-2xl space-y-3">
                                <h5 className="font-bold text-amber-700 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                    <Briefcase className="w-3.5 h-3.5" /> IT Track & OJT Metrics
                                </h5>

                                <div className="space-y-2.5">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">IT Position Specialization</p>
                                        <p className="font-extrabold text-slate-900 text-sm">{viewingStudent.it_position || 'Software Engineer / Developer'}</p>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Required Hours</p>
                                            <p className="text-lg font-extrabold text-slate-900 font-mono">{viewingStudent.ojt_hours_required || 600} hrs</p>
                                        </div>

                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Registration Date</p>
                                            <p className="font-semibold text-slate-800">{viewingStudent.created_at ? new Date(viewingStudent.created_at).toLocaleDateString() : 'N/A'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Company Training Supervisor Directory */}
                            <div className="p-4 bg-slate-50/60 border border-slate-200/80 rounded-2xl space-y-3">
                                <h5 className="font-bold text-indigo-700 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                    <Building2 className="w-3.5 h-3.5" /> Company Training Supervisor
                                </h5>

                                <div className="space-y-2">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Supervisor Name & Designation</p>
                                        <p className="font-extrabold text-slate-900">
                                            {viewingStudent.supervisor_name || 'Not Designated'}
                                            {viewingStudent.supervisor_designation ? ` (${viewingStudent.supervisor_designation})` : ''}
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Email</p>
                                            <p className="font-semibold text-slate-800 truncate">{viewingStudent.supervisor_email || 'Not Provided'}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Phone</p>
                                            <p className="font-semibold text-slate-800 font-mono">{viewingStudent.supervisor_phone || 'Not Provided'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Emergency Contact Person */}
                            <div className="p-4 bg-slate-50/60 border border-slate-200/80 rounded-2xl space-y-3">
                                <h5 className="font-bold text-rose-700 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                    <AlertCircle className="w-3.5 h-3.5" /> Emergency Contact
                                </h5>

                                <div className="space-y-2">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Contact Name & Relationship</p>
                                        <p className="font-extrabold text-slate-900">
                                            {viewingStudent.emergency_contact_name || 'Not Designated'}
                                            {viewingStudent.emergency_contact_relationship ? ` (${viewingStudent.emergency_contact_relationship})` : ''}
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Emergency Phone</p>
                                            <p className="font-semibold text-slate-800 font-mono">{viewingStudent.emergency_contact_phone || 'Not Provided'}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">Address</p>
                                            <p className="font-semibold text-slate-800 truncate">{viewingStudent.emergency_contact_address || 'Not Provided'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                        </div>

                        {/* Modal Action Buttons */}
                        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                            <button 
                                onClick={() => setViewingStudent(null)} 
                                className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200 transition-all cursor-pointer"
                            >
                                Close Detail View
                            </button>

                            <button 
                                onClick={() => {
                                    setEditingStudent(viewingStudent);
                                    setViewingStudent(null);
                                }} 
                                className="px-5 py-2.5 rounded-xl bg-[#0F766E] text-white font-bold text-xs hover:bg-[#134E4A] transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                            >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>Edit This Record</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* --- 2. EDIT STUDENT RECORD MODAL --- */}
            {editingStudent && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white border border-slate-200 w-full max-w-2xl rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">Update Student Record</h3>
                                <p className="text-xs text-slate-500">Edit complete intern verification details, supervisor, and emergency contact</p>
                            </div>
                            <button onClick={() => setEditingStudent(null)} className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        
                        <form onSubmit={handleUpdate} className="space-y-4 text-xs">
                            
                            {/* Personal Details */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                <div>
                                    <label className="font-bold text-slate-700 mb-1 block">Member Title</label>
                                    <select 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                        value={editingStudent.member_title || 'Mr.'} 
                                        onChange={(e) => setEditingStudent({...editingStudent, member_title: e.target.value})}
                                    >
                                        <option value="Mr.">Mr.</option>
                                        <option value="Ms.">Ms.</option>
                                        <option value="Mrs.">Mrs.</option>
                                        <option value="Dr.">Dr.</option>
                                        <option value="Engr.">Engr.</option>
                                        <option value="Prof.">Prof.</option>
                                    </select>
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="font-bold text-slate-700 mb-1 block">Full Name</label>
                                    <input 
                                        type="text" 
                                        required 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                        value={editingStudent.full_name} 
                                        onChange={(e) => setEditingStudent({...editingStudent, full_name: e.target.value})}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label className="font-bold text-slate-700 mb-1 block">I.D Number / Student ID</label>
                                    <input 
                                        type="text" 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white font-mono"
                                        value={editingStudent.id_number || editingStudent.student_id || ''} 
                                        onChange={(e) => setEditingStudent({...editingStudent, id_number: e.target.value, student_id: e.target.value})}
                                    />
                                </div>

                                <div>
                                    <label className="font-bold text-slate-700 mb-1 block">Required OJT Hours</label>
                                    <input 
                                        type="number" 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white font-mono"
                                        value={editingStudent.ojt_hours_required} 
                                        onChange={(e) => setEditingStudent({...editingStudent, ojt_hours_required: Number(e.target.value)})}
                                    />
                                </div>
                            </div>

                            {/* Contact & Location */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label className="font-bold text-slate-700 mb-1 block">Email Address</label>
                                    <input 
                                        type="email" 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                        value={editingStudent.email} 
                                        onChange={(e) => setEditingStudent({...editingStudent, email: e.target.value})}
                                    />
                                </div>
                                <div>
                                    <label className="font-bold text-slate-700 mb-1 block">Phone Number</label>
                                    <input 
                                        type="text" 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                        value={editingStudent.phone || ''} 
                                        onChange={(e) => setEditingStudent({...editingStudent, phone: e.target.value})}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="font-bold text-slate-700 mb-1 block">Residential Address</label>
                                <input 
                                    type="text" 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                    value={editingStudent.address || ''} 
                                    onChange={(e) => setEditingStudent({...editingStudent, address: e.target.value})}
                                />
                            </div>

                            {/* Academic & IT Track */}
                            <div>
                                <label className="font-bold text-slate-700 mb-1 block">Name of School / University</label>
                                <input 
                                    type="text" 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                    value={editingStudent.school_name || ''} 
                                    onChange={(e) => setEditingStudent({...editingStudent, school_name: e.target.value})}
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div>
                                    <label className="font-bold text-slate-700 mb-1 block">Course / Degree Program</label>
                                    <input 
                                        type="text" 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                        value={editingStudent.course || ''} 
                                        onChange={(e) => setEditingStudent({...editingStudent, course: e.target.value})}
                                    />
                                </div>
                                <div>
                                    <label className="font-bold text-slate-700 mb-1 block">Year Level / Batch</label>
                                    <input 
                                        type="text" 
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                        value={editingStudent.year_level || ''} 
                                        onChange={(e) => setEditingStudent({...editingStudent, year_level: e.target.value})}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="font-bold text-slate-700 mb-1 block">IT Track Specialization</label>
                                <select 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                    value={editingStudent.it_position || 'Software Engineer / Developer'} 
                                    onChange={(e) => setEditingStudent({...editingStudent, it_position: e.target.value})}
                                >
                                    {IT_POSITIONS.map((pos, idx) => (
                                        <option key={idx} value={pos}>{pos}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Company Training Supervisor */}
                            <div className="pt-2 border-t border-slate-100 space-y-3">
                                <h4 className="font-bold text-indigo-700 uppercase tracking-wider text-xs flex items-center gap-1.5">
                                    <Building2 className="w-3.5 h-3.5" /> Company Training Supervisor
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Supervisor Full Name</label>
                                        <input 
                                            type="text" 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                            value={editingStudent.supervisor_name || ''} 
                                            onChange={(e) => setEditingStudent({...editingStudent, supervisor_name: e.target.value})}
                                            placeholder="John Doe"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Designation / Role</label>
                                        <input 
                                            type="text" 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                            value={editingStudent.supervisor_designation || ''} 
                                            onChange={(e) => setEditingStudent({...editingStudent, supervisor_designation: e.target.value})}
                                            placeholder="Senior Lead Engineer"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Corporate Email</label>
                                        <input 
                                            type="email" 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                            value={editingStudent.supervisor_email || ''} 
                                            onChange={(e) => setEditingStudent({...editingStudent, supervisor_email: e.target.value})}
                                            placeholder="supervisor@company.com"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Contact Number</label>
                                        <input 
                                            type="text" 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                            value={editingStudent.supervisor_phone || ''} 
                                            onChange={(e) => setEditingStudent({...editingStudent, supervisor_phone: e.target.value})}
                                            placeholder="+63 900 000 0000"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Emergency Contact */}
                            <div className="pt-2 border-t border-slate-100 space-y-3">
                                <h4 className="font-bold text-rose-700 uppercase tracking-wider text-xs flex items-center gap-1.5">
                                    <AlertCircle className="w-3.5 h-3.5" /> Emergency Contact
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Emergency Contact Name</label>
                                        <input 
                                            type="text" 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                            value={editingStudent.emergency_contact_name || ''} 
                                            onChange={(e) => setEditingStudent({...editingStudent, emergency_contact_name: e.target.value})}
                                            placeholder="Maria Santos"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Relationship</label>
                                        <input 
                                            type="text" 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                            value={editingStudent.emergency_contact_relationship || ''} 
                                            onChange={(e) => setEditingStudent({...editingStudent, emergency_contact_relationship: e.target.value})}
                                            placeholder="Parent / Guardian"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Emergency Phone</label>
                                        <input 
                                            type="text" 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                            value={editingStudent.emergency_contact_phone || ''} 
                                            onChange={(e) => setEditingStudent({...editingStudent, emergency_contact_phone: e.target.value})}
                                            placeholder="+63 900 000 0000"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Address</label>
                                        <input 
                                            type="text" 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                                            value={editingStudent.emergency_contact_address || ''} 
                                            onChange={(e) => setEditingStudent({...editingStudent, emergency_contact_address: e.target.value})}
                                            placeholder="Address"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                                <button 
                                    type="button" 
                                    onClick={() => setEditingStudent(null)} 
                                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-semibold text-xs hover:bg-slate-200 transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    className="px-5 py-2 bg-[#0F766E] rounded-xl text-white font-semibold text-xs hover:bg-[#134E4A] transition-all shadow-xs cursor-pointer"
                                >
                                    Save Student Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Official Certificate of Completion Modal */}
            {selectedStudentForCert && (
                <CertificateOfCompletionModal
                    isOpen={isCertModalOpen}
                    onClose={() => {
                        setIsCertModalOpen(false);
                        setSelectedStudentForCert(null);
                    }}
                    studentName={selectedStudentForCert.full_name}
                    studentId={selectedStudentForCert.id_number || selectedStudentForCert.student_id}
                    course={selectedStudentForCert.course}
                    companyName={selectedStudentForCert.school_name || 'Partner Host Establishment'}
                    renderedHours={selectedStudentForCert.ojt_hours_required || 600}
                    requiredHours={selectedStudentForCert.ojt_hours_required || 600}
                />
            )}

            {/* OJT Final Grade & Competency Summary Sheet Modal */}
            {selectedStudentForGrade && (
                <FinalGradeSheetModal
                    isOpen={isGradeSheetOpen}
                    onClose={() => {
                        setIsGradeSheetOpen(false);
                        setSelectedStudentForGrade(null);
                    }}
                    studentId={selectedStudentForGrade.id}
                    studentName={selectedStudentForGrade.full_name}
                />
            )}

            {/* 1-Click Complete OJT Clearance Pack Modal */}
            <OJTClearancePackModal
                isOpen={clearanceStudentId !== null}
                onClose={() => setClearanceStudentId(null)}
                studentId={clearanceStudentId || 'mine'}
            />

            {/* CSV Bulk Student Import Modal */}
            <BulkImportStudentsModal
                isOpen={isBulkImportOpen}
                onClose={() => setIsBulkImportOpen(false)}
                onImported={fetchStudents}
            />

            {/* Host Company Supervisor Magic-Link Sign-Off Modal */}
            <SupervisorMagicLinkModal
                isOpen={magicLinkStudent !== null}
                onClose={() => setMagicLinkStudent(null)}
                studentId={magicLinkStudent?.id}
                studentName={magicLinkStudent?.full_name}
                defaultSupervisorName={magicLinkStudent?.supervisor_name || ''}
                defaultSupervisorEmail={magicLinkStudent?.supervisor_email || ''}
            />
        </div>
    );
};

export default ManageStudents;