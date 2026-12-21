'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Search, UserCircle, ChevronLeft, ChevronRight, RefreshCw, Phone, UserPlus,
  AlertCircle, Loader2, X, Pencil, Eye, Power, Mail, MapPin, FileText
} from 'lucide-react';
import Link from 'next/link';
import { apiClient } from '@/app/lib/apiClient';
import { useI18n, getStoredLocale } from '@/app/lib/i18n';

interface CustomerListItem {
  id: number;
  customerCode: string;
  customerName: string;
  phone: string | null;
  email: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  debtBalance: number;
}

interface CustomerDetail extends CustomerListItem {
  address: string | null;
  note: string | null;
}

interface PagedResult {
  content: CustomerListItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export default function OwnerCustomerDirectoryPage() {
  const { tx, intlLocale } = useI18n();
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [customers, setCustomers] = useState<CustomerListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerDetail | null>(null);
  const [editLoadingId, setEditLoadingId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const search = useCallback(async (q: string, s: string, pageNumber: number) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(pageNumber), size: '20' });
      if (q.trim()) params.set('keyword', q.trim());
      if (s) params.set('status', s);
      const data = await apiClient.get<PagedResult>(`/api/customers?${params}`);
      setCustomers(data.content);
      setTotalElements(data.totalElements);
      setTotalPages(data.totalPages);
    } catch (err) {
      const fallback = getStoredLocale() === 'en' ? 'Unable to load customer list' : 'Không thể tải danh sách khách hàng';
      setError(err instanceof Error ? err.message : fallback);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void search(keyword, status, page), 300);
    return () => clearTimeout(timer);
  }, [keyword, status, page, search]);

  const handleOpenEdit = async (customerId: number) => {
    setEditLoadingId(customerId);
    setError('');
    try {
      const detail = await apiClient.get<CustomerDetail>(`/api/customers/${customerId}`);
      setEditingCustomer(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể tải thông tin khách hàng', 'Unable to load customer details'));
    } finally {
      setEditLoadingId(null);
    }
  };

  const handleToggleStatus = async (customer: CustomerListItem) => {
    const nextStatus = customer.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (nextStatus === 'INACTIVE' && customer.debtBalance > 0) {
      setError(
        tx(
          `Không thể vô hiệu hóa khách hàng "${customer.customerName}" vì còn nợ ${formatVnd(customer.debtBalance, intlLocale)}`,
          `Cannot deactivate "${customer.customerName}" because they still owe ${formatVnd(customer.debtBalance, intlLocale)}`
        )
      );
      return;
    }
    const confirmMsg = nextStatus === 'INACTIVE'
      ? tx(`Xác nhận vô hiệu hóa khách hàng "${customer.customerName}"?`, `Deactivate customer "${customer.customerName}"?`)
      : tx(`Xác nhận kích hoạt lại khách hàng "${customer.customerName}"?`, `Reactivate customer "${customer.customerName}"?`);
    if (!window.confirm(confirmMsg)) return;

    setTogglingId(customer.id);
    setError('');
    try {
      await apiClient.patch(`/api/customers/${customer.id}/status`, {
        status: nextStatus,
      });
      await search(keyword, status, page);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể cập nhật trạng thái', 'Unable to update status'));
    } finally {
      setTogglingId(null);
    }
  };

  const handleEditSuccess = () => {
    setEditingCustomer(null);
    void search(keyword, status, page);
  };

  return (
    <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Page Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
              {tx('Quản lý Khách hàng', 'Customer Management')}
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
              {totalElements
                ? tx(`${totalElements} khách hàng trong cửa hàng`, `${totalElements} customers in store`)
                : tx('Tra cứu, thêm mới và chỉnh sửa thông tin khách hàng.', 'Search, add, and manage customer records.')}
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
              {tx('Khách hàng', 'Customers')}
            </span>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs sm:text-sm font-bold hover:bg-slate-800 transition-colors shadow-xs cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {tx('Thêm khách hàng', 'Add Customer')}
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => { setKeyword(e.target.value); setPage(0); }}
              placeholder={tx('Tìm kiếm theo tên, SĐT hoặc mã KH...', 'Search by name, phone, or customer code...')}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition"
            />
          </div>
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(0); }}
            className="px-4 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/10 cursor-pointer min-w-[170px]"
          >
            <option value="">{tx('Tất cả trạng thái', 'All Statuses')}</option>
            <option value="ACTIVE">{tx('Hoạt động', 'Active')}</option>
            <option value="INACTIVE">{tx('Vô hiệu hóa', 'Inactive')}</option>
          </select>
          <button
            type="button"
            onClick={() => void search(keyword, status, page)}
            className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
            title={tx('Tải lại', 'Refresh')}
            aria-label={tx('Tải lại', 'Refresh')}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Table Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
          {loading ? (
            <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500 font-medium">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" /> {tx('Đang tải...', 'Loading...')}
            </div>
          ) : customers.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-3 text-slate-400">
              <UserCircle className="h-10 w-10 opacity-40" />
              <p className="font-semibold text-sm">
                {keyword || status ? tx('Không tìm thấy khách hàng phù hợp', 'No matching customers found') : tx('Chưa có khách hàng nào', 'No customers yet')}
              </p>
              {!keyword && !status && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="mt-1 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
                >
                  {tx('+ Thêm khách hàng đầu tiên', '+ Add your first customer')}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">{tx('Mã KH', 'Code')}</th>
                    <th className="px-5 py-3.5">{tx('Họ và tên', 'Full Name')}</th>
                    <th className="px-5 py-3.5">{tx('Số điện thoại', 'Phone')}</th>
                    <th className="px-5 py-3.5">{tx('Email', 'Email')}</th>
                    <th className="px-5 py-3.5">{tx('Dư nợ', 'Debt Balance')}</th>
                    <th className="px-5 py-3.5">{tx('Trạng thái', 'Status')}</th>
                    <th className="px-5 py-3.5 text-right">{tx('Thao tác', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/60 transition-colors group">
                      <td className="px-5 py-4">
                        <span className="rounded bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700">
                          {c.customerCode}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-white font-bold text-xs">
                            {c.customerName.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-bold text-slate-900">{c.customerName}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {c.phone ? (
                          <span className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-slate-400" />
                            {c.phone}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {c.email ? (
                          <span className="flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-slate-400" />
                            <span className="truncate max-w-[180px] inline-block">{c.email}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`font-bold ${c.debtBalance > 0 ? 'text-amber-700' : 'text-slate-500'}`}>
                          {formatVnd(c.debtBalance, intlLocale)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                            c.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border border-slate-200'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${c.status === 'ACTIVE' ? 'bg-emerald-600' : 'bg-slate-400'}`} />
                          {c.status === 'ACTIVE' ? tx('Hoạt động', 'Active') : tx('Vô hiệu hóa', 'Inactive')}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/owner/customers/${c.id}/purchase-history`}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                            title={tx('Xem lịch sử giao dịch', 'View transaction history')}
                            aria-label={tx('Xem lịch sử giao dịch', 'View transaction history')}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            disabled={editLoadingId === c.id}
                            onClick={() => void handleOpenEdit(c.id)}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200 transition-colors cursor-pointer"
                            title={tx('Chỉnh sửa', 'Edit')}
                            aria-label={tx('Chỉnh sửa', 'Edit')}
                          >
                            {editLoadingId === c.id
                              ? <Loader2 className="h-4 w-4 animate-spin" />
                              : <Pencil className="h-4 w-4" />}
                          </button>
                          <button
                            type="button"
                            disabled={togglingId === c.id}
                            onClick={() => void handleToggleStatus(c)}
                            className={`inline-flex items-center justify-center rounded-lg border p-2 transition-colors cursor-pointer disabled:opacity-50 ${
                              c.status === 'ACTIVE'
                                ? 'border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-700 hover:border-red-200'
                                : 'border-slate-200 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
                            }`}
                            title={c.status === 'ACTIVE' ? tx('Vô hiệu hóa', 'Deactivate') : tx('Kích hoạt lại', 'Reactivate')}
                            aria-label={c.status === 'ACTIVE' ? tx('Vô hiệu hóa', 'Deactivate') : tx('Kích hoạt lại', 'Reactivate')}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-sm shadow-2xs">
            <span className="font-semibold text-slate-500">
              {tx(`Trang ${page + 1} / ${totalPages}`, `Page ${page + 1} of ${totalPages}`)}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 0 || loading}
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> {tx('Trước', 'Prev')}
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages || loading}
                onClick={() => setPage((current) => current + 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
              >
                {tx('Sau', 'Next')} <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Customer Modal */}
      {showAddModal && (
        <AddCustomerModal
          onClose={() => setShowAddModal(false)}
          onSuccess={() => {
            setShowAddModal(false);
            void search(keyword, status, page);
          }}
        />
      )}

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <EditCustomerModal
          key={editingCustomer.id}
          customer={editingCustomer}
          onClose={() => setEditingCustomer(null)}
          onSuccess={handleEditSuccess}
        />
      )}
    </div>
  );
}

function formatVnd(value: number, intlLocale: 'vi-VN' | 'en-US') {
  return `${Number(value || 0).toLocaleString(intlLocale)} ₫`;
}

interface AddCustomerModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

function AddCustomerModal({ onClose, onSuccess }: AddCustomerModalProps) {
  const { tx } = useI18n();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(tx('Vui lòng nhập tên khách hàng', 'Please enter customer name'));
      return;
    }

    setLoading(true);
    setError('');
    try {
      await apiClient.post('/api/customers', {
        customerName: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        note: note.trim() || undefined,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể tạo khách hàng', 'Unable to create customer'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700">
              <UserPlus className="h-4 w-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">{tx('Thêm khách hàng mới', 'Add New Customer')}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label={tx('Đóng', 'Close')} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <CustomerFormFields
            name={name} setName={setName}
            phone={phone} setPhone={setPhone}
            email={email} setEmail={setEmail}
            address={address} setAddress={setAddress}
            note={note} setNote={setNote}
          />

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors">
              {tx('Hủy', 'Cancel')}
            </button>
            <button type="submit" disabled={loading} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? tx('Đang tạo...', 'Creating...') : tx('Tạo khách hàng', 'Create Customer')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface EditCustomerModalProps {
  customer: CustomerDetail;
  onClose: () => void;
  onSuccess: () => void;
}

function EditCustomerModal({ customer, onClose, onSuccess }: EditCustomerModalProps) {
  const { tx } = useI18n();
  const [name, setName] = useState(customer.customerName);
  const [phone, setPhone] = useState(customer.phone ?? '');
  const [email, setEmail] = useState(customer.email ?? '');
  const [address, setAddress] = useState(customer.address ?? '');
  const [note, setNote] = useState(customer.note ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(tx('Vui lòng nhập tên khách hàng', 'Please enter customer name'));
      return;
    }

    setLoading(true);
    setError('');
    try {
      await apiClient.put(`/api/customers/${customer.id}`, {
        customerName: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        note: note.trim() || null,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể cập nhật khách hàng', 'Unable to update customer'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-bold text-slate-900 text-base">{tx('Chỉnh sửa khách hàng', 'Edit Customer')}</h3>
          <button type="button" onClick={onClose} aria-label={tx('Đóng', 'Close')} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <CustomerFormFields
            name={name} setName={setName}
            phone={phone} setPhone={setPhone}
            email={email} setEmail={setEmail}
            address={address} setAddress={setAddress}
            note={note} setNote={setNote}
          />

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors">
              {tx('Hủy', 'Cancel')}
            </button>
            <button type="submit" disabled={loading} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? tx('Đang cập nhật...', 'Updating...') : tx('Cập nhật', 'Update')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface FormFieldsProps {
  name: string; setName: (v: string) => void;
  phone: string; setPhone: (v: string) => void;
  email: string; setEmail: (v: string) => void;
  address: string; setAddress: (v: string) => void;
  note: string; setNote: (v: string) => void;
}

function CustomerFormFields({ name, setName, phone, setPhone, email, setEmail, address, setAddress, note, setNote }: FormFieldsProps) {
  const { tx } = useI18n();
  return (
    <>
      <label className="block">
        <span className="mb-1 block text-xs font-bold text-slate-700">
          {tx('Họ và tên', 'Full Name')} <span className="text-red-500">*</span>
        </span>
        <div className="relative">
          <UserCircle className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            required
            maxLength={150}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tx('Ví dụ: Nguyễn Văn An', 'e.g. Nguyen Van An')}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-slate-400 transition-all"
          />
        </div>
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-slate-700">
            {tx('Số điện thoại', 'Phone Number')} <span className="text-red-500">*</span>
          </span>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              required
              maxLength={20}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0912345678"
              className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-slate-400 transition-all"
            />
          </div>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-slate-700">{tx('Email', 'Email')}</span>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              maxLength={120}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@gmail.com"
              className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-slate-400 transition-all"
            />
          </div>
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-xs font-bold text-slate-700">{tx('Địa chỉ', 'Address')}</span>
        <div className="relative">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            maxLength={200}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={tx('Số nhà, đường, quận/huyện...', 'House number, street, district...')}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-slate-400 transition-all"
          />
        </div>
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-bold text-slate-700">{tx('Ghi chú', 'Notes')}</span>
        <div className="relative">
          <FileText className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <textarea
            maxLength={500}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={tx('Ghi chú thêm về khách hàng...', 'Additional notes about this customer...')}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-slate-400 transition-all resize-none"
          />
        </div>
      </label>
    </>
  );
}
