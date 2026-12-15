import { useState, useEffect } from 'react';
import api from '../../services/api';
import { Camera, Upload, Download, ShieldCheck, Mail, Phone, Building2, X } from 'lucide-react';

interface UserProfile {
    full_name: string;
    email: string;
    phone: string;
    employee_id?: string;
    department?: string;
    role_title?: string;
    profile_pic?: string;
}

const getFullPicUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    return `http://localhost:5000${path}`;
};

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

    useEffect(() => {
        fetchProfile();
    }, []);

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
                alert('Admin profile updated successfully!');
                setIsEditModalOpen(false);
                setSelectedFile(null);
                setPreviewUrl(null);
                window.dispatchEvent(new Event('profileUpdated'));
                await fetchProfile();
            } else {
                alert(res.data?.message || 'Update failed.');
            }
        } catch (err) {
            console.error('Update Error:', err);
            alert('Failed to update profile.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDownloadPic = () => {
        if (!profile?.profile_pic) {
            alert('No profile picture uploaded yet.');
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
                <div className="w-9 h-9 border-4 border-blue-500/20 border-t-[#2563EB] rounded-full animate-spin" />
            </div>
        );
    }

    const currentPicUrl = profile?.profile_pic ? getFullPicUrl(profile.profile_pic) : null;

    return (
        <>
            <div className="max-w-6xl mx-auto space-y-6 text-slate-800">
                {/* Executive Page Header Strip */}
                <div className="exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                                <div className="w-24 h-24 md:w-28 md:h-28 rounded-2xl bg-[#2563EB] flex items-center justify-center text-4xl font-bold text-white shadow-sm">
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
                                <span className="px-3 py-1 bg-[#EBF3FF] border border-blue-100 rounded-lg text-xs font-semibold text-[#2563EB]">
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
                                    <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                                    <span>Download Pic</span>
                                </button>
                            )}

                            <button
                                onClick={() => {
                                    setPreviewUrl(null);
                                    setSelectedFile(null);
                                    setIsEditModalOpen(true);
                                }}
                                className="px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl font-semibold text-xs transition-all shadow-xs shadow-blue-600/20 cursor-pointer"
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
                                <Mail className="w-4 h-4 text-[#2563EB]" /> Contact Details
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
                            <Building2 className="w-4 h-4 text-[#2563EB]" /> System Administrative Scope
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="p-5 bg-[#F6F8FB] rounded-xl border border-slate-200/70 space-y-1">
                                <p className="text-[11px] text-[#2563EB] font-semibold uppercase tracking-wider">Access Privilege</p>
                                <p className="text-xl font-bold text-slate-900">Super Admin</p>
                                <p className="text-xs text-slate-500">Unrestricted system control</p>
                            </div>
                            <div className="p-5 bg-[#F6F8FB] rounded-xl border border-slate-200/70 space-y-1">
                                <p className="text-[11px] text-[#2563EB] font-semibold uppercase tracking-wider">Department</p>
                                <p className="text-xl font-bold text-slate-900">{profile?.department || 'IT Department'}</p>
                                <p className="text-xs text-slate-500">Active administration scope</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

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
                                        className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                                        value={formData.full_name}
                                        onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-600">Employee ID</label>
                                        <input
                                            type="text"
                                            className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none font-mono"
                                            value={formData.employee_id}
                                            onChange={(e) => setFormData({ ...formData, employee_id: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-600">Department</label>
                                        <input
                                            type="text"
                                            className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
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
                                        className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-slate-600">Phone Extension</label>
                                    <input
                                        type="text"
                                        className="w-full bg-[#F6F8FB] border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-blue-500 outline-none"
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
                                        className="w-1/2 bg-[#2563EB] py-2.5 rounded-xl text-white font-semibold text-xs hover:bg-[#1D4ED8] disabled:opacity-50 transition-all shadow-xs cursor-pointer"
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
