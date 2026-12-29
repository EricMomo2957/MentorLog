import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { 
    Plus, Trash2, RefreshCcw, Copy, 
    CheckCircle2, Clock, Hash, Download, 
    User, AlertCircle, Layers
} from 'lucide-react';
import { KpiCard } from '../../components/ui/DashboardWidgets';
import { ZoomableTable } from '../../components/admin/ZoomableTable';
import { exportToCSV } from '../../utils/exportCsv';
import { useTableControls } from '../../utils/useTableControls';
import { TablePaginationFooter, BulkActionBar } from '../../components/admin/TablePaginationFooter';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { TableSkeleton, EmptyState } from '../../components/ui/UiFeedback';

interface AdminCode {
    id: number;
    code: string;
    is_used: boolean;
    created_at: string;
    created_by_name?: string;
}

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
    if (!name) return 'RT';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
};

const AdminCode = () => {
    const confirm = useConfirm();
    const [codes, setCodes] = useState<AdminCode[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState<string>('All');
    const [selectedCodes, setSelectedCodes] = useState<number[]>([]);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3200);
    };

    const fetchCodes = useCallback(async () => {
        setLoading(true);
        setError(''); 
        try {
            const response = await api.get('/admin/admin-codes');
            const codeData = Array.isArray(response.data) ? response.data : (response.data?.data || []);
            setCodes(codeData);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to fetch reference codes.');
        } finally {
            setLoading(false);
        }
    }, []);

    const handleGenerate = async (count = 1) => {
        setLoading(true);
        try {
            await api.post('/admin/admin-codes', { count });
            showToast(count > 1 ? `Generated ${count} new reference codes!` : 'Generated new reference code!');
            fetchCodes();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to generate code.');
            setLoading(false);
        }
    };

    const handleDelete = async (id: number) => {
        const ok = await confirm({
            title: 'Revoke Reference Code?',
            message: 'Permanently revoke and delete this admin registration code? It will no longer work for sign-up.',
            confirmLabel: 'Revoke Code',
        });
        if (!ok) return;
        try {
            await api.delete(`/admin/admin-codes/${id}`);
            showToast('Reference code revoked.');
            fetchCodes();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to delete code.');
        }
    };

    const handleBulkRevoke = async () => {
        if (!selectedCodes.length) return;
        const ok = await confirm({
            title: `Revoke ${selectedCodes.length} Reference Code(s)?`,
            message: `This will permanently revoke and delete ${selectedCodes.length} selected admin registration code(s).`,
            confirmLabel: `Revoke ${selectedCodes.length} Code(s)`,
        });
        if (!ok) return;
        try {
            await Promise.all(selectedCodes.map(id => api.delete(`/admin/admin-codes/${id}`)));
            setSelectedCodes([]);
            showToast(`Revoked ${selectedCodes.length} reference code(s).`);
            fetchCodes();
        } catch {
            showToast('Some codes failed to revoke.', 'error');
        }
    };

    const handleExportCSV = (subset?: AdminCode[]) => {
        const list = subset || filteredCodes;
        if (!list.length) {
            showToast('No codes to export.', 'error');
            return;
        }
        const rows = list.map(c => ({
            ID: c.id,
            Code: c.code,
            'Created By': c.created_by_name || 'System Admin',
            'Created Date': c.created_at ? new Date(c.created_at).toLocaleDateString() : '',
            Status: c.is_used ? 'Voided / Used' : 'Valid Active',
        }));
        exportToCSV(`admin_reference_codes_${new Date().toISOString().split('T')[0]}`, rows);
        showToast(`Exported ${rows.length} reference code(s) to CSV.`);
    };

    const copyToClipboard = (code: string, id: number) => {
        navigator.clipboard.writeText(code);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    useEffect(() => {
        fetchCodes();
    }, [fetchCodes]);

    const getStatusBadge = (isUsed: boolean) => {
        if (isUsed) {
            return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-full"><Clock className="w-3 h-3 text-slate-400" /> Voided / Used</span>;
        }
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full"><CheckCircle2 className="w-3 h-3 text-emerald-600" /> Valid Active</span>;
    };

    const filteredCodes = codes.filter(c => {
        const matchesSearch = c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (c.created_by_name && c.created_by_name.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesStatus = filterStatus === 'All' || 
            (filterStatus === 'Valid' && !c.is_used) || 
            (filterStatus === 'Voided' && c.is_used);
        return matchesSearch && matchesStatus;
    });

    const tableCtrl = useTableControls<AdminCode>(filteredCodes, {
        initialPageSize: 10,
        initialSortKey: 'created_at',
        initialSortDir: 'desc',
        getSortValue: (c, key) => {
            if (key === 'code') return c.code;
            if (key === 'created_by_name') return c.created_by_name || 'System Admin';
            if (key === 'created_at') return c.created_at ? new Date(c.created_at).getTime() : 0;
            if (key === 'is_used') return c.is_used ? 1 : 0;
            return '';
        },
    });

    const toggleSelectAll = () => {
        if (selectedCodes.length === filteredCodes.length) {
            setSelectedCodes([]);
        } else {
            setSelectedCodes(filteredCodes.map(c => c.id));
        }
    };

    const toggleSelectCode = (id: number) => {
        if (selectedCodes.includes(id)) {
            setSelectedCodes(prev => prev.filter(item => item !== id));
        } else {
            setSelectedCodes(prev => [...prev, id]);
        }
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* Executive Page Header Strip */}
            <div className="ml-page-enter exec-header-bar flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#0F766E] flex items-center justify-center shrink-0">
                        <Hash className="w-4.5 h-4.5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-[19px] font-bold text-slate-900 tracking-tight leading-tight">
                                Admin Reference Codes
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[#0F766E] text-[10px] font-extrabold uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                                Access Keys
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Generate and manage secure single-use registration codes for admin onboardings
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button 
                        onClick={() => handleExportCSV()} 
                        className="bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                        title="Export Codes to CSV"
                    >
                        <Download className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span>Export CSV</span>
                    </button>

                    <button 
                        onClick={() => handleGenerate(5)}
                        disabled={loading}
                        className="bg-white border border-teal-200 hover:bg-teal-50 text-[#0F766E] text-xs font-semibold px-3.5 py-2 rounded-full shadow-2xs transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Bulk +5</span>
                    </button>

                    <button 
                        onClick={() => handleGenerate(1)}
                        disabled={loading}
                        className="ml-btn-press bg-[#0F766E] hover:bg-[#134E4A] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xs shadow-teal-900/15 transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{loading ? 'Generating...' : 'Generate New Code'}</span>
                    </button>
                </div>
            </div>

            {/* 3 DORA-Style KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <KpiCard
                    title="Total Codes"
                    value={codes.length}
                    trendText="Generated"
                    trendSubtext="single-use admin keys"
                    trendTone="blue"
                    active={filterStatus === 'All'}
                    onClick={() => setFilterStatus('All')}
                />
                <KpiCard
                    title="Available Codes"
                    value={codes.filter(c => !c.is_used).length}
                    trendText="Ready to use"
                    trendSubtext="valid registration tokens"
                    trendTone="positive"
                    active={filterStatus === 'Valid'}
                    onClick={() => setFilterStatus(filterStatus === 'Valid' ? 'All' : 'Valid')}
                />
                <KpiCard
                    title="Used / Voided"
                    value={codes.filter(c => c.is_used).length}
                    trendText="Redeemed"
                    trendSubtext="consumed tokens"
                    trendTone="neutral"
                    active={filterStatus === 'Voided'}
                    onClick={() => setFilterStatus(filterStatus === 'Voided' ? 'All' : 'Voided')}
                />
            </div>

            {error && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-center gap-2.5 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4" /> {error}
                </div>
            )}

            {/* Executive Table Container */}
            <div className="exec-table-card ml-page-enter">
                <BulkActionBar
                    selectedCount={selectedCodes.length}
                    itemLabel="code(s)"
                    onClear={() => setSelectedCodes([])}
                    actions={[
                        {
                            label: 'Export Selected CSV',
                            onClick: () => handleExportCSV(filteredCodes.filter(c => selectedCodes.includes(c.id))),
                            tone: 'neutral',
                        },
                        { label: 'Revoke Selected', onClick: handleBulkRevoke, tone: 'danger' },
                    ]}
                />
                {loading && codes.length === 0 ? (
                    <TableSkeleton rows={5} cols={5} />
                ) : (
                    <ZoomableTable
                        toolbarLeft={
                            <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                    { key: 'All', label: 'All Codes', count: codes.length },
                                    {
                                        key: 'Valid',
                                        label: 'Valid Active',
                                        count: codes.filter((c) => !c.is_used).length,
                                    },
                                    {
                                        key: 'Voided',
                                        label: 'Voided / Used',
                                        count: codes.filter((c) => c.is_used).length,
                                    },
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

                                <button
                                    type="button"
                                    onClick={fetchCodes}
                                    disabled={loading}
                                    className="exec-filter-pill"
                                >
                                    <RefreshCcw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                                    <span>Refresh</span>
                                </button>
                            </div>
                        }
                        searchValue={searchTerm}
                        onSearchChange={setSearchTerm}
                        searchPlaceholder="Search code or creator..."
                    >
                        {filteredCodes.length === 0 ? (
                            <EmptyState
                                title="No reference codes found"
                                description="Generate single or batch Admin Reference Codes above to onboard new coordinators."
                            />
                        ) : (
                        <table className="exec-table text-left">
                            <thead>
                                <tr>
                                    <th className="w-10 text-center">
                                        <input 
                                            type="checkbox"
                                            checked={selectedCodes.length === filteredCodes.length && filteredCodes.length > 0}
                                            onChange={toggleSelectAll}
                                            className="rounded border-teal-400/50 accent-teal-400 cursor-pointer"
                                        />
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('code')} className="cursor-pointer select-none hover:text-teal-200">
                                        Secure Reference Code <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('code')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('created_by_name')} className="cursor-pointer select-none hover:text-teal-200">
                                        Created By <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('created_by_name')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('created_at')} className="cursor-pointer select-none hover:text-teal-200">
                                        Created Date <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('created_at')}</span>
                                    </th>
                                    <th onClick={() => tableCtrl.toggleSort('is_used')} className="cursor-pointer select-none hover:text-teal-200">
                                        Code Status <span className="opacity-70 text-[10px]">{tableCtrl.getSortIndicator('is_used')}</span>
                                    </th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-xs text-slate-700">
                                {tableCtrl.paginatedItems.map((item) => {
                                    const avatarStyle = getAvatarStyle(item.id);
                                    const initials = getInitials(item.created_by_name);
                                    const isChecked = selectedCodes.includes(item.id);

                                    return (
                                        <tr key={item.id} className={`transition-colors ${isChecked ? 'bg-teal-50/50' : ''}`}>
                                            <td className="py-3.5 px-4 text-center">
                                                <input 
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelectCode(item.id)}
                                                    className="rounded border-slate-300 accent-teal-700 cursor-pointer"
                                                />
                                            </td>

                                            {/* Code & Copy Button */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-2">
                                                    <Hash className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                                                    <span className="font-mono font-bold text-slate-900 tracking-wider text-sm">
                                                        {item.code}
                                                    </span>
                                                    <button 
                                                        onClick={() => copyToClipboard(item.code, item.id)}
                                                        className={`p-1 rounded transition-all ${copiedId === item.id ? 'bg-emerald-50 text-emerald-600 font-bold' : 'text-slate-400 hover:text-[#0F766E] hover:bg-slate-100'}`}
                                                        title="Copy Code"
                                                    >
                                                        {copiedId === item.id ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                                    </button>
                                                </div>
                                            </td>

                                            {/* Created By Column with Pastel Initial Avatar */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-2.5">
                                                    <div className={`w-7 h-7 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${avatarStyle}`}>
                                                        {initials}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                                                        <User className="w-3 h-3 text-slate-400" />
                                                        <span>{item.created_by_name || 'System Admin'}</span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Created At */}
                                            <td className="py-3.5 px-4 font-mono text-slate-600">
                                                {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </td>

                                            {/* Status */}
                                            <td className="py-3.5 px-4">
                                                {getStatusBadge(item.is_used)}
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3.5 px-4 text-right">
                                                <button 
                                                    onClick={() => handleDelete(item.id)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all"
                                                    title="Revoke Code"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </td>
                                        </tr>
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
                    itemLabel="reference codes"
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
        </div>
    );
};

export default AdminCode;