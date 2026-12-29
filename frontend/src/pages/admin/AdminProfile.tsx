import { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    Camera, Upload, Download, ShieldCheck, Mail, Phone, Building2, X,
    KeyRound, Clock, LogIn, LogOut, CheckCircle2, AlertCircle
} from 'lucide-react';
import { getAssetUrl } from '../../utils/assetUrl';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter } from '../../components/admin/TablePaginationFooter';

interface LoginHistoryItem {
    id: number;
    action: string;
    module: string;
    details: string;
    created_at: string;
}

interface UserProfile {
    full_name: string;
    email: string;
    phone: string;
    employee_id?: string;
    department?: string;
    role_title?: string;
    profile_pic?: string;
}

const getFullPicUrl = (path?: string) => getAssetUrl(path);

const AdminProfile = () => {
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);

    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        full_name: '',
        email: '',
        phone: '',
        employee_id: '',
        department: '',
        role_title: '',
    });
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Change Password Modal & Login History
    const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
    const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
    const [savingPwd, setSavingPwd] = useState(false);
    const [loginHistory, setLoginHistory] = useState<LoginHistoryItem[]>([]);
    const [historySearch, setHistorySearch] = useState('');
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    useEffect(() => {
        fetchProfile();
        fetchLoginHistory();
    }, []);

    const fetchLoginHistory = async () => {
        try {
            const res = await api.get('/auth/login-history');
            const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            setLoginHistory(list);
        } catch (err) {
            console.error('Login history fetch error:', err);
        }
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (pwdForm.new_password.length < 6) {
            showToast('New password must be at least 6 characters.', 'error');
            return;
        }
        if (pwdForm.new_password !== pwdForm.confirm_password) {
            showToast('New password and confirmation do not match.', 'error');
            return;
        }
        setSavingPwd(true);
        try {
            const res = await api.put('/auth/change-password', {
                current_password: pwdForm.current_password,
                new_password: pwdForm.new_password,
            });
            if (res.data?.success) {
                setIsPasswordModalOpen(false);
                setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
                showToast('Password changed successfully!');
            } else {
                showToast(res.data?.message || 'Failed to update password.', 'error');
            }
        } catch (err: any) {
            showToast(err?.response?.data?.message || 'Failed to change password.', 'error');
        } finally {
            setSavingPwd(false);
        }
    };

    const filteredHistory = loginHistory.filter(
        (h) =>
            !historySearch ||
            h.action?.toLowerCase().includes(historySearch.toLowerCase()) ||
            h.details?.toLowerCase().includes(historySearch.toLowerCase())
    );

    const historyCtrl = useTableControls<LoginHistoryItem>(filteredHistory, {
        initialPageSize: 10,
        initialSortKey: 'created_at',
        initialSortDir: 'desc',
        getSortValue: (h, key) => {
            if (key === 'action') return h.action || '';
            if (key === 'created_at') return h.created_at ? new Date(h.created_at).getTime() : 0;
            return '';
        },
    });

    const fetchProfile = async () => {
        try {
            const res = await api.get('/auth/profile');
            const data = res.data;
            const userData = data.user || data;

            if (userData) {
                const mappedUser: UserProfile = {
                    full_name: userData.full_name || 'Admin User',
                    email: userData.email || '',
                    phone: userData.phone || '',
                    employee_id: userData.student_id || 'ADM-001',
                    department: userData.course || 'IT Department',
                    role_title: userData.year_level || 'System Administrator',
                    profile_pic: userData.profile_pic || undefined,
                };

                setProfile(mappedUser);
                setFormData({
                    full_name: mappedUser.full_name,
                    email: mappedUser.email,
                    phone: mappedUser.phone,
                    employee_id: mappedUser.employee_id || '',
                    department: mappedUser.department || '',
                    role_title: mappedUser.role_title || '',
                });
            }
        } catch (err) {
            console.error('Fetch Error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        try {
            const uploadData = new FormData();
            uploadData.append('full_name', formData.full_name);
            uploadData.append('email', formData.email);
            uploadData.append('phone', formData.phone);
            uploadData.append('student_id', formData.employee_id);
            uploadData.append('course', formData.department);

            if (selectedFile) {
                uploadData.append('profile_pic', selectedFile);
            }

            const res = await api.put('/auth/profile', uploadData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            if (res.data?.success) {
                showToast('Admin profile updated successfully!');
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

    const handleDownloadPic = () => {
        if (!profile?.profile_pic) {
            showToast('No profile picture uploaded yet.', 'error');
            return;
        }
        const imgUrl = getFullPicUrl(profile.profile_pic);
        const link = document.createElement('a');
        link.href = imgUrl;
        link.download = `${profile.full_name.replace(/\s+/g, '_')}_Admin_Pic.jpg`;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-[60vh]">
                <div className="w-9 h-9 border-4 border-teal-500/20 border-t-[#0F766E] rounded-full animate-spin" />
            </div>
        );
    }

    const currentPicUrl = profile?.profile_pic ? getFullPicUrl(profile.profile_pic) : null;

    return (
        <>
            <div className="max-w-6xl mx-auto space-y-6 text-slate-800">
                {/* Executive Page Header Strip */}
                <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-4.5 h-4.5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                    Administrator Profile
                                </h1>
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                    Verified Admin
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Manage coordinator identity, contact details, and digital approval signature
                            </p>
                        </div>
                    </div>
                </div>

                {/* --- HEADER CARD (DORA Crisp White) --- */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-6 md:p-8">
                    <div className="flex flex-col md:flex-row items-center gap-6">
                        <div className="relative group shrink-0">
                            {currentPicUrl ? (
                                <img
                                    src={currentPicUrl}
                                    alt={profile?.full_name}
                                    className="w-24 h-24 md:w-28 md:h-28 rounded-2xl object-cover shadow-sm border-2 border-slate-100"
                                />
                            ) : (
                                <div className="w-24 h-24 md:w-28 md:h-28 rounded-2xl bg-[#0F766E] flex items-center justify-center text-4xl font-bold text-white shadow-sm">
                                    {profile?.full_name?.charAt(0) || 'A'}
                                </div>
                            )}
                            <div className="absolute -bottom-1.5 -right-1.5 bg-emerald-500 w-7 h-7 rounded-xl border-2 border-white flex items-center justify-center text-white shadow-xs">
                                <ShieldCheck className="w-3.5 h-3.5" />
                            </div>
                        </div>

                        <div className="text-center md:text-left space-y-1.5">
                            <div className="flex items-center justify-center md:justify-start gap-2">
                                <span className="h-2 w-2 bg-emerald-500 rounded-full" />
                                <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                                    Verified Admin Account
                                </span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
                                {profile?.full_name}
                            </h1>
                            <p className="text-slate-500 font-medium text-xs">
                                {profile?.role_title} • {profile?.department}
                            </p>
                            <div className="flex flex-wrap justify-center md:justify-start gap-2 pt-1.5">
                                <span className="px-3 py-1 bg-[#F6F8FB] border border-slate-200/80 rounded-lg text-xs font-mono text-slate-600">
                                    ID: #{profile?.employee_id}
                                </span>
                                <span className="px-3 py-1 bg-teal-50 border border-teal-200/80 rounded-lg text-xs font-semibold text-[#0F766E]">
                                    Full Authorization
                                </span>
                            </div>
                        </div>

                        <div className="md:ml-auto flex flex-wrap items-center gap-2.5">
                            {currentPicUrl && (
                                <button
                                    onClick={handleDownloadPic}
                                    className="px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-700 rounded-xl font-semibold text-xs transition-all flex items-center gap-2 cursor-pointer"
                                >
                                    <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                                    <span>Download Pic</span>
                                </button>
                            )}

                            <button
                                onClick={() => setIsPasswordModalOpen(true)}
                                className="px-4 py-2.5 bg-white hover:bg-teal-50 border border-teal-200 text-[#0F766E] rounded-xl font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Change Password</span>
                            </button>

                            <button
                                onClick={() => {
                                    setPreviewUrl(null);
                                    setSelectedFile(null);
                                    setIsEditModalOpen(true);
                                }}
                                className="px-5 py-2.5 ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white rounded-xl font-semibold text-xs transition-all shadow-xs shadow-teal-900/20 cursor-pointer"
                            >
                                Edit Profile Details
                            </button>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-1">
                        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] h-full space-y-4">
                            <h4 className="text-slate-900 font-bold text-sm flex items-center gap-2">
                                <Mail className="w-4 h-4 text-[#0F766E]" /> Contact Details
                            </h4>
                            <div className="space-y-3">
                                <div className="bg-[#F6F8FB] p-3.5 rounded-xl border border-slate-200/70">
                                    <p className="text-[10px] text-slate-400 font-semibold uppercase mb-1">Official Email</p>
                                    <p className="text-slate-800 font-medium text-xs break-all">{profile?.email}</p>
                                </div>
                                <div className="bg-[#F6F8FB] p-3.5 rounded-xl border border-slate-200/70">
                                    <p className="text-[10px] text-slate-400 font-semibold uppercase mb-1 flex items-center gap-1">
                                        <Phone className="w-3 h-3" /> Phone Extension
                                    </p>
                                    <p className="text-slate-800 font-medium text-xs">{profile?.phone || 'Not Configured'}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4">
                        <h4 className="text-slate-900 font-bold text-sm flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#0F766E]" /> System Administrative Scope
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="p-5 bg-[#F6F8FB] rounded-xl border border-slate-200/70 space-y-1">
                                <p className="text-[11px] text-[#0F766E] font-semibold uppercase tracking-wider">Access Privilege</p>
                                <p className="text-xl font-bold text-slate-900">Super Admin</p>
                                <p className="text-xs text-slate-500">Unrestricted system control</p>
                            </div>
                            <div className="p-5 bg-[#F6F8FB] rounded-xl border border-slate-200/70 space-y-1">
                                <p className="text-[11px] text-[#0F766E] font-semibold uppercase tracking-wider">Department</p>
                                <p className="text-xl font-bold text-slate-900">{profile?.department || 'IT Department'}</p>
                                <p className="text-xs text-slate-500">Active administration scope</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Admin Login & Logout Session History */}
                <div className="exec-table-card ml-page-enter">
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="exec-filter-pill exec-filter-pill-active cursor-default">
                                    <Clock className="w-3.5 h-3.5" />
                                    <span>Admin Login &amp; Session History</span>
                                    <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold tabular-nums">
                                        {filteredHistory.length}
                                    </span>
                                </span>
                            </div>
                        }
                        searchValue={historySearch}
                        onSearchChange={setHistorySearch}
                        searchPlaceholder="Filter session logs..."
                    >
                        <table className="exec-table text-left text-xs">
                            <thead>
                                <tr>
                                    <th onClick={() => historyCtrl.toggleSort('action')} className="cursor-pointer select-none hover:text-teal-200">
                                        Event Type <span className="opacity-70 text-[10px]">{historyCtrl.getSortIndicator('action')}</span>
                                    </th>
                                    <th>Session Details</th>
                                    <th onClick={() => historyCtrl.toggleSort('created_at')} className="cursor-pointer select-none hover:text-teal-200">
                                        Date &amp; Time <span className="opacity-70 text-[10px]">{historyCtrl.getSortIndicator('created_at')}</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="text-slate-700">
                                {historyCtrl.paginatedItems.length > 0 ? (
                                    historyCtrl.paginatedItems.map((h) => {
                                        const isLogin = h.action?.toUpperCase() === 'LOGIN';
                                        return (
                                            <tr key={h.id} className="transition-colors">
                                                <td className="py-3 px-4">
                                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                                        isLogin
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : 'bg-slate-100 text-slate-700 border-slate-200'
                                                    }`}>
                                                        {isLogin ? <LogIn className="w-3 h-3" /> : <LogOut className="w-3 h-3" />}
                                                        {h.action}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-slate-600">{h.details || 'Session activity recorded'}</td>
                                                <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                                                    {h.created_at ? new Date(h.created_at).toLocaleString() : '--'}
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={3} className="py-10 text-center text-slate-400 italic">
                                            No recent login or logout history found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </ZoomableTable>
                    <TablePaginationFooter
                        page={historyCtrl.page}
                        totalPages={historyCtrl.totalPages}
                        pageSize={historyCtrl.pageSize}
                        totalItems={historyCtrl.totalItems}
                        startIndex={historyCtrl.startIndex}
                        endIndex={historyCtrl.endIndex}
                        itemLabel="session logs"
                        onPageChange={historyCtrl.setPage}
                        onPageSizeChange={historyCtrl.setPageSize}
                    />
                </div>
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

            {/* Change Password Modal */}
            {isPasswordModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
                        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
                                    <KeyRound className="w-4.5 h-4.5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Change Admin Password</h3>
                                    <p className="text-xs text-slate-500">Keep your coordinator account secure</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsPasswordModalOpen(false)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleChangePassword} className="space-y-3.5 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Current Password *</label>
                                <input
                                    type="password"
                                    required
                                    value={pwdForm.current_password}
                                    onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })}
                                    className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-[#0F766E]"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">New Password * (min 6 chars)</label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    value={pwdForm.new_password}
                                    onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
                                    className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-[#0F766E]"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Confirm New Password *</label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    value={pwdForm.confirm_password}
                                    onChange={(e) => setPwdForm({ ...pwdForm, confirm_password: e.target.value })}
                                    className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-[#0F766E]"
                                />
                            </div>

                            <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsPasswordModalOpen(false)}
                                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingPwd}
                                    className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white font-semibold cursor-pointer disabled:opacity-50"
                                >
                                    {savingPwd ? 'Updating...' : 'Update Password'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* --- EDIT MODAL (Crisp White) --- */}
            {isEditModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
                        <div className="p-6 space-y-5">
                            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                                <h3 className="text-lg font-bold text-slate-900">Update Profile Details</h3>
                                <button
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="w-8 h-8 flex items-center justify-center bg-slate-100 rounded-xl text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <form onSubmit={handleUpdate} className="space-y-4">
                                <div className="space-y-2 text-center border-b border-slate-100 pb-4">
                                    <label className="text-xs font-semibold text-slate-600 block">Admin Profile Photo</label>
                                    <div className="flex items-center justify-center gap-4">
                                        <div className="w-16 h-16 rounded-2xl border border-slate-200 overflow-hidden bg-[#F6F8FB] flex items-center justify-center shrink-0">
                                            {previewUrl ? (
                                                <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                                            ) : currentPicUrl ? (
                                                <img src={currentPicUrl} alt="Current" className="w-full h-full object-cover" />
                                            ) : (
                                                <Camera className="w-6 h-6 text-slate-400" />
                                            )}
                                        </div>
                                        <label className="cursor-pointer bg-[#F6F8FB] hover:bg-slate-100 text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl border border-slate-200 transition-all inline-flex items-center gap-2">
                                            <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                                            <span>Upload Photo</span>
                                            <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                                        </label>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-slate-600">Full Name</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-[#0F766E] outline-none"
                                        value={formData.full_name}
                                        onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-600">Employee ID</label>
                                        <input
                                            type="text"
                                            className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-[#0F766E] outline-none font-mono"
                                            value={formData.employee_id}
                                            onChange={(e) => setFormData({ ...formData, employee_id: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-600">Department</label>
                                        <input
                                            type="text"
                                            className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-[#0F766E] outline-none"
                                            value={formData.department}
                                            onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-slate-600">Official Email</label>
                                    <input
                                        type="email"
                                        required
                                        className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-[#0F766E] outline-none"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-slate-600">Phone Extension</label>
                                    <input
                                        type="text"
                                        className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-[#0F766E] outline-none"
                                        value={formData.phone}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    />
                                </div>

                                <div className="pt-4 flex gap-3 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setIsEditModalOpen(false)}
                                        className="w-1/2 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs hover:bg-slate-200 transition-all cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isSaving}
                                        className="w-1/2 bg-[#0F766E] py-2.5 rounded-xl text-white font-semibold text-xs hover:bg-[#134E4A] disabled:opacity-50 transition-all shadow-xs cursor-pointer"
                                    >
                                        {isSaving ? 'Updating...' : 'Save Profile'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default AdminProfile;
