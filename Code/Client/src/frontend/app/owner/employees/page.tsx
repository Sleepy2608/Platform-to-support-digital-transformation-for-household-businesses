'use client';

import { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Search, Plus, MoreVertical, Lock, LockOpen, KeyRound,
  Trash2, Eye, X, ChevronLeft, ChevronRight,
  Users, RefreshCw, AlertCircle, CheckCircle2, Copy, Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { FeatureGate } from '@/app/components/FeatureGate';
import { useI18n, getStoredLocale } from '@/app/lib/i18n';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────
type EmployeeStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'DEACTIVATED' | 'PENDING_VERIFICATION';

interface Employee {
  id: number;
  username: string;
  email: string | null;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  status: EmployeeStatus;
  position: string | null;
  joinDate: string | null;
  terminationDate: string | null;
  createdAt: string;
}

interface PagedResult {
  content: Employee[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

interface CreateForm {
  username: string;
  password: string;
  fullName: string;
  email: string;
  phone: string;
  position: string;
  joinDate: string;
}

interface ActionMenuState {
  emp: Employee;
  position: { top: number; right: number; openUpward: boolean };
}

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

const STATUS_STYLE: Record<EmployeeStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  INACTIVE: 'bg-amber-50 text-amber-700 border border-amber-200',
  LOCKED: 'bg-red-50 text-red-700 border border-red-200',
  DEACTIVATED: 'bg-slate-100 text-slate-500 border border-slate-200',
  PENDING_VERIFICATION: 'bg-blue-50 text-blue-700 border border-blue-200',
};

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
function getInitials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(-2).join('').toUpperCase();
}

function formatDate(d: string | null, intlLocale: 'vi-VN' | 'en-US') {
  if (!d) return '—';
  return new Date(d).toLocaleDateString(intlLocale);
}

// ─────────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────────
export default function EmployeesPage() {
  const router = useRouter();
  const { tx, intlLocale } = useI18n();
  const statusLabel: Record<EmployeeStatus, string> = {
    ACTIVE: tx('Đang làm việc', 'Active'),
    INACTIVE: tx('Tạm nghỉ', 'On Leave'),
    LOCKED: tx('Bị khóa', 'Locked'),
    DEACTIVATED: tx('Đã nghỉ', 'Deactivated'),
    PENDING_VERIFICATION: tx('Chờ xác thực', 'Pending Verification'),
  };
  const [token, setToken] = useState('');
  const [mounted, setMounted] = useState(false);

  // List state
  const [data, setData] = useState<PagedResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<EmployeeStatus | ''>('');
  const [page, setPage] = useState(0);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState<CreateForm>({
    username: '', password: '', fullName: '', email: '', phone: '', position: '', joinDate: '',
  });
  const [createError, setCreateError] = useState('');

  // Action menu (Portal + Dynamic Position)
  const [actionMenu, setActionMenu] = useState<ActionMenuState | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close floating menu on scroll, resize or Escape key
  useEffect(() => {
    if (!actionMenu) return;
    const closeMenu = () => setActionMenu(null);
    window.addEventListener('scroll', closeMenu, true);
    window.addEventListener('resize', closeMenu);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActionMenu(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [actionMenu]);

  // Reset password modal
  const [resetResult, setResetResult] = useState<{ username: string; temporaryPassword: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // ─── Auth ───
  useEffect(() => {
    const t = localStorage.getItem('accessToken');
    const roles: string[] = JSON.parse(localStorage.getItem('roles') ?? '[]');
    if (!t || !roles.includes('BUSINESS_OWNER')) {
      router.push('/login');
      return;
    }
    setToken(t);
  }, [router]);

  // ─── Fetch employees ───
  const fetchEmployees = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), size: '10' });
      if (keyword.trim()) params.set('keyword', keyword.trim());
      if (statusFilter) params.set('status', statusFilter);

      const res = await fetch(`${API_BASE}/api/owner/employees?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      } else {
        const fallback = getStoredLocale() === 'en' ? 'Failed to load employees' : 'Lỗi tải danh sách nhân viên';
        showToast('error', json.message ?? fallback);
      }
    } catch {
      showToast('error', getStoredLocale() === 'en' ? 'Unable to connect to server' : 'Không thể kết nối đến máy chủ');
    } finally {
      setLoading(false);
    }
  }, [token, page, keyword, statusFilter]);

  useEffect(() => {
    if (token) fetchEmployees();
  }, [fetchEmployees]);

  // ─── Toast helper ───
  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }

  // ─── Action Menu Handler ───
  function handleOpenActionMenu(e: React.MouseEvent<HTMLButtonElement>, emp: Employee) {
    e.stopPropagation();
    if (actionMenu?.emp.id === emp.id) {
      setActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 190;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < menuHeight && rect.top > menuHeight;

    setActionMenu({
      emp,
      position: {
        top: openUpward ? Math.max(8, rect.top - menuHeight - 4) : rect.bottom + 4,
        right: Math.max(8, window.innerWidth - rect.right),
        openUpward,
      },
    });
  }

  // ─── Create Employee ───
  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError('');
    try {
      const body: Record<string, string> = {
        username: createForm.username,
        password: createForm.password,
        fullName: createForm.fullName,
      };
      if (createForm.email) body.email = createForm.email;
      if (createForm.phone) body.phone = createForm.phone;
      if (createForm.position) body.position = createForm.position;
      if (createForm.joinDate) body.joinDate = createForm.joinDate;

      const res = await fetch(`${API_BASE}/api/owner/employees`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (json.success) {
        setShowCreate(false);
        setCreateForm({ username: '', password: '', fullName: '', email: '', phone: '', position: '', joinDate: '' });
        showToast('success', tx('Tạo tài khoản nhân viên thành công!', 'Employee account created successfully!'));
        fetchEmployees();
      } else {
        setCreateError(json.message ?? tx('Tạo thất bại', 'Creation failed'));
      }
    } catch {
      setCreateError(tx('Không thể kết nối đến máy chủ', 'Unable to connect to server'));
    } finally {
      setCreating(false);
    }
  }

  // ─── Lock / Unlock ───
  async function handleLock(id: number, currentStatus: EmployeeStatus) {
    const action = currentStatus === 'LOCKED' ? 'unlock' : 'lock';
    try {
      const res = await fetch(`${API_BASE}/api/owner/employees/${id}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', action === 'lock' ? tx('Đã khóa tài khoản', 'Account locked') : tx('Đã mở khóa tài khoản', 'Account unlocked'));
        fetchEmployees();
      } else {
        showToast('error', json.message ?? tx('Thao tác thất bại', 'Operation failed'));
      }
    } catch {
      showToast('error', tx('Lỗi kết nối', 'Connection error'));
    }
    setActionMenu(null);
  }

  // ─── Reset Password ───
  async function handleResetPassword(id: number) {
    try {
      const res = await fetch(`${API_BASE}/api/owner/employees/${id}/reset-password`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setResetResult(json.data);
      } else {
        showToast('error', json.message ?? tx('Reset thất bại', 'Password reset failed'));
      }
    } catch {
      showToast('error', tx('Lỗi kết nối', 'Connection error'));
    }
    setActionMenu(null);
  }

  // ─── Delete ───
  async function handleDelete(id: number) {
    if (!confirm(tx('Bạn có chắc muốn xóa nhân viên này? Hành động này không thể hoàn tác.', 'Are you sure you want to delete this employee? This action cannot be undone.'))) return;
    try {
      const res = await fetch(`${API_BASE}/api/owner/employees/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', tx('Đã xóa tài khoản nhân viên', 'Employee account deleted'));
        fetchEmployees();
      } else {
        showToast('error', json.message ?? tx('Xóa thất bại', 'Delete failed'));
      }
    } catch {
      showToast('error', tx('Lỗi kết nối', 'Connection error'));
    }
    setActionMenu(null);
  }

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────
  return (
    <>
      {/* Toast - Nổi lên trên cùng, không bị làm mờ bởi FeatureGate */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-5 right-5 z-[99999] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl text-sm font-semibold border pointer-events-auto transition-all ${
              toast.type === 'success'
                ? 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-900/30'
                : 'bg-red-600 text-white border-red-500 shadow-red-900/30'
            }`}
          >
            {toast.type === 'success'
              ? <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-white" />
              : <AlertCircle className="w-5 h-5 flex-shrink-0 text-white" />}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <FeatureGate feature="EMPLOYEE_MANAGEMENT" fallback="locked">
        <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
          <div className="max-w-7xl mx-auto space-y-6">

          {/* Page Title Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
                {tx('Quản lý nhân viên', 'Employee Management')}
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
                {data
                  ? tx(`${data.totalElements} nhân viên trong cửa hàng`, `${data.totalElements} employees in store`)
                  : tx('Quản lý tài khoản, phân quyền và thông tin nhân viên', 'Manage employee accounts, roles, and details')}
              </p>
            </div>
            <div className="flex items-center gap-3 self-start sm:self-auto">
              <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
                {tx('Nhân viên', 'Employees')}
              </span>
              <button
                id="btn-create-employee"
                onClick={() => setShowCreate(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs sm:text-sm font-bold hover:bg-slate-800 transition-colors shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {tx('Thêm nhân viên', 'Add Employee')}
              </button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                id="search-employees"
                type="text"
                placeholder={tx('Tìm kiếm theo tên hoặc username...', 'Search by name or username...')}
                value={keyword}
                onChange={(e) => { setKeyword(e.target.value); setPage(0); }}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition"
              />
            </div>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as EmployeeStatus | ''); setPage(0); }}
              className="px-4 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/10 cursor-pointer"
            >
              <option value="">{tx('Tất cả trạng thái', 'All Statuses')}</option>
              <option value="ACTIVE">{tx('Đang làm việc', 'Active')}</option>
              <option value="INACTIVE">{tx('Tạm nghỉ', 'On Leave')}</option>
              <option value="LOCKED">{tx('Bị khóa', 'Locked')}</option>
              <option value="DEACTIVATED">{tx('Đã nghỉ', 'Deactivated')}</option>
            </select>
            <button
              onClick={fetchEmployees}
              className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
              title={tx('Tải lại', 'Refresh')}
              aria-label={tx('Tải lại', 'Refresh')}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* Table Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="w-7 h-7 text-slate-400 animate-spin" />
          </div>
        ) : !data || data.content.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-400">
            <Users className="w-10 h-10" />
            <p className="font-medium text-sm">
              {keyword || statusFilter ? tx('Không tìm thấy nhân viên phù hợp', 'No matching employees found') : tx('Chưa có nhân viên nào', 'No employees yet')}
            </p>
            {!keyword && !statusFilter && (
              <button
                onClick={() => setShowCreate(true)}
                className="mt-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
              >
                {tx('+ Thêm nhân viên đầu tiên', '+ Add your first employee')}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60">
                  <th className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">{tx('Nhân viên', 'Employee')}</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden md:table-cell">{tx('Liên hệ', 'Contact')}</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">{tx('Chức vụ', 'Position')}</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">{tx('Ngày vào làm', 'Join Date')}</th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">{tx('Trạng thái', 'Status')}</th>
                  <th className="px-4 py-3.5 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/60 transition-colors group">
                    {/* Avatar + Name */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {emp.avatarUrl ? (
                          <img
                            src={emp.avatarUrl}
                            alt={emp.fullName}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200 flex-shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                            {getInitials(emp.fullName)}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900 text-sm">{emp.fullName}</p>
                          <p className="text-slate-400 text-xs">@{emp.username}</p>
                        </div>
                      </div>
                    </td>
                    {/* Contact */}
                    <td className="px-4 py-4 hidden md:table-cell">
                      <p className="text-slate-700 text-xs">{emp.email ?? '—'}</p>
                      <p className="text-slate-400 text-xs">{emp.phone ?? '—'}</p>
                    </td>
                    {/* Position */}
                    <td className="px-4 py-4 hidden lg:table-cell text-slate-600 text-xs">
                      {emp.position ?? '—'}
                    </td>
                    {/* Join Date */}
                    <td className="px-4 py-4 hidden lg:table-cell text-slate-500 text-xs">
                      {formatDate(emp.joinDate, intlLocale)}
                    </td>
                    {/* Status */}
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${STATUS_STYLE[emp.status]}`}>
                        {statusLabel[emp.status]}
                      </span>
                    </td>
                    {/* Actions */}
                    <td className="px-4 py-4 text-right">
                      <button
                        id={`btn-action-${emp.id}`}
                        onClick={(e) => handleOpenActionMenu(e, emp)}
                        className={`p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer ${
                          actionMenu?.emp.id === emp.id
                            ? 'opacity-100 bg-slate-100 text-slate-800 ring-2 ring-slate-900/10'
                            : 'opacity-0 group-hover:opacity-100'
                        }`}
                        title={tx('Thao tác', 'Actions')}
                        aria-label={tx('Thao tác', 'Actions')}
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-4 border-t border-slate-100 bg-slate-50/40">
            <p className="text-xs text-slate-500">
              {tx(`Trang ${data.page + 1} / ${data.totalPages} — ${data.totalElements} nhân viên`, `Page ${data.page + 1} of ${data.totalPages} — ${data.totalElements} employees`)}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(p => p - 1)}
                disabled={data.first}
                aria-label={tx('Trang trước', 'Previous page')}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 disabled:opacity-40 hover:bg-slate-100 transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(p => p + 1)}
                disabled={data.last}
                aria-label={tx('Trang sau', 'Next page')}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 disabled:opacity-40 hover:bg-slate-100 transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── Create Employee Modal ─── */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
            onClick={(e) => e.target === e.currentTarget && setShowCreate(false)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.96, opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-slate-900 text-white rounded-xl">
                    <Plus className="w-4 h-4" />
                  </div>
                  <h2 className="font-bold text-slate-900 text-base">{tx('Thêm nhân viên mới', 'Add New Employee')}</h2>
                </div>
                <button
                  onClick={() => setShowCreate(false)}
                  aria-label={tx('Đóng', 'Close')}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreate} className="p-6 space-y-4">
                {createError && (
                  <div className="flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {createError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Username */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600">
                      {tx('Tên đăng nhập', 'Username')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="create-username"
                      type="text"
                      required
                      value={createForm.username}
                      onChange={(e) => setCreateForm(f => ({ ...f, username: e.target.value }))}
                      placeholder={tx('vd: nhanvien01', 'e.g. staff01')}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition"
                    />
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600">
                      {tx('Mật khẩu', 'Password')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="create-password"
                      type="password"
                      required
                      minLength={8}
                      value={createForm.password}
                      onChange={(e) => setCreateForm(f => ({ ...f, password: e.target.value }))}
                      placeholder={tx('Tối thiểu 8 ký tự', 'At least 8 characters')}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition"
                    />
                  </div>
                </div>

                {/* Full Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">
                    {tx('Họ và tên', 'Full Name')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="create-fullname"
                    type="text"
                    required
                    value={createForm.fullName}
                    onChange={(e) => setCreateForm(f => ({ ...f, fullName: e.target.value }))}
                    placeholder={tx('vd: Nguyễn Văn An', 'e.g. Nguyen Van An')}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Email */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600">Email</label>
                    <input
                      id="create-email"
                      type="email"
                      value={createForm.email}
                      onChange={(e) => setCreateForm(f => ({ ...f, email: e.target.value }))}
                      placeholder="email@example.com"
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition"
                    />
                  </div>

                  {/* Phone */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600">{tx('Số điện thoại', 'Phone Number')}</label>
                    <input
                      id="create-phone"
                      type="tel"
                      value={createForm.phone}
                      onChange={(e) => setCreateForm(f => ({ ...f, phone: e.target.value }))}
                      placeholder="0912345678"
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition"
                    />
                  </div>

                  {/* Position */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600">{tx('Chức vụ', 'Position')}</label>
                    <input
                      id="create-position"
                      type="text"
                      value={createForm.position}
                      onChange={(e) => setCreateForm(f => ({ ...f, position: e.target.value }))}
                      placeholder={tx('vd: Thu ngân, Thủ kho', 'e.g. Cashier, Stock Clerk')}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition"
                    />
                  </div>

                  {/* Join Date */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-600">{tx('Ngày vào làm', 'Join Date')}</label>
                    <input
                      id="create-join-date"
                      type="date"
                      value={createForm.joinDate}
                      onChange={(e) => setCreateForm(f => ({ ...f, joinDate: e.target.value }))}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition text-slate-700"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="flex-1 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    {tx('Hủy', 'Cancel')}
                  </button>
                  <button
                    id="btn-submit-create"
                    type="submit"
                    disabled={creating}
                    className="flex-1 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer flex items-center justify-center gap-2"
                  >
                    {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    {creating ? tx('Đang tạo...', 'Creating...') : tx('Tạo tài khoản', 'Create Account')}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Reset Password Result Modal ─── */}
      <AnimatePresence>
        {resetResult && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6"
            >
              <div className="flex items-center gap-3 mb-5">
                <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900">{tx('Đặt lại mật khẩu thành công', 'Password Reset Successful')}</h2>
                  <p className="text-xs text-slate-500">@{resetResult.username}</p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-5">
                <p className="text-xs text-slate-500 mb-2 font-medium">{tx('Mật khẩu tạm thời', 'Temporary Password')}</p>
                <div className="flex items-center justify-between gap-3">
                  <code className="text-lg font-bold text-slate-900 tracking-widest">
                    {resetResult.temporaryPassword}
                  </code>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(resetResult!.temporaryPassword);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    aria-label={tx('Sao chép mật khẩu', 'Copy password')}
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition cursor-pointer"
                  >
                    {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-5 text-xs text-amber-700">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{tx('Hãy thông báo mật khẩu này trực tiếp cho nhân viên và yêu cầu đổi ngay khi đăng nhập.', 'Share this password directly with the employee and ask them to change it upon signing in.')}</span>
              </div>

              <button
                onClick={() => { setResetResult(null); setCopied(false); }}
                className="w-full py-2.5 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 transition cursor-pointer"
              >
                {tx('Đóng', 'Close')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Floating Action Menu Portal (z-[9999], escapes all table overflows) ─── */}
      {mounted && actionMenu && createPortal(
        <div className="fixed inset-0 z-[9999] pointer-events-auto">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-transparent cursor-default"
            onClick={() => setActionMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setActionMenu(null);
            }}
          />
          <AnimatePresence>
            <motion.div
              key={`menu-${actionMenu.emp.id}`}
              initial={{ opacity: 0, scale: 0.95, y: actionMenu.position.openUpward ? 6 : -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              style={{
                position: 'fixed',
                top: `${actionMenu.position.top}px`,
                right: `${actionMenu.position.right}px`,
              }}
              className="min-w-[220px] w-max rounded-xl border border-slate-200 bg-white py-1.5 shadow-2xl overflow-hidden text-slate-800 z-[10000]"
            >
              <button
                onClick={() => {
                  router.push(`/owner/employees/${actionMenu.emp.id}`);
                  setActionMenu(null);
                }}
                className="flex items-center gap-2.5 w-full px-3.5 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span>{tx('Xem chi tiết', 'View Details')}</span>
              </button>
              <button
                onClick={() => handleLock(actionMenu.emp.id, actionMenu.emp.status)}
                className={`flex items-center gap-2.5 w-full px-3.5 py-2 text-left text-sm font-medium transition cursor-pointer whitespace-nowrap
                  ${actionMenu.emp.status === 'LOCKED'
                    ? 'text-emerald-700 hover:bg-emerald-50'
                    : 'text-amber-700 hover:bg-amber-50'}`}
              >
                {actionMenu.emp.status === 'LOCKED' ? (
                  <>
                    <LockOpen className="w-4 h-4 flex-shrink-0" />
                    <span>{tx('Mở khóa tài khoản', 'Unlock Account')}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 flex-shrink-0" />
                    <span>{tx('Khóa tài khoản', 'Lock Account')}</span>
                  </>
                )}
              </button>
              <button
                onClick={() => handleResetPassword(actionMenu.emp.id)}
                className="flex items-center gap-2.5 w-full px-3.5 py-2 text-left text-sm font-medium text-blue-700 hover:bg-blue-50 transition cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4 flex-shrink-0" />
                <span>{tx('Cấp mật khẩu cho nhân viên', 'Reset Password')}</span>
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                onClick={() => handleDelete(actionMenu.emp.id)}
                className="flex items-center gap-2.5 w-full px-3.5 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50 transition cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 flex-shrink-0" />
                <span>{tx('Xóa nhân viên', 'Delete Employee')}</span>
              </button>
            </motion.div>
          </AnimatePresence>
        </div>,
        document.body
      )}
          </div>
        </div>
      </FeatureGate>
    </>
  );
}
