'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Lock, LogOut, MessageSquare, Search, Settings, Shield, Store, Unlock, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { clearAuth, getAccessToken } from '../lib/apiClient';
import { useI18n, getStoredLocale } from '../lib/i18n';

type UserStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING_VERIFICATION' | 'LOCKED' | 'DEACTIVATED';

interface BusinessOwner {
  id: number;
  username: string;
  fullName: string;
  email: string;
  phone?: string;
  status: UserStatus;
  businessId?: number | null;
}

export default function ManagerDashboard() {
  const router = useRouter();
  const { t, tx } = useI18n();
  const [owners, setOwners] = useState<BusinessOwner[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadOwners = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('http://localhost:8080/api/manager/business-owners', {
        headers: { Authorization: `Bearer ${getAccessToken()}` },
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(
          result.message ||
            (getStoredLocale() === 'en'
              ? 'Unable to load business owners'
              : 'Không thể tải danh sách chủ hộ kinh doanh'),
        );
      }
      setOwners(Array.isArray(result.data) ? result.data : []);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : getStoredLocale() === 'en'
            ? 'Unable to connect to server'
            : 'Không thể kết nối máy chủ',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void loadOwners(), 0);
    return () => window.clearTimeout(initialLoad);
  }, []);

  const filteredOwners = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return owners;
    return owners.filter((owner) =>
      [owner.fullName, owner.username, owner.email, owner.phone ?? ''].some((value) =>
        value.toLowerCase().includes(keyword)
      )
    );
  }, [owners, search]);

  const updateStatus = async (owner: BusinessOwner) => {
    const status: UserStatus = owner.status === 'LOCKED' ? 'ACTIVE' : 'LOCKED';
    setUpdatingId(owner.id);
    setError('');
    try {
      const response = await fetch(`http://localhost:8080/api/manager/business-owners/${owner.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAccessToken()}` },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || tx('Không thể cập nhật trạng thái', 'Unable to update status'));
      setOwners((current) => current.map((item) => (item.id === owner.id ? result.data : item)));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : tx('Không thể cập nhật trạng thái', 'Unable to update status'));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 font-sans antialiased">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-slate-900 p-2 text-white shadow-xs">
              <Shield className="h-5 w-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">MANAGER</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/manager/settings"
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs"
            >
              <Settings className="h-4 w-4" />
              {t('manager.settings')}
            </Link>
            <button
              onClick={() => {
                clearAuth();
                router.push('/login');
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              {t('common.logout')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-sm">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {tx('Quản lý Chủ hộ kinh doanh', 'Business Owner Management')}
              </h1>
              <p className="mt-1 text-sm text-slate-500 font-medium">
                {tx('Theo dõi, khóa hoặc mở khóa tài khoản chủ hộ kinh doanh.', 'Monitor, lock, or unlock business owner accounts.')}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 w-full lg:w-auto">
            <Link
              href="/manager/feedback"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-800 whitespace-nowrap shadow-xs transition-colors hover:bg-slate-50"
            >
              <MessageSquare className="h-4 w-4 shrink-0" /> <span className="truncate">{tx('Quản lý hỗ trợ', 'Support Management')}</span>
            </Link>
            <Link
              id="manager-analytics-link"
              href="/manager/analytics"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-800 whitespace-nowrap shadow-xs transition-colors hover:bg-slate-50"
            >
              <span className="truncate">{tx('Thống kê nền tảng', 'Platform Analytics')}</span>
            </Link>
            <Link
              href="/manager/coupons"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-800 whitespace-nowrap shadow-xs transition-colors hover:bg-slate-50"
            >
              <span className="truncate">{tx('Quản lý mã giảm giá', 'Coupon Management')}</span>
            </Link>
            <Link
              id="manager-invoice-history-link"
              href="/manager/invoices"
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-white whitespace-nowrap shadow-xs transition-colors hover:bg-slate-800"
            >
              <span className="truncate">{tx('Xem lịch sử hóa đơn', 'Invoice History')}</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Stat label={tx('Tổng chủ hộ', 'Total Owners')} value={owners.length} />
          <Stat
            label={tx('Đang hoạt động', 'Active')}
            value={owners.filter((owner) => owner.status === 'ACTIVE').length}
            color="text-emerald-700"
          />
          <Stat
            label={tx('Đã khóa', 'Locked')}
            value={owners.filter((owner) => owner.status === 'LOCKED').length}
            color="text-red-700"
          />
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <Search className="h-5 w-5 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tx('Tìm theo tên, tên đăng nhập, email hoặc số điện thoại...', 'Search by name, username, email, or phone...')}
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 font-medium"
          />
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 shadow-xs">
            {error}
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {loading ? (
            <div className="p-12 text-center text-slate-500 font-medium">{tx('Đang tải danh sách chủ hộ...', 'Loading business owners...')}</div>
          ) : filteredOwners.length === 0 ? (
            <div className="p-12 text-center text-slate-500 font-medium">{tx('Chưa có chủ hộ kinh doanh phù hợp.', 'No matching business owners found.')}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold">
                  <tr>
                    <th className="p-4">{tx('Chủ hộ', 'Owner')}</th>
                    <th className="p-4">{tx('Liên hệ', 'Contact')}</th>
                    <th className="p-4">{tx('Cửa hàng', 'Store')}</th>
                    <th className="p-4">{tx('Trạng thái', 'Status')}</th>
                    <th className="p-4 text-right">{tx('Thao tác', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOwners.map((owner) => (
                    <tr key={owner.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white font-bold shadow-xs">
                            {owner.fullName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{owner.fullName}</p>
                            <p className="font-mono text-xs text-slate-500">@{owner.username}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-slate-700">
                        <p className="font-medium">{owner.email}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{owner.phone || '—'}</p>
                      </td>
                      <td className="p-4 text-slate-600">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Store className="h-3.5 w-3.5 text-slate-400" />
                          {owner.businessId ? `ID #${owner.businessId}` : tx('Chưa tạo hồ sơ', 'No profile yet')}
                        </span>
                      </td>
                      <td className="p-4">
                        <StatusBadge status={owner.status} />
                      </td>
                      <td className="p-4 text-right">
                        <button
                          disabled={updatingId === owner.id}
                          onClick={() => void updateStatus(owner)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-2xs transition-colors disabled:opacity-50 cursor-pointer ${
                            owner.status === 'LOCKED'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                          }`}
                        >
                          {owner.status === 'LOCKED' ? (
                            <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-red-600" />
                          )}
                          {updatingId === owner.id
                            ? tx('Đang cập nhật...', 'Updating...')
                            : owner.status === 'LOCKED'
                            ? tx('Mở khóa', 'Unlock')
                            : tx('Khóa tài khoản', 'Lock Account')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function Stat({ label, value, color = 'text-slate-900' }: { label: string; value: number; color?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-2 text-3xl font-extrabold tracking-tight ${color}`}>{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: UserStatus }) {
  const { tx } = useI18n();
  const statusLabel: Record<UserStatus, string> = {
    ACTIVE: tx('Đang hoạt động', 'Active'),
    INACTIVE: tx('Không hoạt động', 'Inactive'),
    PENDING_VERIFICATION: tx('Chờ xác thực', 'Pending Verification'),
    LOCKED: tx('Đã khóa', 'Locked'),
    DEACTIVATED: tx('Đã hủy', 'Deactivated'),
  };
  const style =
    status === 'ACTIVE'
      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      : status === 'LOCKED'
      ? 'bg-red-50 text-red-700 border border-red-200'
      : 'bg-slate-100 text-slate-600 border border-slate-200';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-2xs ${style}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${status === 'ACTIVE' ? 'bg-emerald-600' : status === 'LOCKED' ? 'bg-red-600' : 'bg-slate-400'}`} />
      {statusLabel[status]}
    </span>
  );
}
