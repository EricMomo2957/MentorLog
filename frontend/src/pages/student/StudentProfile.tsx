import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../../services/api';
import { exportToCSV } from '../../utils/exportCsv';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { getAssetUrl } from '../../utils/assetUrl';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter } from '../../components/admin/TablePaginationFooter';
import {
    User,
    Mail,
    Phone,
    Award,
    Edit2,
    ShieldCheck,
    Download,
    X,
    Upload,
    Camera,
    School,
    MapPin,
    Calendar,
    Hash,
    Briefcase,
    BookOpen,
    Clock,
    Heart,
    Building2,
    AlertCircle,
    KeyRound,
    Lock,
    History,
    LogIn,
    LogOut,
    CheckCircle2,
    AlertTriangle,
    XCircle,
    RefreshCw,
    Eye,
    EyeOff,
    BadgeCheck,
} from 'lucide-react';

interface UserProfile {
    id?: number;
    full_name: string;
    member_title?: string;
    first_name?: string;
    middle_name?: string;
    last_name?: string;
    id_number?: string;
    email: string;
    phone: string;
    date_of_birth?: string;
    age?: number | string;
    gender?: string;
    civil_status?: string;
    address?: string;
    school_name?: string;
    student_id: string;
    course: string;
    year_level: string;
    it_position?: string;
    profile_pic?: string;
    ojt_hours_required: number;
    role?: string;
    is_active?: boolean;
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

interface ShiftHistoryLog {
    id: number;
    date: string;
    clock_in?: string | null;
    clock_out?: string | null;
    status?: string;
    total_hours?: number | string | null;
    approval_status?: string;
    admin_remarks?: string | null;
}

interface AccountActivityLog {
    id: number;
    action: string;
    module: string;
    details: string;
    created_at: string;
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
    'Other IT Specialization',
];

const getInitials = (name?: string) => {
    if (!name) return 'UN';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
};

const getFullPicUrl = (path?: string) => getAssetUrl(path);

const formatDateShort = (dateStr?: string) => {
    if (!dateStr) return 'Not Set';
    const clean = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
    const d = new Date(clean + 'T00:00:00');
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatDateWithDay = (dateStr?: string) => {
    if (!dateStr) return { main: 'â€”', day: '' };
    const clean = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
    const d = new Date(clean + 'T00:00:00');
    if (isNaN(d.getTime())) return { main: dateStr, day: '' };
    return {
        main: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
    };
};

const formatTimeVal = (timeStr?: string | null) => {
    if (!timeStr || timeStr === '---') return 'â€”';
    try {
        if (timeStr.includes('T')) {
            const d = new Date(timeStr);
            if (!isNaN(d.getTime())) {
                return d.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                });
            }
        }
        const parts = timeStr.trim().split(':');
        if (parts.length >= 2) {
            if (timeStr.toUpperCase().includes('AM') || timeStr.toUpperCase().includes('PM')) {
                return timeStr;
            }
            const h = parseInt(parts[0], 10);
            const m = parts[1].slice(0, 2);
            if (!isNaN(h)) {
                const ampm = h >= 12 ? 'PM' : 'AM';
                const hour12 = h % 12 || 12;
                return `${String(hour12).padStart(2, '0')}:${m} ${ampm}`;
            }
        }
        return timeStr;
    } catch {
        return timeStr;
    }
};

