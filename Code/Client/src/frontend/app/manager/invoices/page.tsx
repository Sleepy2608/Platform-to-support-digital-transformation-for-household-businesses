'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { apiClient } from '../../lib/apiClient';
import { ServiceInvoiceResponse } from '../../lib/invoice-types';
import { useI18n, getStoredLocale, localizeSystemPlanName } from '@/app/lib/i18n';
import { ArrowLeft, RotateCcw, Eye, ReceiptText, Settings, Shield } from 'lucide-react';

export default function ManagerInvoiceHistoryPage() {
  const { locale, tx, intlLocale } = useI18n();
  const [invoices, setInvoices] = useState<ServiceInvoiceResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({ status: '', fromDate: '', toDate: '' });

  const fetchInvoices = useCallback(async () => {
    if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
      setError(
        getStoredLocale() === 'en'
          ? 'Start date cannot be later than end date.'
          : 'Ngày bắt đầu không được lớn hơn ngày kết thúc.',
      );
      setInvoices([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (filters.status) params.status = filters.status;
      if (filters.fromDate) params.fromDate = filters.fromDate;
      if (filters.toDate) params.toDate = filters.toDate;

      const query = new URLSearchParams(params).toString();
      const data = await apiClient.get<ServiceInvoiceResponse[]>(`/api/manager/invoices${query ? `?${query}` : ''}`);
      setInvoices(data);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : getStoredLocale() === 'en'
            ? 'Failed to load invoices.'
            : 'Có lỗi xảy ra khi tải danh sách hóa đơn.',
      );
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (active) await fetchInvoices();
    })();
    return () => { active = false; };
  }, [fetchInvoices]);

  return (
    <div className="min-h-screen bg-slate-100/70 select-none" style={{ cursor: 'default' }}>
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/manager"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              {tx('Quay lại', 'Back')}
            </Link>
            <div className="h-5 w-px bg-slate-200" />
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-slate-900 p-2 text-white shadow-xs">
                <Shield className="h-5 w-5" />
              </div>
              <span className="text-base font-bold tracking-tight text-slate-900">MANAGER</span>
            </div>
          </div>
          <Link
            href="/manager/settings"
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-2xs"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">{tx('Cài đặt', 'Settings')}</span>
          </Link>
        </div>
      </header>

      <div className="p-4 sm:p-8 lg:p-10">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Page Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
              {tx('Lịch sử hóa đơn', 'Invoice History')}
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
              {tx('Tra cứu toàn bộ hóa đơn thanh toán dịch vụ của các chủ hộ kinh doanh', 'Look up all service payment invoices from business owners')}
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
              {tx('Hóa đơn', 'Invoices')}
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <select
            value={filters.status}
            onChange={(e) => setFilters({...filters, status: e.target.value})}
            aria-label={tx('Lọc theo trạng thái', 'Filter by status')}
            className="px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/10 cursor-pointer"
          >
            <option value="">{tx('Tất cả trạng thái', 'All Statuses')}</option>
            <option value="PENDING">{tx('Chờ thanh toán (PENDING)', 'Pending (PENDING)')}</option>
            <option value="PAID">{tx('Đã thanh toán (PAID)', 'Paid (PAID)')}</option>
            <option value="FAILED">{tx('Thất bại (FAILED)', 'Failed (FAILED)')}</option>
          </select>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <span>{tx('Từ:', 'From:')}</span>
            <input type="date" aria-label={tx('Từ ngày', 'From date')} value={filters.fromDate} onChange={(e) => setFilters({...filters, fromDate: e.target.value})} className="px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/10" />
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <span>{tx('Đến:', 'To:')}</span>
            <input type="date" aria-label={tx('Đến ngày', 'To date')} value={filters.toDate} onChange={(e) => setFilters({...filters, toDate: e.target.value})} className="px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/10" />
          </div>
          <button onClick={() => setFilters({status: '', fromDate: '', toDate: ''})} className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs sm:text-sm font-semibold transition cursor-pointer shadow-2xs">
            <RotateCcw size={14} /> {tx('Đặt lại', 'Reset')}
          </button>
        </div>

        {error && (
          <div className="p-4 border rounded-xl text-xs sm:text-sm font-medium bg-rose-50 border-rose-200 text-rose-800">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-sm text-slate-400">{tx('Đang tải...', 'Loading...')}</div>
          ) : invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-sm text-slate-400">
              <ReceiptText className="w-8 h-8 mb-3 text-slate-300" />
              {tx('Không tìm thấy hóa đơn nào.', 'No invoices found.')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">{tx('Mã hóa đơn', 'Invoice Code')}</th>
                    <th className="px-5 py-3.5">{tx('Chủ hộ', 'Owner')}</th>
                    <th className="px-5 py-3.5">{tx('Gói dịch vụ', 'Plan')}</th>
                    <th className="px-5 py-3.5">{tx('Số tháng', 'Duration')}</th>
                    <th className="px-5 py-3.5">{tx('Số tiền', 'Amount')}</th>
                    <th className="px-5 py-3.5">{tx('Trạng thái', 'Status')}</th>
                    <th className="px-5 py-3.5">{tx('Ngày tạo', 'Created')}</th>
                    <th className="px-5 py-3.5 text-right">{tx('Chi tiết', 'Details')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((invoice) => (
                    <tr key={invoice.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 font-mono font-bold text-slate-900 text-xs">{invoice.invoiceCode}</td>
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900">
                          {invoice.ownerFullName || (invoice.businessId ? tx(`Hộ kinh doanh #${invoice.businessId}`, `Business #${invoice.businessId}`) : '—')}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          {invoice.ownerUsername ? `@${invoice.ownerUsername}` : tx('Chưa liên kết tài khoản chủ hộ', 'No owner account linked')}
                        </p>
                      </td>
                      <td className="px-5 py-4 font-bold text-slate-900">{localizeSystemPlanName(invoice.planName, undefined, locale)}</td>
                      <td className="px-5 py-4 text-slate-600">{invoice.duration} {tx('tháng', invoice.duration === 1 ? 'month' : 'months')}</td>
                      <td className="px-5 py-4 font-black text-slate-900">{invoice.totalAmount.toLocaleString(intlLocale)}đ</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          invoice.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' :
                          invoice.status === 'PENDING' ? 'bg-amber-100 text-amber-700' :
                          'bg-rose-100 text-rose-700'
                        }`}>
                          {invoice.status === 'PAID'
                            ? tx('Đã thanh toán', 'Paid')
                            : invoice.status === 'PENDING'
                            ? tx('Chờ thanh toán', 'Pending')
                            : invoice.status === 'FAILED'
                            ? tx('Thất bại', 'Failed')
                            : invoice.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-500 text-xs">{new Date(invoice.createdAt).toLocaleDateString(intlLocale)}</td>
                      <td className="px-5 py-4 text-right">
                        <Link href={`/manager/invoices/${invoice.id}`} className="inline-flex items-center justify-center p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition shadow-2xs" title={tx('Xem chi tiết', 'View details')} aria-label={tx('Xem chi tiết', 'View details')}>
                          <Eye size={16} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
