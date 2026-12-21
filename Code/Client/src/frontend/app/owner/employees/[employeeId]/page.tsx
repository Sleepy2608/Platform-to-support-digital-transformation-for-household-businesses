'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowLeft, Save, Loader2, AlertCircle, CheckCircle2,
  UserCircle, Briefcase, Calendar, Phone, Mail,
  KeyRound, Lock, LockOpen, Trash2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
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
  dateOfBirth: string | null;
  gender: string | null;
  address: string | null;
  nationalId: string | null;
  createdAt: string;
  updatedAt: string;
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
export default function EmployeeDetailPage() {
  const router = useRouter();
  const params = useParams();
  const employeeId = params?.employeeId as string;
  const { tx, intlLocale } = useI18n();
  const statusLabel: Record<EmployeeStatus, string> = {
    ACTIVE: tx('Đang làm việc', 'Active'),
    INACTIVE: tx('Tạm nghỉ', 'On Leave'),
    LOCKED: tx('Bị khóa', 'Locked'),
    DEACTIVATED: tx('Đã nghỉ', 'Deactivated'),
    PENDING_VERIFICATION: tx('Chờ xác thực', 'Pending Verification'),
  };

  const [token, setToken] = useState('');
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Reset password modal
  const [resetResult, setResetResult] = useState<{ username: string; temporaryPassword: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Edit form state (only Owner-editable fields)
  const [form, setForm] = useState({
    fullName: '',
    position: '',
    status: '' as EmployeeStatus | '',
    joinDate: '',
    terminationDate: '',
  });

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

  // ─── Fetch Employee ───
  useEffect(() => {
    if (!token || !employeeId) return;
    setLoading(true);
    fetch(`${API_BASE}/api/owner/employees/${employeeId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          const emp: Employee = json.data;
          setEmployee(emp);
          setForm({
            fullName: emp.fullName ?? '',
            position: emp.position ?? '',
            status: emp.status,
            joinDate: emp.joinDate ?? '',
            terminationDate: emp.terminationDate ?? '',
          });
        } else {
          const fallback = getStoredLocale() === 'en' ? 'Employee not found' : 'Không tìm thấy nhân viên';
          showToast('error', json.message ?? fallback);
        }
      })
      .catch(() => showToast('error', getStoredLocale() === 'en' ? 'Connection error' : 'Lỗi kết nối'))
      .finally(() => setLoading(false));
  }, [token, employeeId]);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }

  // ─── Save ───
  async function handleSave() {
    if (!token || !employeeId) return;
    setSaving(true);
    try {
      const body: Record<string, string> = { fullName: form.fullName };
      if (form.position !== undefined) body.position = form.position;
      if (form.status) body.status = form.status;
      if (form.joinDate) body.joinDate = form.joinDate;
      if (form.terminationDate) body.terminationDate = form.terminationDate;

      const res = await fetch(`${API_BASE}/api/owner/employees/${employeeId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (json.success) {
        setEmployee(json.data);
        showToast('success', tx('Đã cập nhật thông tin nhân viên', 'Employee details updated'));
      } else {
        showToast('error', json.message ?? tx('Cập nhật thất bại', 'Update failed'));
      }
    } catch {
      showToast('error', tx('Lỗi kết nối', 'Connection error'));
    } finally {
      setSaving(false);
    }
  }

  // ─── Lock/Unlock ───
  async function handleLock() {
    if (!employee) return;
    const action = employee.status === 'LOCKED' ? 'unlock' : 'lock';
    try {
      const res = await fetch(`${API_BASE}/api/owner/employees/${employeeId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setEmployee(json.data);
        setForm(f => ({ ...f, status: json.data.status }));
        showToast('success', action === 'lock' ? tx('Đã khóa tài khoản', 'Account locked') : tx('Đã mở khóa tài khoản', 'Account unlocked'));
      } else {
        showToast('error', json.message ?? tx('Thao tác thất bại', 'Operation failed'));
      }
    } catch {
      showToast('error', tx('Lỗi kết nối', 'Connection error'));
    }
  }

  // ─── Reset Password ───
  async function handleResetPassword() {
    try {
      const res = await fetch(`${API_BASE}/api/owner/employees/${employeeId}/reset-password`, {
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
  }

  // ─── Delete ───
  async function handleDelete() {
    if (!confirm(tx('Bạn có chắc muốn xóa nhân viên này? Hành động này không thể hoàn tác.', 'Are you sure you want to delete this employee? This action cannot be undone.'))) return;
    try {
      const res = await fetch(`${API_BASE}/api/owner/employees/${employeeId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', tx('Đã xóa nhân viên', 'Employee deleted'));
        setTimeout(() => router.push('/owner/employees'), 1200);
      } else {
        showToast('error', json.message ?? tx('Xóa thất bại', 'Delete failed'));
      }
    } catch {
      showToast('error', tx('Lỗi kết nối', 'Connection error'));
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-slate-400 animate-spin" />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-400">
        <AlertCircle className="w-10 h-10" />
        <p>{tx('Không tìm thấy nhân viên', 'Employee not found')}</p>
        <button onClick={() => router.back()} className="text-slate-900 font-semibold text-sm hover:underline">
          {tx('← Quay lại', '← Back')}
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Toast */}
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

        {/* Page Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/owner/employees')}
              className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
              title={tx('Quay lại danh sách', 'Back to list')}
              aria-label={tx('Quay lại danh sách', 'Back to list')}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
                {employee.fullName}
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
                @{employee.username} {employee.position && `· ${employee.position}`}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700 mr-1">
              {tx('Nhân viên', 'Employee')}
            </span>
            <button
              onClick={handleLock}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer shadow-2xs
                ${employee.status === 'LOCKED'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'}`}
            >
              {employee.status === 'LOCKED'
                ? <><LockOpen className="w-4 h-4" /> {tx('Mở khóa', 'Unlock')}</>
                : <><Lock className="w-4 h-4" /> {tx('Khóa tài khoản', 'Lock Account')}</>}
            </button>
            <button
              onClick={handleResetPassword}
              className="flex items-center gap-2 px-3.5 py-2 bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-xs sm:text-sm font-bold hover:bg-blue-100 transition cursor-pointer shadow-2xs"
            >
              <KeyRound className="w-4 h-4" /> {tx('Cấp mật khẩu', 'Reset Password')}
            </button>
            <button
              onClick={handleDelete}
              className="flex items-center gap-2 px-3.5 py-2 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs sm:text-sm font-bold hover:bg-red-100 transition cursor-pointer shadow-2xs"
            >
              <Trash2 className="w-4 h-4" /> {tx('Xóa', 'Delete')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Avatar + Read-only Info */}
          <div className="space-y-5">
            {/* Avatar Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 flex flex-col items-center gap-4">
            {employee.avatarUrl ? (
              <img
                src={employee.avatarUrl}
                alt={employee.fullName}
                className="w-24 h-24 rounded-full object-cover border-2 border-slate-200 shadow-sm"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-white flex items-center justify-center text-2xl font-bold shadow-sm">
                {getInitials(employee.fullName)}
              </div>
            )}
            <div className="text-center">
              <p className="font-bold text-slate-900">{employee.fullName}</p>
              <p className="text-slate-500 text-xs">@{employee.username}</p>
              <span className={`inline-flex items-center mt-2 px-3 py-1 rounded-full text-xs font-semibold ${STATUS_STYLE[employee.status]}`}>
                {statusLabel[employee.status]}
              </span>
            </div>
          </div>

          {/* Read-only info */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">{tx('Thông tin hệ thống', 'System Info')}</h3>
            <InfoRow icon={<Mail className="w-4 h-4" />} label="Email" value={employee.email ?? '—'} />
            <InfoRow icon={<Phone className="w-4 h-4" />} label={tx('Điện thoại', 'Phone')} value={employee.phone ?? '—'} />
            <InfoRow icon={<UserCircle className="w-4 h-4" />} label={tx('Ngày sinh', 'Date of Birth')} value={formatDate(employee.dateOfBirth, intlLocale)} />
            <InfoRow icon={<Calendar className="w-4 h-4" />} label={tx('Ngày tạo', 'Created Date')} value={formatDate(employee.createdAt, intlLocale)} />
            <InfoRow icon={<Calendar className="w-4 h-4" />} label={tx('Cập nhật lần cuối', 'Last Updated')} value={formatDate(employee.updatedAt, intlLocale)} />
          </div>
        </div>

        {/* Right: Editable Fields */}
        <div className="lg:col-span-2 space-y-5">
          {/* Owner-editable fields */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
            <div className="flex items-center gap-2 mb-5">
              <Briefcase className="w-4 h-4 text-slate-500" />
              <h2 className="font-bold text-slate-900">{tx('Thông tin công việc', 'Employment Details')}</h2>
              <span className="text-xs text-slate-400 font-normal ml-1">{tx('— Owner có thể chỉnh sửa', '— Editable by owner')}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Full Name */}
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">{tx('Họ và tên', 'Full Name')}</label>
                <input
                  id="detail-fullname"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm(f => ({ ...f, fullName: e.target.value }))}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition"
                />
              </div>

              {/* Position */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">{tx('Chức vụ', 'Position')}</label>
                <input
                  id="detail-position"
                  type="text"
                  value={form.position}
                  onChange={(e) => setForm(f => ({ ...f, position: e.target.value }))}
                  placeholder={tx('vd: Thu ngân, Thủ kho', 'e.g. Cashier, Stock Clerk')}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition"
                />
              </div>

              {/* Status */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">{tx('Trạng thái', 'Status')}</label>
                <select
                  id="detail-status"
                  value={form.status}
                  onChange={(e) => setForm(f => ({ ...f, status: e.target.value as EmployeeStatus }))}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition text-slate-700 cursor-pointer"
                >
                  <option value="ACTIVE">{tx('Đang làm việc', 'Active')}</option>
                  <option value="INACTIVE">{tx('Tạm nghỉ', 'On Leave')}</option>
                </select>
              </div>

              {/* Join Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">{tx('Ngày vào làm', 'Join Date')}</label>
                <input
                  id="detail-join-date"
                  type="date"
                  value={form.joinDate}
                  onChange={(e) => setForm(f => ({ ...f, joinDate: e.target.value }))}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition text-slate-700"
                />
              </div>

              {/* Termination Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">{tx('Ngày nghỉ việc', 'Termination Date')}</label>
                <input
                  id="detail-termination-date"
                  type="date"
                  value={form.terminationDate}
                  onChange={(e) => setForm(f => ({ ...f, terminationDate: e.target.value }))}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 transition text-slate-700"
                />
              </div>
            </div>

            <div className="flex justify-end mt-6">
              <button
                id="btn-save-employee"
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? tx('Đang lưu...', 'Saving...') : tx('Lưu thay đổi', 'Save Changes')}
              </button>
            </div>
          </div>

          {/* Read-only Employee profile (Employee self-managed) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
            <div className="flex items-center gap-2 mb-4">
              <UserCircle className="w-4 h-4 text-slate-500" />
              <h2 className="font-bold text-slate-900">{tx('Hồ sơ cá nhân', 'Personal Profile')}</h2>
              <span className="text-xs text-slate-400 font-normal ml-1">{tx('— Nhân viên tự cập nhật', '— Self-managed by employee')}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ReadOnlyField label={tx('CCCD/CMND', 'National ID')} value={employee.nationalId ?? '—'} />
              <ReadOnlyField label={tx('Giới tính', 'Gender')} value={
                employee.gender === 'MALE' ? tx('Nam', 'Male') : employee.gender === 'FEMALE' ? tx('Nữ', 'Female') : employee.gender ?? '—'
              } />
              <ReadOnlyField label={tx('Ngày sinh', 'Date of Birth')} value={formatDate(employee.dateOfBirth, intlLocale)} />
              <ReadOnlyField label={tx('Địa chỉ', 'Address')} value={employee.address ?? '—'} />
            </div>
          </div>
        </div>
      </div>

      {/* Reset Password Modal */}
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
                  <h2 className="font-bold text-slate-900">{tx('Mật khẩu đã được đặt lại', 'Password Reset')}</h2>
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
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition cursor-pointer"
                  >
                    {copied
                      ? <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      : <span className="text-xs font-semibold">{tx('Sao chép', 'Copy')}</span>}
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
        </div>
      </div>
    );
  }

// ─────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────
function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="text-slate-400 mt-0.5 flex-shrink-0">{icon}</span>
      <div>
        <p className="text-xs text-slate-400 font-medium">{label}</p>
        <p className="text-sm text-slate-700 font-medium">{value}</p>
      </div>
    </div>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="text-sm text-slate-700 px-3.5 py-2.5 bg-slate-50 border border-slate-100 rounded-xl">{value}</p>
    </div>
  );
}
