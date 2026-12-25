'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft, RefreshCw, Search, ChevronLeft, ChevronRight,
  CalendarDays, X, ShoppingBag, History,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiClient } from '@/app/lib/apiClient';
import { useI18n, getStoredLocale } from '@/app/lib/i18n';
import CustomerOrderDetailModal from '@/app/components/CustomerOrderDetailModal';
import CustomerDebtCard from '@/app/components/payment/CustomerDebtCard';
import PaymentHistoryList from '@/app/components/payment/PaymentHistoryList';

/* ─── Types ─────────────────────────────────────────────────────────── */
interface CustomerOption {
  id: number;
  customerCode: string;
  customerName: string;
  phone: string | null;
}

interface PurchaseSummary {
  totalPurchasedAmount: number;
  totalDebtAmount: number;
}

interface PurchaseHistoryItem {
  orderId: number;
  orderCode: string;
  createdAt: string;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  paymentStatus: string;
}

interface PageResponse {
  content: PurchaseHistoryItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

/* ─── Helpers ────────────────────────────────────────────────────────── */
const fmt = (v: number, intlLocale: string, suffix: string) =>
  `${Number(v || 0).toLocaleString(intlLocale)}${suffix}`;
const fmtDate = (v: string, intlLocale: string) =>
  new Intl.DateTimeFormat(intlLocale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(v));

function PaymentBadge({ status }: { status: string }) {
  const { tx } = useI18n();
  const cfg: Record<string, { label: string; cls: string }> = {
    PAID: { label: tx('Đã thanh toán', 'Paid'), cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    PARTIALLY_PAID: { label: tx('Trả một phần', 'Partial'), cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    UNPAID: { label: tx('Chưa thanh toán', 'Unpaid'), cls: 'bg-red-50 text-red-700 border-red-200' },
  };
  const { label, cls } = cfg[status] ?? { label: status, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold ${cls}`}>
      {label}
    </span>
  );
}

/* ─── Page ───────────────────────────────────────────────────────────── */
export default function EmployeePurchaseHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const customerId = Number(id);
  const { tx, intlLocale } = useI18n();
  const currencySuffix = tx(' ₫', 'đ');

  const [customer, setCustomer] = useState<CustomerOption | null>(null);
  const [, setSummary] = useState<PurchaseSummary | null>(null);
  const [history, setHistory] = useState<PageResponse | null>(null);

  const [keyword, setKeyword] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(0);

  const [activeTab, setActiveTab] = useState<'ORDERS' | 'DEBT_LEDGER'>('ORDERS');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const [loadingCustomer, setLoadingCustomer] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const reloadCustomerSummary = useCallback(async () => {
    try {
      const sum = await apiClient.get<PurchaseSummary>(`/api/customers/${customerId}/purchase-summary`);
      setSummary(sum);
    } catch {
      // ignore
    }
  }, [customerId]);

  /* Load customer info via options search */
  useEffect(() => {
    const load = async () => {
      setLoadingCustomer(true);
      try {
        const [opts, sum] = await Promise.all([
          apiClient.get<CustomerOption[]>(`/api/customers/options?limit=50`),
          apiClient.get<PurchaseSummary>(`/api/customers/${customerId}/purchase-summary`),
        ]);
        const found = opts.find((c) => c.id === customerId) ?? null;
        setCustomer(found);
        setSummary(sum);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : getStoredLocale() === 'en'
              ? 'Failed to load customer information'
              : 'Không thể tải thông tin khách hàng',
        );
      } finally {
        setLoadingCustomer(false);
      }
    };
    void load();
  }, [customerId]);

  /* Load purchase history */
  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), size: '15' });
      if (keyword.trim()) params.set('keyword', keyword.trim());
      if (paymentStatus) params.set('paymentStatus', paymentStatus);
      if (startDate) params.set('startDate', `${startDate}T00:00:00`);
      if (endDate) params.set('endDate', `${endDate}T23:59:59`);
      setHistory(await apiClient.get<PageResponse>(`/api/customers/${customerId}/purchase-history?${params}`));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : getStoredLocale() === 'en'
            ? 'Failed to load transaction history'
            : 'Không thể tải lịch sử giao dịch',
      );
    } finally {
      setLoadingHistory(false);
    }
  }, [customerId, keyword, paymentStatus, startDate, endDate, page]);

  useEffect(() => {
    const timer = setTimeout(() => void loadHistory(), 300);
    return () => clearTimeout(timer);
  }, [loadHistory]);

  const resetFilters = () => {
    setKeyword('');
    setPaymentStatus('');
    setStartDate('');
    setEndDate('');
    setPage(0);
  };

  const hasFilters = keyword || paymentStatus || startDate || endDate;

  if (loadingCustomer) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-slate-200 border-t-slate-900" />
          <span className="text-sm text-slate-500">{tx('Đang tải...', 'Loading...')}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-5 sm:p-8 lg:p-10">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Back link */}
        <Link
          href="/employee/customers"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> {tx('Quay lại danh sách khách hàng', 'Back to customer directory')}
        </Link>

        {/* Header */}
        <header className="flex flex-col gap-1">
          <h1 className="text-3xl font-black tracking-tight text-slate-950">
            {customer ? customer.customerName : tx(`Khách hàng #${customerId}`, `Customer #${customerId}`)}
          </h1>
          {customer && (
            <div className="mt-1 flex flex-wrap gap-3 text-sm text-slate-500">
              <span>{tx('Mã:', 'Code:')} <strong className="text-slate-700">{customer.customerCode}</strong></span>
              {customer.phone && <span>{tx('SĐT:', 'Phone:')} <strong className="text-slate-700">{customer.phone}</strong></span>}
            </div>
          )}
        </header>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>
        )}

        {/* Customer Debt Card - SSOT 4 metrics */}
        <CustomerDebtCard customerId={customerId} refreshTrigger={refreshTrigger} />

        {/* Tab Navigation */}
        <div className="grid grid-cols-2 sm:inline-grid sm:grid-cols-2 gap-2 border-b border-slate-200 text-sm font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('ORDERS')}
            className={`flex items-center justify-center gap-2 pb-3 px-3 sm:min-w-[240px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              activeTab === 'ORDERS'
                ? 'border-slate-950 text-slate-950 font-black'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span className="truncate">{tx('Lịch sử đơn mua hàng', 'Order History')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('DEBT_LEDGER')}
            className={`flex items-center justify-center gap-2 pb-3 px-3 sm:min-w-[240px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              activeTab === 'DEBT_LEDGER'
                ? 'border-slate-950 text-slate-950 font-black'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <History className="h-4 w-4 shrink-0" />
            <span className="truncate">{tx('Sổ giao dịch công nợ & thanh toán', 'Debt & Payment Ledger')}</span>
          </button>
        </div>

        {activeTab === 'ORDERS' ? (
          <>
            {/* Filters */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-400">{tx('Bộ lọc & Tìm kiếm', 'Filters & Search')}</span>
                {hasFilters && (
                  <button onClick={resetFilters} className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-red-600 transition-colors">
                    <X className="h-3.5 w-3.5" /> {tx('Xóa lọc', 'Clear filters')}
                  </button>
                )}
              </div>
              <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Keyword */}
                <label className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    value={keyword}
                    onChange={(e) => { setKeyword(e.target.value); setPage(0); }}
                    placeholder={tx('Tìm mã đơn hàng...', 'Search order code...')}
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-500 transition-colors"
                  />
                </label>

                {/* Payment Status */}
                <select
                  value={paymentStatus}
                  onChange={(e) => { setPaymentStatus(e.target.value); setPage(0); }}
                  aria-label={tx('Trạng thái thanh toán', 'Payment status')}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-500 transition-colors"
                >
                  <option value="">{tx('Tất cả trạng thái TT', 'All Payment Statuses')}</option>
                  <option value="UNPAID">{tx('Chưa thanh toán', 'Unpaid')}</option>
                  <option value="PARTIALLY_PAID">{tx('Trả một phần', 'Partial')}</option>
                  <option value="PAID">{tx('Đã thanh toán', 'Paid')}</option>
                </select>

                {/* Start Date */}
                <label className="relative">
                  <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="date"
                    aria-label={tx('Từ ngày', 'Start date')}
                    value={startDate}
                    onChange={(e) => { setStartDate(e.target.value); setPage(0); }}
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-500 transition-colors"
                  />
                </label>

                {/* End Date */}
                <label className="relative">
                  <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="date"
                    aria-label={tx('Đến ngày', 'End date')}
                    value={endDate}
                    onChange={(e) => { setEndDate(e.target.value); setPage(0); }}
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-500 transition-colors"
                  />
                </label>
              </div>
            </section>

            {/* History Table */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-700">{tx('Danh sách đơn mua hàng', 'Purchase Orders')}</span>
                <button
                  onClick={() => void loadHistory()}
                  className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 transition-colors"
                  title={tx('Tải lại', 'Reload')}
                  aria-label={tx('Tải lại', 'Reload')}
                >
                  <RefreshCw className={`h-4 w-4 ${loadingHistory ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {loadingHistory ? (
                <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
                  <RefreshCw className="h-4 w-4 animate-spin" /> {tx('Đang tải giao dịch...', 'Loading transactions...')}
                </div>
              ) : !history?.content.length ? (
                <div className="flex h-48 flex-col items-center justify-center gap-2 text-slate-400">
                  <p className="font-semibold">{hasFilters ? tx('Không có giao dịch phù hợp với bộ lọc', 'No transactions match your filters') : tx('Khách hàng chưa có giao dịch nào', 'No transactions yet')}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-[750px] w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-400">
                      <tr>
                        <th className="px-5 py-3">{tx('Mã đơn', 'Order Code')}</th>
                        <th className="px-5 py-3">{tx('Ngày giao dịch', 'Date')}</th>
                        <th className="px-5 py-3 text-right">{tx('Tổng tiền', 'Total')}</th>
                        <th className="px-5 py-3 text-right">{tx('Đã trả', 'Paid')}</th>
                        <th className="px-5 py-3 text-right">{tx('Còn nợ', 'Debt')}</th>
                        <th className="px-5 py-3">{tx('Trạng thái TT', 'Payment Status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.content.map((item) => (
                        <tr 
                          key={item.orderId} 
                          className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                          onClick={() => setSelectedOrderId(item.orderId)}
                        >
                          <td className="px-5 py-4 font-black text-slate-900">{item.orderCode}</td>
                          <td className="px-5 py-4 text-slate-500">{fmtDate(item.createdAt, intlLocale)}</td>
                          <td className="px-5 py-4 text-right font-bold text-slate-800">{fmt(item.totalAmount, intlLocale, currencySuffix)}</td>
                          <td className="px-5 py-4 text-right font-semibold text-emerald-700">{fmt(item.paidAmount, intlLocale, currencySuffix)}</td>
                          <td className="px-5 py-4 text-right font-semibold text-amber-700">{fmt(item.debtAmount, intlLocale, currencySuffix)}</td>
                          <td className="px-5 py-4"><PaymentBadge status={item.paymentStatus} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {history && history.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4 text-sm text-slate-500">
                  <span>{history.totalElements} {tx('giao dịch', history.totalElements === 1 ? 'transaction' : 'transactions')}</span>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={history.first}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      aria-label={tx('Trang trước', 'Previous page')}
                      className="rounded-lg border p-2 disabled:opacity-30 hover:bg-slate-50 transition-colors"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="font-semibold">{tx('Trang', 'Page')} {history.page + 1}/{history.totalPages}</span>
                    <button
                      disabled={history.last}
                      onClick={() => setPage((p) => p + 1)}
                      aria-label={tx('Trang sau', 'Next page')}
                      className="rounded-lg border p-2 disabled:opacity-30 hover:bg-slate-50 transition-colors"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </>
        ) : (
          /* Tab 2: Sổ giao dịch công nợ & thanh toán */
          <PaymentHistoryList customerId={customerId} refreshTrigger={refreshTrigger} />
        )}
      </div>

      {selectedOrderId !== null && (
        <CustomerOrderDetailModal 
          orderId={selectedOrderId} 
          onClose={() => setSelectedOrderId(null)} 
          onPaymentSuccess={() => {
            setRefreshTrigger((k) => k + 1);
            void loadHistory();
            void reloadCustomerSummary();
          }}
        />
      )}
    </div>
  );
}
