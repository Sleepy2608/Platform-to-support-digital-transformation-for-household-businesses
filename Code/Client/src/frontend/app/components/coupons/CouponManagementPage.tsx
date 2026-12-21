'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Unlock,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiClient } from '@/app/lib/apiClient';
import { getStoredLocale, useI18n } from '@/app/lib/i18n';

type CouponStatus = 'ACTIVE' | 'DISABLED' | 'DEPLETED' | 'EXPIRED';

interface Coupon {
  id: number;
  keyCode: string;
  maxUses: number;
  usedCount: number;
  discountPercent: number;
  status: CouponStatus;
  statusDescription: string;
  note: string | null;
  expiresAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isUsable: boolean;
}

interface CouponSummary {
  totalKeys: number;
  activeKeys: number;
  depletedKeys: number;
  disabledKeys: number;
  expiredKeys: number;
  totalUsages: number;
}

interface CouponUsage {
  id: number;
  couponId: number;
  keyCode: string;
  userId: number;
  username: string;
  businessId: number;
  packageType: string;
  billingCycle: string;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  usedAt: string;
}

interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export default function CouponManagementPage() {
  const { tx, intlLocale, formatCurrency } = useI18n();
  const [keys, setKeys] = useState<Coupon[]>([]);
  const [summary, setSummary] = useState<CouponSummary | null>(null);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Notice Toast
  const [notice, setNotice] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Create Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [createForm, setCreateForm] = useState<{
    keyCode: string;
    maxUses: string;
    discountPercent: string;
    note: string;
    expiresAt: string;
  }>({
    keyCode: '',
    maxUses: '1',
    discountPercent: '',
    note: '',
    expiresAt: '',
  });

  // Usages Modal State
  const [usageModalOpen, setUsageModalOpen] = useState(false);
  const [selectedKeyForUsage, setSelectedKeyForUsage] = useState<Coupon | null>(null);
  const [usages, setUsages] = useState<CouponUsage[]>([]);
  const [loadingUsages, setLoadingUsages] = useState(false);

  // Delete Confirm Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [keyToDelete, setKeyToDelete] = useState<Coupon | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setNotice({ message, type });
    setTimeout(() => setNotice(null), 3500);
  };

  const loadSummary = useCallback(async () => {
    try {
      const data = await apiClient.get<CouponSummary>('/api/platform/coupons/summary');
      setSummary(data);
    } catch {
      // silently ignore summary fail
    }
  }, []);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (keyword.trim()) params.append('keyword', keyword.trim());
      if (statusFilter) params.append('status', statusFilter);
      params.append('page', String(page));
      params.append('size', '10');

      const data = await apiClient.get<SpringPage<Coupon>>(`/api/platform/coupons?${params.toString()}`);
      setKeys(data.content || []);
      setTotalPages(data.totalPages || 0);
    } catch (err: unknown) {
      showToast(
        err instanceof Error
          ? err.message
          : getStoredLocale() === 'en'
            ? 'Unable to load coupons'
            : 'Không thể tải danh sách mã giảm giá',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [keyword, statusFilter, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadKeys();
  }, [loadKeys]);

  // Hàm sinh mã 20 ký tự (chữ hoa, chữ thường và số) ngẫu nhiên an toàn client-side (CSPRNG)
  const generateRandomAlphanumericKey = (): string => {
    const digits = '0123456789';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const allChars = digits + uppercase + lowercase;

    const codeChars: string[] = new Array(20);
    const randomBytes = new Uint32Array(20);
    if (typeof window !== 'undefined' && window.crypto) {
      window.crypto.getRandomValues(randomBytes);
    } else {
      for (let i = 0; i < 20; i++) {
        randomBytes[i] = Math.floor(Math.random() * 1000000000);
      }
    }

    // Đảm bảo luôn có ít nhất 1 chữ số, 1 chữ hoa và 1 chữ thường
    codeChars[0] = digits[randomBytes[0] % digits.length];
    codeChars[1] = uppercase[randomBytes[1] % uppercase.length];
    codeChars[2] = lowercase[randomBytes[2] % lowercase.length];

    for (let i = 3; i < 20; i++) {
      codeChars[i] = allChars[randomBytes[i] % allChars.length];
    }

    // Fisher-Yates shuffle
    for (let i = codeChars.length - 1; i > 0; i--) {
      const j = randomBytes[i] % (i + 1);
      const temp = codeChars[i];
      codeChars[i] = codeChars[j];
      codeChars[j] = temp;
    }

    return codeChars.join('');
  };

  // Sinh mã 20 ký tự chữ và số ngẫu nhiên cho modal tạo mới (Bỏ qua hoàn toàn cache)
  const fetchRandomCode = async () => {
    setGeneratingCode(true);
    try {
      const res = await apiClient.get<{ keyCode: string }>(
        `/api/platform/coupons/generate-code?_t=${Date.now()}`,
        { skipCache: true }
      );
      if (res && res.keyCode && res.keyCode !== createForm.keyCode) {
        setCreateForm((prev) => ({ ...prev, keyCode: res.keyCode }));
      } else {
        let newKey = generateRandomAlphanumericKey();
        while (newKey === createForm.keyCode) {
          newKey = generateRandomAlphanumericKey();
        }
        setCreateForm((prev) => ({ ...prev, keyCode: newKey }));
      }
    } catch {
      let newKey = generateRandomAlphanumericKey();
      while (newKey === createForm.keyCode) {
        newKey = generateRandomAlphanumericKey();
      }
      setCreateForm((prev) => ({ ...prev, keyCode: newKey }));
    } finally {
      setTimeout(() => {
        setGeneratingCode(false);
      }, 200);
    }
  };

  const openCreateModal = () => {
    const initialKey = generateRandomAlphanumericKey();
    setCreateForm({
      keyCode: initialKey,
      maxUses: '1',
      discountPercent: '',
      note: '',
      expiresAt: '',
    });
    setCreateModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedUses = parseInt(String(createForm.maxUses), 10);
    const finalMaxUses = isNaN(parsedUses) || parsedUses <= 0 ? 1 : parsedUses;

    setActionLoading(true);
    try {
      await apiClient.post('/api/platform/coupons', {
        keyCode: createForm.keyCode.trim(),
        maxUses: finalMaxUses,
        discountPercent: Number(createForm.discountPercent),
        note: createForm.note.trim() || null,
        expiresAt: createForm.expiresAt ? createForm.expiresAt : null,
      });

      setCreateModalOpen(false);
      showToast(tx('Tạo mã giảm giá mới thành công!', 'Coupon created successfully!'));
      void loadSummary();
      void loadKeys();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tx('Tạo mã giảm giá thất bại', 'Failed to create coupon'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (key: Coupon) => {
    const newStatus: CouponStatus = key.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    setActionLoading(true);
    try {
      await apiClient.put(`/api/platform/coupons/${key.id}/status`, { status: newStatus });
      showToast(
        newStatus === 'ACTIVE'
          ? tx(`Đã kích hoạt mã ${key.keyCode}`, `Activated coupon ${key.keyCode}`)
          : tx(`Đã tạm khóa mã ${key.keyCode}`, `Disabled coupon ${key.keyCode}`)
      );
      void loadSummary();
      void loadKeys();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tx('Không thể cập nhật trạng thái', 'Unable to update status'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!keyToDelete) return;
    setActionLoading(true);
    try {
      await apiClient.delete(`/api/platform/coupons/${keyToDelete.id}`);
      setDeleteModalOpen(false);
      setKeyToDelete(null);
      showToast(tx('Đã xóa mã giảm giá thành công', 'Coupon deleted successfully'));
      void loadSummary();
      void loadKeys();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tx('Không thể xóa mã giảm giá', 'Unable to delete coupon'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const openUsagesModal = async (key: Coupon) => {
    setSelectedKeyForUsage(key);
    setUsageModalOpen(true);
    setLoadingUsages(true);
    try {
      const data = await apiClient.get<CouponUsage[]>(`/api/platform/coupons/${key.id}/usages`);
      setUsages(data || []);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tx('Không thể tải lịch sử sử dụng', 'Unable to load usage history'), 'error');
    } finally {
      setLoadingUsages(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(text);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return tx('Không thời hạn', 'No expiration');
    try {
      return new Date(dateStr).toLocaleString(intlLocale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const getStatusBadge = (status: CouponStatus) => {
    switch (status) {
      case 'ACTIVE':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {tx('Đang hoạt động', 'Active')}
          </span>
        );
      case 'DEPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-700/50 text-zinc-300 border border-zinc-600">
            {tx('Hết lượt dùng', 'Depleted')}
          </span>
        );
      case 'DISABLED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            {tx('Tạm khóa', 'Disabled')}
          </span>
        );
      case 'EXPIRED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            {tx('Đã hết hạn', 'Expired')}
          </span>
        );
    }
  };

  return (
    <div className="space-y-8 select-none">
      {/* Toast Notification */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-6 right-6 z-50 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border text-sm font-semibold ${
              notice.type === 'success'
                ? 'bg-zinc-900 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-900 border-rose-500/40 text-rose-300'
            }`}
          >
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            )}
            <span>{notice.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">{tx('Quản lý mã giảm giá', 'Coupon Management')}</h1>
          </div>
          <p className="text-sm text-zinc-400 mt-1">
            {tx(
              'Tạo mã giảm giá gói dịch vụ và theo dõi lịch sử sử dụng.',
              'Create subscription discount coupons and track redemption history.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-zinc-950 hover:bg-zinc-200 active:scale-95 font-bold text-sm rounded-xl transition shadow-lg shadow-white/5 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{tx('Tạo mã giảm giá mới', 'Create New Coupon')}</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{tx('Tổng số Key', 'Total Coupons')}</span>
          <div className="text-2xl font-black text-white mt-1.5">{summary?.totalKeys ?? 0}</div>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
          <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">{tx('Đang hoạt động', 'Active')}</span>
          <div className="text-2xl font-black text-emerald-400 mt-1.5">{summary?.activeKeys ?? 0}</div>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{tx('Đã hết lượt dùng', 'Depleted')}</span>
          <div className="text-2xl font-black text-zinc-300 mt-1.5">{summary?.depletedKeys ?? 0}</div>
        </div>

        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-5">
          <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">{tx('Tổng lượt đã dùng', 'Total Redemptions')}</span>
          <div className="text-2xl font-black text-amber-400 mt-1.5">{summary?.totalUsages ?? 0}</div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex flex-1 w-full sm:max-w-md items-center gap-2 px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(0);
            }}
            placeholder={tx('Tìm theo mã 20 ký tự hoặc ghi chú...', 'Search by 20-char code or note...')}
            className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
          />
          {keyword && (
            <button type="button" onClick={() => setKeyword('')} className="p-0.5 text-zinc-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            className="px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 text-zinc-200 text-sm rounded-xl outline-none focus:border-zinc-600 transition"
          >
            <option value="">{tx('Tất cả trạng thái', 'All statuses')}</option>
            <option value="ACTIVE">{tx('Đang hoạt động', 'Active')}</option>
            <option value="DISABLED">{tx('Tạm khóa', 'Disabled')}</option>
            <option value="DEPLETED">{tx('Hết lượt dùng', 'Depleted')}</option>
            <option value="EXPIRED">{tx('Đã hết hạn', 'Expired')}</option>
          </select>

          <button
            type="button"
            onClick={() => {
              void loadSummary();
              void loadKeys();
            }}
            disabled={loading}
            className="p-2.5 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition cursor-pointer"
            title={tx('Làm mới', 'Refresh')}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-zinc-300">
            <thead className="bg-zinc-900 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400 font-bold">
              <tr>
                <th className="px-6 py-4">{tx('Mã giảm giá', 'Coupon Code')}</th>
                <th className="px-6 py-4">{tx('Lượt dùng', 'Usage')}</th>
                <th className="px-6 py-4">{tx('Ưu đãi', 'Discount')}</th>
                <th className="px-6 py-4">{tx('Trạng thái', 'Status')}</th>
                <th className="px-6 py-4">{tx('Ghi chú & Thời hạn', 'Note & Expiration')}</th>
                <th className="px-6 py-4">{tx('Ngày tạo', 'Created')}</th>
                <th className="px-6 py-4 text-right">{tx('Thao tác', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {loading && keys.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-zinc-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-zinc-400" />
                    <span>{tx('Đang tải danh sách mã giảm giá...', 'Loading coupons...')}</span>
                  </td>
                </tr>
              ) : keys.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-zinc-500">
                    <KeyRound className="w-8 h-8 mx-auto mb-2 text-zinc-600 opacity-60" />
                    <p className="font-semibold text-zinc-400">{tx('Chưa có mã giảm giá nào', 'No coupons yet')}</p>
                    <p className="text-xs text-zinc-600 mt-1">
                      {tx('Bấm "Tạo mã giảm giá mới" để phát hành mã đầu tiên.', 'Click "Create New Coupon" to issue your first coupon.')}
                    </p>
                  </td>
                </tr>
              ) : (
                keys.map((key) => {
                  const usageRatio = key.maxUses > 0 ? (key.usedCount / key.maxUses) * 100 : 0;
                  return (
                    <tr key={key.id} className="hover:bg-zinc-800/30 transition-colors">
                      {/* Key Code */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-white tracking-wider bg-zinc-800 px-2.5 py-1 rounded-lg border border-zinc-700">
                            {key.keyCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(key.keyCode)}
                            className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
                            title={tx('Sao chép mã', 'Copy code')}
                          >
                            {copiedKey === key.keyCode ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Usage */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-200">
                            <span>{key.usedCount}</span>
                            <span className="text-zinc-500">/</span>
                            <span className="text-zinc-400">{key.maxUses} {tx('lượt', 'uses')}</span>
                          </div>
                          <div className="w-24 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                usageRatio >= 100 ? 'bg-zinc-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(usageRatio, 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Discount */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          <Tag className="w-3 h-3" />
                          {tx(`Giảm ${key.discountPercent}%`, `${key.discountPercent}% off`)}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap">{getStatusBadge(key.status)}</td>

                      {/* Note & Expires */}
                      <td className="px-6 py-4">
                        <div className="max-w-xs space-y-0.5">
                          <p className="text-xs font-medium text-zinc-300 truncate">{key.note || tx('Không có ghi chú', 'No note')}</p>
                          <p className="text-[11px] text-zinc-500 flex items-center gap-1">
                            <Clock className="w-3 h-3 shrink-0" />
                            {formatDateTime(key.expiresAt)}
                          </p>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs">
                        <div>{formatDateTime(key.createdAt)}</div>
                        <div className="text-zinc-500">{key.createdBy}</div>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openUsagesModal(key)}
                            className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition cursor-pointer"
                            title={tx('Xem lịch sử sử dụng', 'View usage history')}
                          >
                            <History className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(key)}
                            disabled={actionLoading}
                            className={`p-2 rounded-lg transition cursor-pointer ${
                              key.status === 'ACTIVE'
                                ? 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/30'
                                : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
                            }`}
                            title={key.status === 'ACTIVE' ? tx('Tạm khóa key này', 'Disable this coupon') : tx('Kích hoạt lại', 'Re-enable')}
                          >
                            {key.status === 'ACTIVE' ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setKeyToDelete(key);
                              setDeleteModalOpen(true);
                            }}
                            disabled={actionLoading}
                            className="p-2 text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 rounded-lg transition cursor-pointer"
                            title={tx('Xóa key', 'Delete coupon')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
            <span>{tx('Trang', 'Page')} {page + 1} / {totalPages}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(p - 1, 0))}
                disabled={page === 0}
                className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg disabled:opacity-40"
              >
                {tx('Trước', 'Prev')}
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(p + 1, totalPages - 1))}
                disabled={page >= totalPages - 1}
                className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg disabled:opacity-40"
              >
                {tx('Sau', 'Next')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Tạo Key mới */}
      <AnimatePresence>
        {createModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h3 className="font-extrabold text-white text-base">{tx('Tạo mã giảm giá mới', 'Create New Coupon')}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="p-6 space-y-5">
                {/* 20 Digit Code */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                      {tx('Mã giảm giá (20 ký tự chữ và số)', 'Coupon Code (20 alphanumeric chars)')}
                    </label>
                    <button
                      type="button"
                      onClick={fetchRandomCode}
                      title={tx('Đổi sang mã 20 ký tự khác', 'Generate another 20-char code')}
                      className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 font-semibold cursor-pointer active:scale-95 transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${generatingCode ? 'animate-spin' : ''}`} />
                      <span>{tx('Đổi mã khác', 'Regenerate')}</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      maxLength={20}
                      value={createForm.keyCode}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          keyCode: e.target.value.replace(/[^a-zA-Z0-9]/g, ''),
                        })
                      }
                      placeholder="8k2N9f7X1m4Q5Z8p3R9t"
                      className="w-full font-mono text-base font-bold tracking-widest px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-xl text-white outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/20 transition"
                      required
                    />
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {tx(
                      'Hệ thống tự động sinh 20 ký tự ngẫu nhiên an toàn. Bạn cũng có thể tự chỉnh sửa nếu muốn.',
                      'Automatically generates a secure 20-character code. You can also edit it manually.'
                    )}
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="coupon-discount" className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    {tx('Phần trăm giảm giá', 'Discount Percentage')}
                  </label>
                  <input
                    id="coupon-discount"
                    type="number"
                    min={1}
                    max={100}
                    step={1}
                    required
                    value={createForm.discountPercent}
                    onChange={(e) => setCreateForm({ ...createForm, discountPercent: e.target.value })}
                    className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white outline-none focus:border-amber-500 transition text-sm"
                  />
                </div>

                {/* Max Uses */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    {tx('Số lần sử dụng tối đa', 'Maximum Uses')}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={createForm.maxUses}
                    onChange={(e) => {
                      let val = e.target.value.replace(/[^0-9]/g, '');
                      if (val.length > 1 && val.startsWith('0')) {
                        val = val.replace(/^0+/, '');
                      }
                      setCreateForm({ ...createForm, maxUses: val });
                    }}
                    onBlur={() => {
                      const num = parseInt(createForm.maxUses, 10);
                      if (isNaN(num) || num <= 0) {
                        setCreateForm((prev) => ({ ...prev, maxUses: '1' }));
                      }
                    }}
                    placeholder="1"
                    className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white outline-none focus:border-amber-500 transition text-sm"
                  />
                  <div className="flex gap-2">
                    {[1, 5, 10, 50, 100].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setCreateForm({ ...createForm, maxUses: String(num) })}
                        className={`px-3 py-1 text-xs font-bold rounded-lg border transition ${
                          createForm.maxUses === String(num)
                            ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                            : 'bg-zinc-800/60 border-zinc-700 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {num} {tx('lần', num === 1 ? 'use' : 'uses')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Note */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    {tx('Ghi chú / Mục đích sử dụng (Tùy chọn)', 'Note / Purpose (Optional)')}
                  </label>
                  <input
                    type="text"
                    maxLength={255}
                    value={createForm.note}
                    onChange={(e) => setCreateForm({ ...createForm, note: e.target.value })}
                    placeholder={tx(
                      'Ví dụ: Cấp cho Hộ kinh doanh Anh Minh thử nghiệm gói VIP',
                      'e.g. Issued to Anh Minh Store for VIP plan trial'
                    )}
                    className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white outline-none focus:border-amber-500 transition text-sm placeholder:text-zinc-600"
                  />
                </div>

                {/* Expiry Date */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    {tx('Thời hạn sử dụng (Tùy chọn)', 'Expiration Date (Optional)')}
                  </label>
                  <input
                    type="datetime-local"
                    value={createForm.expiresAt}
                    onChange={(e) => setCreateForm({ ...createForm, expiresAt: e.target.value })}
                    className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-white outline-none focus:border-amber-500 transition text-sm"
                  />
                  <p className="text-[11px] text-zinc-500">{tx('Để trống nếu không có thời hạn hết hiệu lực.', 'Leave blank for no expiration date.')}</p>
                </div>

                {/* Submit button */}
                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-semibold rounded-xl transition"
                  >
                    {tx('Hủy', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="px-5 py-2.5 bg-white hover:bg-zinc-200 active:scale-95 text-zinc-950 text-sm font-bold rounded-xl transition shadow-lg flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{actionLoading ? tx('Đang tạo...', 'Creating...') : tx('Tạo mã giảm giá', 'Create Coupon')}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Lịch sử Sử dụng */}
      <AnimatePresence>
        {usageModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-5 border-b border-zinc-800 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-white text-base flex items-center gap-2">
                    <History className="w-5 h-5 text-amber-400" />
                    {tx('Lịch sử sử dụng mã giảm giá', 'Coupon Usage History')}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {tx('Mã khóa:', 'Coupon code:')} <span className="font-mono text-white font-bold">{selectedKeyForUsage?.keyCode}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUsageModalOpen(false)}
                  className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 max-h-[60vh] overflow-y-auto">
                {loadingUsages ? (
                  <div className="py-12 text-center text-zinc-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-zinc-400" />
                    <span>{tx('Đang tải nhật ký sử dụng...', 'Loading usage history...')}</span>
                  </div>
                ) : usages.length === 0 ? (
                  <div className="py-12 text-center text-zinc-500">
                    <Clock className="w-8 h-8 mx-auto mb-2 text-zinc-600 opacity-60" />
                    <p className="font-semibold text-zinc-400">{tx('Chưa có ai sử dụng mã key này', 'No one has redeemed this coupon yet')}</p>
                    <p className="text-xs text-zinc-600 mt-1">
                      {tx(
                        'Khi có người dùng nhập mã này khi thanh toán, lịch sử sẽ xuất hiện tại đây.',
                        'Redemptions will appear here once users apply this code at checkout.'
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {usages.map((u) => (
                      <div
                        key={u.id}
                        className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-sm">{u.username}</span>
                            <span className="text-[10px] bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded font-mono">
                              {tx('HKD', 'Biz')} #{u.businessId}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-zinc-400 mt-1">
                            <span>{tx('Gói:', 'Plan:')} <strong className="text-amber-400">{u.packageType}</strong></span>
                            <span>•</span>
                            <span>{u.billingCycle === 'YEARLY' ? tx('Theo năm', 'Yearly') : tx('Theo tháng', 'Monthly')}</span>
                            <span>•</span>
                            <span>{tx('Đã giảm', 'Saved')} <strong className="text-emerald-400">{formatCurrency(u.discountAmount)}</strong></span>
                          </div>
                        </div>

                        <div className="text-right text-xs text-zinc-500">
                          <p>{formatDateTime(u.usedAt)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Xóa Key */}
      <AnimatePresence>
        {deleteModalOpen && keyToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-4"
            >
              <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-white text-lg">{tx('Xác nhận xóa mã giảm giá', 'Confirm Coupon Deletion')}</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  {tx('Bạn có chắc chắn muốn xóa mã khóa', 'Are you sure you want to delete coupon')}{' '}
                  <span className="font-mono font-bold text-white">{keyToDelete.keyCode}</span>?{' '}
                  {tx(
                    'Lưu ý: Nếu key đã có lượt sử dụng thực tế, hệ thống sẽ ngăn chặn việc xóa để đảm bảo toàn vẹn dữ liệu kế toán.',
                    'Note: Coupons with existing redemptions cannot be deleted to preserve accounting integrity.'
                  )}
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold rounded-xl transition"
                >
                  {tx('Hủy', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>{tx('Xóa vĩnh viễn', 'Delete Permanently')}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