const StudentProfile = () => {
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);

    // Login & Logout History state
    const [shiftLogs, setShiftLogs] = useState<ShiftHistoryLog[]>([]);
    const [accountLogs, setAccountLogs] = useState<AccountActivityLog[]>([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [historyTab, setHistoryTab] = useState<'shifts' | 'sessions'>('shifts');
    const [shiftFilter, setShiftFilter] = useState<'logins' | 'all' | 'Present' | 'Late' | 'Absent'>('logins');

    // Edit Profile Modal state
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        member_title: 'Mr.',
        first_name: '',
        middle_name: '',
        last_name: '',
        full_name: '',
        id_number: '',
        student_id: '',
        email: '',
        phone: '',
        date_of_birth: '',
        age: '',
        gender: 'Male',
        civil_status: 'Single',
        address: '',
        school_name: '',
        course: '',
        year_level: '',
        it_position: 'Software Engineer / Developer',
        supervisor_name: '',
        supervisor_designation: '',
        supervisor_email: '',
        supervisor_phone: '',
        supervisor_department: '',
        emergency_contact_name: '',
        emergency_contact_relationship: '',
        emergency_contact_phone: '',
        emergency_contact_address: '',
    });
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Change Password Modal state
    const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
    const [pwForm, setPwForm] = useState({
        current_password: '',
        new_password: '',
        confirm_password: '',
    });
    const [showCurrentPw, setShowCurrentPw] = useState(false);
    const [showNewPw, setShowNewPw] = useState(false);
    const [pwSaving, setPwSaving] = useState(false);
    const [pwError, setPwError] = useState('');
    const [pwSuccess, setPwSuccess] = useState('');
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    const calculateAge = (dobString: string): string => {
        if (!dobString) return '';
        const birthDate = new Date(dobString);
        if (isNaN(birthDate.getTime())) return '';
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age >= 0 ? String(age) : '';
    };

    const fetchProfile = useCallback(async () => {
        try {
            const res = await api.get('/auth/profile');
            const data = res.data;
            const userData = data.user || data;

            if (userData) {
                const nameParts = (userData.full_name || '').trim().split(/\s+/);
                const inferredFirst = userData.first_name || nameParts[0] || '';
                const inferredLast =
                    userData.last_name || (nameParts.length > 1 ? nameParts[nameParts.length - 1] : '');
                const dobStr = userData.date_of_birth ? String(userData.date_of_birth).split('T')[0] : '';

                const mappedUser: UserProfile = {
                    id: userData.id,
                    full_name: userData.full_name || 'No Name',
                    member_title: userData.member_title || '',
                    first_name: inferredFirst,
                    middle_name: userData.middle_name || '',
                    last_name: inferredLast,
                    id_number: userData.id_number || userData.student_id || '',
                    email: userData.email || '',
                    phone: userData.phone || '',
                    date_of_birth: dobStr,
                    age: userData.age || (dobStr ? calculateAge(dobStr) : ''),
                    gender: userData.gender || '',
                    civil_status: userData.civil_status || '',
                    address: userData.address || '',
                    school_name: userData.school_name || '',
                    student_id: userData.student_id || userData.id_number || '',
                    course: userData.course || '',
                    year_level: userData.year_level || '',
                    it_position: userData.it_position || '',
                    profile_pic: userData.profile_pic || undefined,
                    ojt_hours_required: Number(userData.ojt_hours_required) || 600,
                    role: userData.role || 'student',
                    is_active: userData.is_active !== false && userData.is_active !== 0,
                    created_at: userData.created_at || undefined,
                    supervisor_name: userData.supervisor_name || '',
                    supervisor_designation: userData.supervisor_designation || '',
                    supervisor_email: userData.supervisor_email || '',
                    supervisor_phone: userData.supervisor_phone || '',
                    supervisor_department: userData.supervisor_department || '',
                    emergency_contact_name: userData.emergency_contact_name || '',
                    emergency_contact_relationship: userData.emergency_contact_relationship || '',
                    emergency_contact_phone: userData.emergency_contact_phone || '',
                    emergency_contact_address: userData.emergency_contact_address || '',
                };

                setProfile(mappedUser);
                setFormData({
                    member_title: mappedUser.member_title || 'Mr.',
                    first_name: mappedUser.first_name || '',
                    middle_name: mappedUser.middle_name || '',
                    last_name: mappedUser.last_name || '',
                    full_name: mappedUser.full_name || '',
                    id_number: mappedUser.id_number || '',
                    student_id: mappedUser.student_id || '',
                    email: mappedUser.email || '',
                    phone: mappedUser.phone || '',
                    date_of_birth: mappedUser.date_of_birth || '',
                    age: String(mappedUser.age || ''),
                    gender: mappedUser.gender || 'Male',
                    civil_status: mappedUser.civil_status || 'Single',
                    address: mappedUser.address || '',
                    school_name: mappedUser.school_name || '',
                    course: mappedUser.course || '',
                    year_level: mappedUser.year_level || '',
                    it_position: mappedUser.it_position || 'Software Engineer / Developer',
                    supervisor_name: mappedUser.supervisor_name || '',
                    supervisor_designation: mappedUser.supervisor_designation || '',
                    supervisor_email: mappedUser.supervisor_email || '',
                    supervisor_phone: mappedUser.supervisor_phone || '',
                    supervisor_department: mappedUser.supervisor_department || '',
                    emergency_contact_name: mappedUser.emergency_contact_name || '',
                    emergency_contact_relationship: mappedUser.emergency_contact_relationship || '',
                    emergency_contact_phone: mappedUser.emergency_contact_phone || '',
                    emergency_contact_address: mappedUser.emergency_contact_address || '',
                });
            }
        } catch (err) {
            console.error('Fetch Profile Error:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchLoginAndShiftHistory = useCallback(async () => {
        setHistoryLoading(true);
        try {
            const [attRes, authHistRes] = await Promise.allSettled([
                api.get('/attendance/history'),
                api.get('/auth/login-history'),
            ]);

            if (attRes.status === 'fulfilled') {
                const payload = attRes.value.data;
                const list = payload?.success ? payload.data || [] : Array.isArray(payload) ? payload : [];
                setShiftLogs(list);
            }

            if (authHistRes.status === 'fulfilled') {
                const payload = authHistRes.value.data;
                const list = payload?.success ? payload.data || [] : Array.isArray(payload) ? payload : [];
                setAccountLogs(list);
            }
        } catch (err) {
            console.error('History fetch error:', err);
        } finally {
            setHistoryLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchProfile();
        fetchLoginAndShiftHistory();
    }, [fetchProfile, fetchLoginAndShiftHistory]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleFormChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
    ) => {
        const { name, value } = e.target;
        setFormData((prev) => {
            const nextData = { ...prev, [name]: value };
            if (name === 'date_of_birth') {
                nextData.age = calculateAge(value);
            }
            return nextData;
        });
    };

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        try {
            const uploadData = new FormData();
            const assembledName = [formData.first_name, formData.middle_name, formData.last_name]
                .map((s) => s.trim())
                .filter(Boolean)
                .join(' ');
            const fullName = assembledName || formData.full_name;

            uploadData.append('full_name', fullName);
            uploadData.append('member_title', formData.member_title);
            uploadData.append('first_name', formData.first_name);
            uploadData.append('middle_name', formData.middle_name);
            uploadData.append('last_name', formData.last_name);
            uploadData.append('id_number', formData.id_number || formData.student_id);
            uploadData.append('student_id', formData.student_id || formData.id_number);
            uploadData.append('email', formData.email);
            uploadData.append('phone', formData.phone);
            uploadData.append('date_of_birth', formData.date_of_birth);
            uploadData.append('age', formData.age);
            uploadData.append('gender', formData.gender);
            uploadData.append('civil_status', formData.civil_status);
            uploadData.append('address', formData.address);
            uploadData.append('school_name', formData.school_name);
            uploadData.append('course', formData.course);
            uploadData.append('year_level', formData.year_level);
            uploadData.append('it_position', formData.it_position);

            uploadData.append('supervisor_name', formData.supervisor_name);
            uploadData.append('supervisor_designation', formData.supervisor_designation);
            uploadData.append('supervisor_email', formData.supervisor_email);
            uploadData.append('supervisor_phone', formData.supervisor_phone);
            uploadData.append('supervisor_department', formData.supervisor_department);
            uploadData.append('emergency_contact_name', formData.emergency_contact_name);
            uploadData.append('emergency_contact_relationship', formData.emergency_contact_relationship);
            uploadData.append('emergency_contact_phone', formData.emergency_contact_phone);
            uploadData.append('emergency_contact_address', formData.emergency_contact_address);

            if (selectedFile) {
                uploadData.append('profile_pic', selectedFile);
            }

            const res = await api.put('/auth/profile', uploadData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            if (res.data?.success) {
                showToast('Profile updated successfully!');
                setIsEditModalOpen(false);
                setSelectedFile(null);
                setPreviewUrl(null);
                window.dispatchEvent(new Event('profileUpdated'));
                await fetchProfile();
            } else {
                showToast(res.data?.message || 'Update failed.', 'error');
            }
        } catch (err) {
            console.error('Update Error:', err);
            showToast('Failed to update profile.', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setPwError('');
        setPwSuccess('');

        if (pwForm.new_password.length < 6) {
            setPwError('New password must be at least 6 characters.');
            return;
        }
        if (pwForm.new_password !== pwForm.confirm_password) {
            setPwError('New password and confirmation do not match.');
            return;
        }

        setPwSaving(true);
        try {
            const res = await api.put('/auth/change-password', {
                current_password: pwForm.current_password,
                new_password: pwForm.new_password,
            });
            if (res.data?.success) {
                setPwSuccess('Password updated successfully!');
                showToast('Account password updated!');
                setPwForm({ current_password: '', new_password: '', confirm_password: '' });
                setTimeout(() => {
                    setIsPasswordModalOpen(false);
                    setPwSuccess('');
                }, 1200);
            } else {
                setPwError(res.data?.message || 'Failed to update password.');
            }
        } catch (err: any) {
            setPwError(err?.response?.data?.message || 'Incorrect current password or update failed.');
        } finally {
            setPwSaving(false);
        }
    };

    const handleDownloadPic = () => {
        if (!profile?.profile_pic) {
            showToast('No profile picture uploaded yet.', 'error');
            return;
        }
        const imgUrl = getFullPicUrl(profile.profile_pic);
        const link = document.createElement('a');
        link.href = imgUrl;
        link.download = `${profile.full_name.replace(/\s+/g, '_')}_Profile_Pic.jpg`;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Shift history calculations
    const loginOnlyShifts = useMemo(
        () =>
            shiftLogs.filter(
                (l) =>
                    (Boolean(l.clock_in) && l.clock_in !== '---') ||
                    (l.status || '').toLowerCase() !== 'absent'
            ),
        [shiftLogs]
    );

    const shiftSummary = useMemo(() => {
        let present = 0;
        let late = 0;
        let absent = 0;
        let totalHours = 0;
        shiftLogs.forEach((l) => {
            const s = (l.status || '').toLowerCase();
            if (s === 'present') present++;
            else if (s === 'late') late++;
            else if (s === 'absent') absent++;
            if (l.approval_status !== 'Rejected') {
                totalHours += Number(l.total_hours || 0);
            }
        });
        return { present, late, absent, totalHours, logins: loginOnlyShifts.length };
    }, [shiftLogs, loginOnlyShifts.length]);

    const filteredShiftLogs = useMemo(() => {
        if (shiftFilter === 'logins') return loginOnlyShifts;
        if (shiftFilter === 'all') return shiftLogs;
        return shiftLogs.filter(
            (l) => (l.status || '').toLowerCase() === shiftFilter.toLowerCase()
        );
    }, [shiftLogs, loginOnlyShifts, shiftFilter]);

    const shiftTableCtrl = useTableControls<ShiftHistoryLog>(filteredShiftLogs, {
        initialPageSize: 10,
        initialSortKey: 'date',
        initialSortDir: 'desc',
        getSortValue: (l, key) => {
            if (key === 'date') return l.date ? new Date(l.date).getTime() : 0;
            if (key === 'total_hours') return Number(l.total_hours) || 0;
            if (key === 'status') return l.status || '';
            return '';
        },
    });

    const accountTableCtrl = useTableControls<AccountActivityLog>(accountLogs, {
        initialPageSize: 10,
        initialSortKey: 'created_at',
        initialSortDir: 'desc',
        getSortValue: (a, key) => {
            if (key === 'created_at') return a.created_at ? new Date(a.created_at).getTime() : 0;
            if (key === 'action') return a.action || '';
            return '';
        },
    });

    const handleExportHistory = () => {
        if (historyTab === 'shifts') {
            if (filteredShiftLogs.length === 0) return;
            const rows = filteredShiftLogs.map((l, idx) => ({
                '#': idx + 1,
                Date: formatDateWithDay(l.date).main,
                'Login (Clock In)': formatTimeVal(l.clock_in),
                'Logout (Clock Out)':
                    l.clock_out && l.clock_out !== '---'
                        ? formatTimeVal(l.clock_out)
                        : l.clock_in && l.clock_in !== '---'
                        ? 'Active Shift'
                        : 'â€”',
                'Hours Rendered': l.total_hours ? Number(l.total_hours).toFixed(2) : '0.00',
                Status: l.status || 'Recorded',
                Approval: l.approval_status || 'Approved',
                Remarks: l.admin_remarks || '',
            }));
            exportToCSV(
                `MentorLog_My_Shift_History_${(profile?.full_name || 'Student').replace(/\s+/g, '_')}.csv`,
                rows
            );
        } else {
            if (accountLogs.length === 0) return;
            const rows = accountLogs.map((a, idx) => ({
                '#': idx + 1,
                'Date & Time': new Date(a.created_at).toLocaleString('en-US'),
                Activity: a.action,
                Module: a.module,
                Details: a.details,
            }));
            exportToCSV(
                `MentorLog_My_Account_Sessions_${(profile?.full_name || 'Student').replace(/\s+/g, '_')}.csv`,
                rows
            );
        }
    };

    const renderStatusBadge = (status?: string) => {
        const s = (status || 'Present').toLowerCase();
        if (s === 'present') {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3" /> Present
                </span>
            );
        }
        if (s === 'late') {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                    <AlertTriangle className="w-3 h-3" /> Late
                </span>
            );
        }
        if (s === 'absent') {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                    <XCircle className="w-3 h-3" /> Absent
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                {status || 'Recorded'}
            </span>
        );
    };

    if (loading) {
        return (
            <div className="py-20 text-center text-slate-400 text-xs font-medium animate-pulse">
                Loading student profile...
            </div>
        );
    }

    const currentPicUrl = profile?.profile_pic ? getFullPicUrl(profile.profile_pic) : null;
    const roleDisplay = profile?.role === 'admin' ? 'Administrator / Supervisor' : 'OJT Student Intern';

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-12 text-slate-800">
            {/* Executive Page Header Strip */}
            <div className="exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <User className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Student Account Profile
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Verified Intern
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Auto-synced registration details covering personal identification, contact &amp; demography,
                            academic track, account credentials, and login/logout history.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {currentPicUrl && (
                        <button
                            onClick={handleDownloadPic}
                            className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                            <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                            <span>Download Photo</span>
                        </button>
                    )}

                    <button
                        onClick={() => {
                            setFormData({
                                member_title: profile?.member_title || 'Mr.',
                                first_name: profile?.first_name || '',
                                middle_name: profile?.middle_name || '',
                                last_name: profile?.last_name || '',
                                full_name: profile?.full_name || '',
                                id_number: profile?.id_number || profile?.student_id || '',
                                student_id: profile?.student_id || profile?.id_number || '',
                                email: profile?.email || '',
                                phone: profile?.phone || '',
                                date_of_birth: profile?.date_of_birth || '',
                                age: String(profile?.age || ''),
                                gender: profile?.gender || 'Male',
                                civil_status: profile?.civil_status || 'Single',
                                address: profile?.address || '',
                                school_name: profile?.school_name || '',
                                course: profile?.course || '',
                                year_level: profile?.year_level || '',
                                it_position: profile?.it_position || 'Software Engineer / Developer',
                                supervisor_name: profile?.supervisor_name || '',
                                supervisor_designation: profile?.supervisor_designation || '',
                                supervisor_email: profile?.supervisor_email || '',
                                supervisor_phone: profile?.supervisor_phone || '',
                                supervisor_department: profile?.supervisor_department || '',
                                emergency_contact_name: profile?.emergency_contact_name || '',
                                emergency_contact_relationship: profile?.emergency_contact_relationship || '',
                                emergency_contact_phone: profile?.emergency_contact_phone || '',
                                emergency_contact_address: profile?.emergency_contact_address || '',
                            });
                            setPreviewUrl(null);
                            setSelectedFile(null);
                            setIsEditModalOpen(true);
                        }}
                        className="bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit Full Profile</span>
                    </button>
                </div>
            </div>

            {/* Profile Overview Hero Card */}
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-7 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col md:flex-row items-center gap-6">
                <div className="relative group shrink-0">
                    {currentPicUrl ? (
                        <img
                            src={currentPicUrl}
                            alt={profile?.full_name}
                            className="w-24 h-24 rounded-full object-cover border-4 border-slate-100 shadow-sm"
                        />
                    ) : (
                        <div className="w-24 h-24 rounded-full border-4 border-teal-100 bg-teal-50 text-[#0F766E] font-extrabold text-2xl flex items-center justify-center shadow-xs">
                            {getInitials(profile?.full_name)}
                        </div>
                    )}
                </div>

                <div className="space-y-2 text-center md:text-left flex-1">
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                        {profile?.member_title && (
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                {profile.member_title}
                            </span>
                        )}
                        <h2 className="text-2xl font-black text-slate-900">{profile?.full_name}</h2>
                        <span className="px-3 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" /> {roleDisplay}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs">
                        {profile?.it_position && (
                            <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-full font-semibold inline-flex items-center gap-1.5">
                                <Briefcase className="w-3.5 h-3.5 text-amber-600" />
                                {profile.it_position}
                            </span>
                        )}
                        {profile?.school_name && (
                            <span className="px-3 py-1 bg-purple-50 text-purple-800 border border-purple-200 rounded-full font-semibold inline-flex items-center gap-1.5">
                                <School className="w-3.5 h-3.5 text-purple-600" />
                                {profile.school_name}
                            </span>
                        )}
                        {(profile?.id_number || profile?.student_id) && (
                            <span className="px-3 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-full font-mono font-semibold inline-flex items-center gap-1.5">
                                <Hash className="w-3.5 h-3.5 text-slate-500" />
                                {profile?.id_number || profile?.student_id}
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 pt-1 text-xs text-slate-500 font-medium">
                        <span>
                            Email: <strong className="text-slate-800">{profile?.email}</strong>
                        </span>
                        <span>
                            Target OJT:{' '}
                            <strong className="text-[#0F766E] tabular-nums">
                                {profile?.ojt_hours_required || 600} hrs
                            </strong>
                        </span>
                        <span>
                            Logged:{' '}
                            <strong className="text-[#2563EB] tabular-nums">
                                {shiftSummary.totalHours.toFixed(1)} hrs
                            </strong>
                        </span>
                    </div>
                </div>
            </div>

            {/* Quick Section Jump Navigation Pills */}
            <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-2xs">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mr-1">Jump to:</span>
                {[
                    { id: 'sec-personal', label: '1. Personal Info' },
                    { id: 'sec-contact', label: '2. Contact & Demography' },
                    { id: 'sec-academic', label: '3. Academic Track' },
                    { id: 'sec-account', label: '4. Account & Password' },
                    { id: 'sec-history', label: '5. Login & Logout History' },
                ].map((s) => (
                    <button
                        key={s.id}
                        type="button"
                        onClick={() => document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                        className="px-3 py-1 rounded-full bg-[#F6F8FB] hover:bg-teal-50 text-slate-700 hover:text-[#0F766E] border border-slate-200/80 hover:border-teal-200 text-[11px] font-semibold transition-all cursor-pointer"
                    >
                        {s.label}
                    </button>
                ))}
            </div>

            {/* 4 Core Registration Sections Grid: Personal Identification, Contact & Demography, Academic Track, Account Credentials & Role */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 1. PERSONAL IDENTIFICATION */}
                <div id="sec-personal" className="scroll-mt-20 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                            <User className="w-4 h-4" /> 1. Personal Identification
                        </div>
                        <span className="text-[10.5px] font-semibold text-slate-400">Identity Record</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
                        <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                Title / Prefix
                            </p>
                            <p className="font-bold text-slate-900">{profile?.member_title || 'Not Set'}</p>
                        </div>

                        <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl sm:col-span-2">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                <Hash className="w-3 h-3 text-[#0F766E]" /> I.D / Student Number
                            </p>
                            <p className="font-bold font-mono text-slate-900">
                                {profile?.id_number || profile?.student_id || 'Not Set'}
                            </p>
                        </div>

                        <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                First Name
                            </p>
                            <p className="font-semibold text-slate-800">{profile?.first_name || 'Not Set'}</p>
                        </div>

                        <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                Middle Name
                            </p>
                            <p className="font-semibold text-slate-800">{profile?.middle_name || 'N/A'}</p>
                        </div>

                        <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                Last Name
                            </p>
                            <p className="font-semibold text-slate-800">{profile?.last_name || 'Not Set'}</p>
                        </div>

                        <div className="p-3.5 bg-teal-50/50 border border-teal-100 rounded-xl col-span-2 sm:col-span-3 flex items-center justify-between">
                            <div>
                                <p className="text-[10px] font-bold text-[#0F766E] uppercase tracking-wider mb-0.5">
                                    Full Registered Name
                                </p>
                                <p className="font-extrabold text-slate-900 text-sm">
                                    {[profile?.member_title, profile?.full_name].filter(Boolean).join(' ')}
                                </p>
                            </div>
                            <BadgeCheck className="w-5 h-5 text-[#0F766E] shrink-0" />
                        </div>
                    </div>
                </div>

                {/* 2. CONTACT & DEMOGRAPHY */}
                <div id="sec-contact" className="scroll-mt-20 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                            <Mail className="w-4 h-4" /> 2. Contact &amp; Demography
                        </div>
                        <span className="text-[10.5px] font-semibold text-slate-400">Personal Info</span>
                    </div>

                    <div className="space-y-3.5 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl flex items-start gap-2.5">
                                <Mail className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                        Email Address
                                    </p>
                                    <p className="font-bold text-slate-900 mt-0.5 truncate">
                                        {profile?.email || 'Not Provided'}
                                    </p>
                                </div>
                            </div>

                            <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl flex items-start gap-2.5">
                                <Phone className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                        Phone Number
                                    </p>
                                    <p className="font-bold font-mono text-slate-900 mt-0.5">
                                        {profile?.phone || 'Not Provided'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <Calendar className="w-3 h-3 text-[#2563EB]" /> Birthdate
                                </p>
                                <p className="font-semibold text-slate-800 tabular-nums">
                                    {formatDateShort(profile?.date_of_birth)}
                                </p>
                            </div>

                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                    Age
                                </p>
                                <p className="font-extrabold text-[#0F766E] tabular-nums">
                                    {profile?.age ? `${profile.age} yrs` : 'Not Set'}
                                </p>
                            </div>

                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                    Sex / Gender
                                </p>
                                <p className="font-semibold text-slate-800">{profile?.gender || 'Not Set'}</p>
                            </div>

                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <Heart className="w-3 h-3 text-rose-500" /> Civil Status
                                </p>
                                <p className="font-semibold text-slate-800">{profile?.civil_status || 'Not Set'}</p>
                            </div>
                        </div>

                        <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl flex items-start gap-2.5">
                            <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                    Residential Address
                                </p>
                                <p className="font-semibold text-slate-900 mt-0.5">
                                    {profile?.address || 'Not Provided'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 3. ACADEMIC TRACK */}
                <div id="sec-academic" className="scroll-mt-20 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-600">
                            <School className="w-4 h-4" /> 3. Academic Track
                        </div>
                        <span className="text-[10.5px] font-semibold text-slate-400">School &amp; Specialization</span>
                    </div>

                    <div className="space-y-3.5 text-xs">
                        <div className="p-3.5 bg-purple-50/50 border border-purple-100 rounded-xl space-y-1">
                            <p className="text-[10px] font-bold text-purple-700 uppercase tracking-wider flex items-center gap-1.5">
                                <School className="w-3.5 h-3.5 text-purple-600" /> Name of School / University
                            </p>
                            <p className="font-extrabold text-slate-900 text-sm">
                                {profile?.school_name || 'Not Specified'}
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <BookOpen className="w-3 h-3 text-purple-600" /> Course / Degree Program
                                </p>
                                <p className="font-bold text-slate-900">{profile?.course || 'Not Set'}</p>
                            </div>

                            <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                    Year Level / Batch
                                </p>
                                <p className="font-bold text-slate-900">{profile?.year_level || 'Not Set'}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                            <div className="sm:col-span-2 p-3.5 bg-amber-50/60 border border-amber-100 rounded-xl">
                                <p className="text-[10px] font-bold text-amber-800 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <Briefcase className="w-3 h-3 text-amber-600" /> IT Track / Position
                                </p>
                                <p className="font-bold text-slate-900">
                                    {profile?.it_position || 'Not Specified'}
                                </p>
                            </div>

                            <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-[#0F766E]" /> Required Hours
                                </p>
                                <p className="text-lg font-extrabold text-[#0F766E] tabular-nums">
                                    {profile?.ojt_hours_required || 600} hrs
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 4. ACCOUNT CREDENTIALS & ROLE */}
                <div id="sec-account" className="scroll-mt-20 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                            <KeyRound className="w-4 h-4 text-[#0F766E]" /> 4. Account Credentials &amp; Role
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setPwError('');
                                setPwSuccess('');
                                setPwForm({ current_password: '', new_password: '', confirm_password: '' });
                                setIsPasswordModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-teal-50 hover:bg-[#0F766E] text-[#0F766E] hover:text-white border border-teal-200 text-[11px] font-bold transition-all cursor-pointer"
                        >
                            <Lock className="w-3 h-3" /> Change Password
                        </button>
                    </div>

                    <div className="space-y-3.5 text-xs">
                        <div className="grid grid-cols-2 gap-3.5">
                            <div className="p-3.5 bg-teal-50/50 border border-teal-100 rounded-xl">
                                <p className="text-[10px] font-bold text-[#0F766E] uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <ShieldCheck className="w-3.5 h-3.5" /> Assigned Portal Role
                                </p>
                                <p className="font-extrabold text-slate-900 capitalize">
                                    {profile?.role === 'admin' ? 'Administrator' : 'Student Intern'}
                                </p>
                            </div>

                            <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <Award className="w-3.5 h-3.5 text-emerald-600" /> Account Status
                                </p>
                                {profile?.is_active !== false ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px]">
                                        <CheckCircle2 className="w-3 h-3" /> Active &amp; Verified
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px]">
                                        <XCircle className="w-3 h-3" /> Disabled
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                    Login Email / Username
                                </p>
                                <p className="font-mono font-bold text-slate-900 truncate">
                                    {profile?.email || 'Not Set'}
                                </p>
                            </div>

                            <div className="p-3.5 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                    Password Credential
                                </p>
                                <p className="font-mono font-bold text-slate-700 tracking-widest">
                                    â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3.5">
                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
                                    System Account ID
                                </p>
                                <p className="font-mono font-bold text-slate-800">#{profile?.id || 'â€”'}</p>
                            </div>

                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
                                    Registered Date
                                </p>
                                <p className="font-semibold text-slate-800 tabular-nums">
                                    {formatDateShort(profile?.created_at)}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 5. COMPANY TRAINING SUPERVISOR DIRECTORY */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-5">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-indigo-600">
                        <Building2 className="w-4 h-4" /> Company Training Supervisor &amp; Mentor
                    </div>

                    <div className="space-y-3.5 text-xs">
                        <div className="p-3.5 bg-indigo-50/50 border border-indigo-100 rounded-xl space-y-1">
                            <p className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-indigo-600" /> Supervisor / Mentor Full Name
                            </p>
                            <p className="font-extrabold text-slate-900 text-sm">
                                {profile?.supervisor_name || 'Not Designated Yet'}
                            </p>
                            {(profile?.supervisor_designation || profile?.supervisor_department) && (
                                <p className="text-[11px] text-indigo-800 font-medium">
                                    {profile.supervisor_designation}
                                    {profile.supervisor_department ? ` â€¢ ${profile.supervisor_department}` : ''}
                                </p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <Mail className="w-3 h-3 text-indigo-600" /> Corporate Email
                                </p>
                                <p className="font-semibold text-slate-800 truncate">
                                    {profile?.supervisor_email || 'Not Provided'}
                                </p>
                            </div>

                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <Phone className="w-3 h-3 text-indigo-600" /> Contact Number
                                </p>
                                <p className="font-semibold text-slate-800 font-mono">
                                    {profile?.supervisor_phone || 'Not Provided'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 6. EMERGENCY CONTACT PERSON */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-5">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-rose-600">
                        <AlertCircle className="w-4 h-4" /> Emergency Contact Details
                    </div>

                    <div className="space-y-3.5 text-xs">
                        <div className="p-3.5 bg-rose-50/50 border border-rose-100 rounded-xl space-y-1">
                            <p className="text-[10px] font-bold text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
                                <Heart className="w-3.5 h-3.5 text-rose-600" /> Contact Person &amp; Relationship
                            </p>
                            <p className="font-extrabold text-slate-900 text-sm">
                                {profile?.emergency_contact_name || 'Not Designated'}
                                {profile?.emergency_contact_relationship
                                    ? ` (${profile.emergency_contact_relationship})`
                                    : ''}
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <Phone className="w-3 h-3 text-rose-600" /> Emergency Phone
                                </p>
                                <p className="font-semibold text-slate-800 font-mono">
                                    {profile?.emergency_contact_phone || 'Not Provided'}
                                </p>
                            </div>

                            <div className="p-3 bg-[#F6F8FB] border border-slate-200/60 rounded-xl">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-rose-600" /> Contact Address
                                </p>
                                <p className="font-semibold text-slate-800 truncate">
                                    {profile?.emergency_contact_address || 'Not Provided'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 7. LOGIN & LOGOUT HISTORY SECTION (Bottom Full-Width Executive Table) */}
            <div id="sec-history" className="scroll-mt-20 exec-table-card">
                {/* Header & Summary Strip */}
                <div className="px-6 py-4 bg-white border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                            <History className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-[15px] font-bold text-slate-900">Login &amp; Logout History</h3>
                            <p className="text-xs text-slate-400 mt-0.5">
                                Complete record of your OJT shift clock-ins / clock-outs and portal sign-in / sign-out activity
                            </p>
                        </div>
                    </div>

                    {/* Quick KPI Pills + Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-teal-50 text-[#0F766E] border border-teal-200/80 text-[11px] font-bold tabular-nums">
                            {shiftSummary.logins} Shift Logins
                        </span>
                        <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-bold tabular-nums">
                            {shiftSummary.present} Present
                        </span>
                        <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 text-[11px] font-bold tabular-nums">
                            {shiftSummary.late} Late
                        </span>
                        <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold tabular-nums">
                            {shiftSummary.totalHours.toFixed(1)} hrs Total
                        </span>

                        <button
                            type="button"
                            onClick={fetchLoginAndShiftHistory}
                            title="Refresh Login & Logout History"
                            className="p-1.5 rounded-full border border-slate-200 bg-white text-slate-500 hover:text-[#0F766E] hover:bg-teal-50 transition-colors cursor-pointer"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
                        </button>

                        <button
                            type="button"
                            onClick={handleExportHistory}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 hover:bg-[#0F766E] text-[#0F766E] hover:text-white border border-teal-200 text-[11px] font-bold transition-all cursor-pointer"
                        >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export CSV</span>
                        </button>
                    </div>
                </div>

                {/* Tab & Filter Bar */}
                <div className="px-6 py-3 bg-[#F6F8FB]/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center bg-white border border-slate-200/90 rounded-full p-1 text-xs font-semibold">
                        <button
                            type="button"
                            onClick={() => setHistoryTab('shifts')}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full transition-all cursor-pointer ${
                                historyTab === 'shifts'
                                    ? 'bg-[#0F766E] text-white shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Shift Login &amp; Logout ({shiftSummary.logins})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setHistoryTab('sessions')}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full transition-all cursor-pointer ${
                                historyTab === 'sessions'
                                    ? 'bg-[#0F766E] text-white shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <LogIn className="w-3.5 h-3.5" />
                            <span>Portal Sign-In / Sign-Out ({accountLogs.length})</span>
                        </button>
                    </div>

                    {historyTab === 'shifts' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                            {(
                                [
                                    { key: 'logins', label: `Logins (${shiftSummary.logins})` },
                                    { key: 'all', label: `All (${shiftLogs.length})` },
                                    { key: 'Present', label: 'Present' },
                                    { key: 'Late', label: 'Late' },
                                    { key: 'Absent', label: 'Absent' },
                                ] as const
                            ).map((f) => (
                                <button
                                    key={f.key}
                                    type="button"
                                    onClick={() => setShiftFilter(f.key)}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                                        shiftFilter === f.key
                                            ? 'bg-[#134E4A] text-white'
                                            : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300'
                                    }`}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* History Table Content */}
                {historyLoading ? (
                    <div className="py-16 text-center text-xs text-slate-400 animate-pulse">
                        Loading your login &amp; logout history...
                    </div>
                ) : historyTab === 'shifts' ? (
                    <ZoomableTable label={`Shift Login & Logout Records (${filteredShiftLogs.length})`}>
                        <table className="exec-table text-left text-xs">
                            <thead>
                                <tr>
                                    <th className="w-10">#</th>
                                    <th>Date</th>
                                    <th>Login (Clock In)</th>
                                    <th>Logout (Clock Out)</th>
                                    <th>Hours Rendered</th>
                                    <th>Status</th>
                                    <th>Approval &amp; Remarks</th>
                                </tr>
                            </thead>
                            <tbody className="text-slate-700">
                                {shiftTableCtrl.paginatedItems.length > 0 ? (
                                    shiftTableCtrl.paginatedItems.map((log, idx) => {
                                        const d = formatDateWithDay(log.date);
                                        const hrs = Number(log.total_hours || 0);
                                        const hasLogin = Boolean(log.clock_in) && log.clock_in !== '---';
                                        const hasLogout = Boolean(log.clock_out) && log.clock_out !== '---';

                                        return (
                                            <tr key={`${log.id}-${idx}`}>
                                                <td className="text-slate-400 font-semibold tabular-nums">
                                                    {idx + 1}
                                                </td>
                                                <td className="whitespace-nowrap">
                                                    <span className="font-bold text-slate-900">{d.main}</span>
                                                    {d.day && (
                                                        <span className="ml-1.5 text-[10px] font-semibold text-slate-400 uppercase">
                                                            {d.day}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="tabular-nums">
                                                    {hasLogin ? (
                                                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                                                            <LogIn className="w-3.5 h-3.5 text-teal-600" />
                                                            {formatTimeVal(log.clock_in)}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">â€”</span>
                                                    )}
                                                </td>
                                                <td className="tabular-nums">
                                                    {hasLogout ? (
                                                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                                                            <LogOut className="w-3.5 h-3.5 text-slate-400" />
                                                            {formatTimeVal(log.clock_out)}
                                                        </span>
                                                    ) : hasLogin ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0F766E] border border-teal-200 text-[10.5px] font-bold">
                                                            Active Shift
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">â€”</span>
                                                    )}
                                                </td>
                                                <td className="tabular-nums">
                                                    <span
                                                        className={`font-bold ${
                                                            hrs > 0 ? 'text-[#0F766E]' : 'text-slate-400'
                                                        }`}
                                                    >
                                                        {hrs > 0 ? `${hrs.toFixed(2)} hrs` : '0.00 hrs'}
                                                    </span>
                                                </td>
                                                <td>{renderStatusBadge(log.status)}</td>
                                                <td className="max-w-[240px]">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span
                                                            className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${
                                                                log.approval_status === 'Rejected'
                                                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                                    : log.approval_status === 'Pending'
                                                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                                                            }`}
                                                        >
                                                            {log.approval_status || 'Approved'}
                                                        </span>
                                                        {log.admin_remarks && (
                                                            <span
                                                                className="text-[11px] text-slate-400 italic truncate max-w-[150px]"
                                                                title={log.admin_remarks}
                                                            >
                                                                Â· {log.admin_remarks}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-slate-400 text-xs italic">
                                            No shift login/logout records found for this filter.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </ZoomableTable>
                ) : (
                    <ZoomableTable label={`Portal Sign-In / Sign-Out Sessions (${accountLogs.length})`}>
                        <table className="exec-table text-left text-xs">
                            <thead>
                                <tr>
                                    <th className="w-10">#</th>
                                    <th>Date &amp; Time</th>
                                    <th>Activity</th>
                                    <th>Module</th>
                                    <th>Session Details</th>
                                </tr>
                            </thead>
                            <tbody className="text-slate-700">
                                {accountTableCtrl.paginatedItems.length > 0 ? (
                                    accountTableCtrl.paginatedItems.map((item, idx) => {
                                        const isLogin = (item.action || '').toUpperCase() === 'LOGIN';
                                        return (
                                            <tr key={`${item.id}-${idx}`}>
                                                <td className="text-slate-400 font-semibold tabular-nums">
                                                    {idx + 1}
                                                </td>
                                                <td className="font-mono text-slate-700 whitespace-nowrap tabular-nums">
                                                    {new Date(item.created_at).toLocaleString('en-US', {
                                                        month: 'short',
                                                        day: 'numeric',
                                                        year: 'numeric',
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                        hour12: true,
                                                    })}
                                                </td>
                                                <td>
                                                    {isLogin ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            <LogIn className="w-3 h-3" /> Portal Login
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                                            <LogOut className="w-3 h-3" /> Portal Logout
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="font-semibold text-slate-800">{item.module}</td>
                                                <td className="text-slate-600">{item.details}</td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={5} className="py-12 text-center text-slate-400 text-xs italic">
                                            No portal sign-in or sign-out session logs recorded yet.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </ZoomableTable>
                )}

                {historyTab === 'shifts' ? (
                    <TablePaginationFooter
                        page={shiftTableCtrl.page}
                        totalPages={shiftTableCtrl.totalPages}
                        pageSize={shiftTableCtrl.pageSize}
                        totalItems={shiftTableCtrl.totalItems}
                        startIndex={shiftTableCtrl.startIndex}
                        endIndex={shiftTableCtrl.endIndex}
                        itemLabel="shift attendance entries"
                        onPageChange={shiftTableCtrl.setPage}
                        onPageSizeChange={shiftTableCtrl.setPageSize}
                    />
                ) : (
                    <TablePaginationFooter
                        page={accountTableCtrl.page}
                        totalPages={accountTableCtrl.totalPages}
                        pageSize={accountTableCtrl.pageSize}
                        totalItems={accountTableCtrl.totalItems}
                        startIndex={accountTableCtrl.startIndex}
                        endIndex={accountTableCtrl.endIndex}
                        itemLabel="portal sign-in/sign-out events"
                        onPageChange={accountTableCtrl.setPage}
                        onPageSizeChange={accountTableCtrl.setPageSize}
                    />
                )}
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

            {/* --- CHANGE PASSWORD MODAL --- */}
            {isPasswordModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
                    <div className="bg-white border border-slate-200 w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-5">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
                                    <KeyRound className="w-4.5 h-4.5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Change Account Password</h3>
                                    <p className="text-[11px] text-slate-500">
                                        Update your MentorLog login credential securely
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsPasswordModalOpen(false)}
                                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {pwError && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>{pwError}</span>
                            </div>
                        )}
                        {pwSuccess && (
                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>{pwSuccess}</span>
                            </div>
                        )}

                        <form onSubmit={handleChangePassword} className="space-y-4 text-xs">
                            <div>
                                <label className="font-bold text-slate-700 mb-1 block">Current Password</label>
                                <div className="relative">
                                    <input
                                        type={showCurrentPw ? 'text' : 'password'}
                                        required
                                        value={pwForm.current_password}
                                        onChange={(e) =>
                                            setPwForm((p) => ({ ...p, current_password: e.target.value }))
                                        }
                                        className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 pr-10 text-xs text-slate-800 outline-none focus:bg-white focus:border-[#0F766E]"
                                        placeholder="Enter current password"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowCurrentPw((v) => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                    >
                                        {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="font-bold text-slate-700 mb-1 block">New Password</label>
                                <div className="relative">
                                    <input
                                        type={showNewPw ? 'text' : 'password'}
                                        required
                                        minLength={6}
                                        value={pwForm.new_password}
                                        onChange={(e) =>
                                            setPwForm((p) => ({ ...p, new_password: e.target.value }))
                                        }
                                        className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 pr-10 text-xs text-slate-800 outline-none focus:bg-white focus:border-[#0F766E]"
                                        placeholder="Minimum 6 characters"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowNewPw((v) => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                    >
                                        {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="font-bold text-slate-700 mb-1 block">Confirm New Password</label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    value={pwForm.confirm_password}
                                    onChange={(e) =>
                                        setPwForm((p) => ({ ...p, confirm_password: e.target.value }))
                                    }
                                    className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 outline-none focus:bg-white focus:border-[#0F766E]"
                                    placeholder="Re-enter new password"
                                />
                            </div>

                            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsPasswordModalOpen(false)}
                                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs hover:bg-slate-200 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={pwSaving}
                                    className="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white font-bold text-xs shadow-xs disabled:opacity-50 cursor-pointer"
                                >
                                    {pwSaving ? 'Updating...' : 'Update Password'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* --- COMPLETE PROFILE EDIT MODAL --- */}
            {isEditModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
                    <div className="bg-white border border-slate-200 w-full max-w-3xl rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">
                                    Update Detailed Profile Verification
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Edit your personal identification, contact &amp; demography, academic track,
                                    supervisor, and emergency info
                                </p>
                            </div>
                            <button
                                onClick={() => setIsEditModalOpen(false)}
                                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 transition-all cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleUpdate} className="space-y-6">
                            {/* Profile Picture Upload Header */}
                            <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl flex items-center gap-5">
                                <div className="w-16 h-16 rounded-full border-2 border-slate-200 overflow-hidden bg-white flex items-center justify-center shrink-0 shadow-xs">
                                    {previewUrl ? (
                                        <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                                    ) : currentPicUrl ? (
                                        <img src={currentPicUrl} alt="Current" className="w-full h-full object-cover" />
                                    ) : (
                                        <Camera className="w-6 h-6 text-slate-400" />
                                    )}
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-slate-900">Profile Photo</p>
                                    <p className="text-[11px] text-slate-500 mb-2">
                                        Upload a professional headshot for intern verification.
                                    </p>
                                    <label className="cursor-pointer bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 transition-all inline-flex items-center gap-1.5">
                                        <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                                        <span>Select New Photo</span>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handleFileChange}
                                        />
                                    </label>
                                </div>
                            </div>

                            {/* Section 1: Personal Identification */}
                            <div className="space-y-4">
                                <h4 className="text-xs font-bold text-[#0F766E] uppercase tracking-wider flex items-center gap-1.5">
                                    <User className="w-3.5 h-3.5" /> 1. Personal Identification
                                </h4>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Member Title</label>
                                        <select
                                            name="member_title"
                                            value={formData.member_title}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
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
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            I.D Number / Student ID
                                        </label>
                                        <input
                                            type="text"
                                            name="id_number"
                                            value={formData.id_number}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="000-000-000-000 or Student ID"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">First Name</label>
                                        <input
                                            type="text"
                                            name="first_name"
                                            value={formData.first_name}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Middle Name</label>
                                        <input
                                            type="text"
                                            name="middle_name"
                                            value={formData.middle_name}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Last Name</label>
                                        <input
                                            type="text"
                                            name="last_name"
                                            value={formData.last_name}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Contact & Demography */}
                            <div className="space-y-4 pt-2 border-t border-slate-100">
                                <h4 className="text-xs font-bold text-[#2563EB] uppercase tracking-wider flex items-center gap-1.5">
                                    <Mail className="w-3.5 h-3.5" /> 2. Contact &amp; Demography
                                </h4>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Email Address</label>
                                        <input
                                            type="email"
                                            name="email"
                                            value={formData.email}
                                            onChange={handleFormChange}
                                            required
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Phone Number</label>
                                        <input
                                            type="text"
                                            name="phone"
                                            value={formData.phone}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="+63 900 000 0000"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Date of Birth</label>
                                        <input
                                            type="date"
                                            name="date_of_birth"
                                            value={formData.date_of_birth}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Sex / Gender</label>
                                        <select
                                            name="gender"
                                            value={formData.gender}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        >
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Civil Status</label>
                                        <select
                                            name="civil_status"
                                            value={formData.civil_status}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        >
                                            <option value="Single">Single</option>
                                            <option value="Married">Married</option>
                                            <option value="Divorced">Divorced</option>
                                            <option value="Widowed">Widowed</option>
                                            <option value="Separated">Separated</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Residential Address
                                        </label>
                                        <input
                                            type="text"
                                            name="address"
                                            value={formData.address}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Academic Track */}
                            <div className="space-y-4 pt-2 border-t border-slate-100">
                                <h4 className="text-xs font-bold text-purple-600 uppercase tracking-wider flex items-center gap-1.5">
                                    <School className="w-3.5 h-3.5" /> 3. Academic Track
                                </h4>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                                    <div className="sm:col-span-3">
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Name of School / University
                                        </label>
                                        <input
                                            type="text"
                                            name="school_name"
                                            value={formData.school_name}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="University of Cebu / CIT-U"
                                        />
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Course / Degree Program
                                        </label>
                                        <input
                                            type="text"
                                            name="course"
                                            value={formData.course}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Year Level / Batch
                                        </label>
                                        <input
                                            type="text"
                                            name="year_level"
                                            value={formData.year_level}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        />
                                    </div>

                                    <div className="sm:col-span-3">
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            IT Position / Track Specialization
                                        </label>
                                        <select
                                            name="it_position"
                                            value={formData.it_position}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                        >
                                            {IT_POSITIONS.map((pos, idx) => (
                                                <option key={idx} value={pos}>
                                                    {pos}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Section 4: Company Training Supervisor & Mentor */}
                            <div className="space-y-4 pt-2 border-t border-slate-100">
                                <h4 className="text-xs font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1.5">
                                    <Building2 className="w-3.5 h-3.5" /> Company Training Supervisor &amp; Mentor
                                </h4>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Supervisor / Mentor Full Name
                                        </label>
                                        <input
                                            type="text"
                                            name="supervisor_name"
                                            value={formData.supervisor_name}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="e.g. John Doe, Senior Tech Lead"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Job Designation / Role
                                        </label>
                                        <input
                                            type="text"
                                            name="supervisor_designation"
                                            value={formData.supervisor_designation}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="e.g. Engineering Lead / Head of IT"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Corporate Email Address
                                        </label>
                                        <input
                                            type="email"
                                            name="supervisor_email"
                                            value={formData.supervisor_email}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="supervisor@company.com"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Supervisor Contact Number
                                        </label>
                                        <input
                                            type="text"
                                            name="supervisor_phone"
                                            value={formData.supervisor_phone}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="+63 900 000 0000"
                                        />
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Department / Team
                                        </label>
                                        <input
                                            type="text"
                                            name="supervisor_department"
                                            value={formData.supervisor_department}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="e.g. Core Platform Engineering / Enterprise Applications"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 5: Emergency Contact Person */}
                            <div className="space-y-4 pt-2 border-t border-slate-100">
                                <h4 className="text-xs font-bold text-rose-600 uppercase tracking-wider flex items-center gap-1.5">
                                    <AlertCircle className="w-3.5 h-3.5" /> Emergency Contact Details
                                </h4>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Emergency Contact Name
                                        </label>
                                        <input
                                            type="text"
                                            name="emergency_contact_name"
                                            value={formData.emergency_contact_name}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="e.g. Maria Santos"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">Relationship</label>
                                        <input
                                            type="text"
                                            name="emergency_contact_relationship"
                                            value={formData.emergency_contact_relationship}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="e.g. Parent / Guardian / Sibling"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Emergency Phone Number
                                        </label>
                                        <input
                                            type="text"
                                            name="emergency_contact_phone"
                                            value={formData.emergency_contact_phone}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="+63 900 000 0000"
                                        />
                                    </div>

                                    <div>
                                        <label className="font-bold text-slate-700 mb-1 block">
                                            Emergency Residential Address
                                        </label>
                                        <input
                                            type="text"
                                            name="emergency_contact_address"
                                            value={formData.emergency_contact_address}
                                            onChange={handleFormChange}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E]"
                                            placeholder="Home Address"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs hover:bg-slate-200 transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="px-6 py-2.5 bg-[#0F766E] text-white font-bold text-xs rounded-xl hover:bg-[#134E4A] transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                                >
                                    {isSaving ? 'Saving Profile...' : 'Save Profile Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentProfile;
