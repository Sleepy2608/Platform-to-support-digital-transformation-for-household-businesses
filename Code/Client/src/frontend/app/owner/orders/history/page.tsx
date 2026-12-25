'use client';

import { useCallback, useEffect, useState } from 'react';
import { Ban, Banknote, ChevronLeft, ChevronRight, Eye, FileText, RefreshCw, RotateCcw, Search, X } from 'lucide-react';
import { apiClient } from '@/app/lib/apiClient';
import { getStoredLocale, useI18n } from '@/app/lib/i18n';
import { usePathname } from 'next/navigation';
import SalesInvoicePreview from '@/app/components/SalesInvoicePreview';

interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

interface SalesOrderSummary {
  id: number;
  orderCode: string;
  source: string;
  status: string;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  createdAt: string;
}

interface SalesOrderItem {
  id: number;
  productId: number;
  productName: string;
  unitId: number;
  unitName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  pricingRuleName: string;
}

interface SalesOrderDetail extends SalesOrderSummary {
  customerId?: number;
  note?: string;
  cancelRequestedBy?: number;
  cancelRequestReason?: string;
  cancelRequestedAt?: string;
  items: SalesOrderItem[];
}

export default function SalesOrderHistoryPage() {
  const { locale, tx, intlLocale } = useI18n();
  const pathname = usePathname();
  const canManageConfirmedOrder = pathname.startsWith('/owner/');
  const [orders, setOrders] = useState<PageResponse<SalesOrderSummary> | null>(null);
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<SalesOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [previewDetail, setPreviewDetail] = useState<SalesOrderDetail | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    if (fromDate && toDate && fromDate > toDate) {
      setError(
        getStoredLocale() === 'en'
          ? 'Start date must not be later than end date.'
          : 'Ngày bắt đầu không được lớn hơn ngày kết thúc.',
      );
      setOrders(null);
      setLoading(false);
      return;
    }
    const params = new URLSearchParams({ page: String(page), size: '15' });
    if (keyword.trim()) params.set('keyword', keyword.trim());
    if (status) params.set('status', status);
    if (source) params.set('source', source);
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    try {
      setOrders(await apiClient.get<PageResponse<SalesOrderSummary>>(`/api/sales-orders?${params}`));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : getStoredLocale() === 'en'
            ? 'Failed to load orders'
            : 'Không thể tải danh sách đơn hàng',
      );
    } finally {
      setLoading(false);
    }
  }, [keyword, page, source, status, fromDate, toDate]);

  useEffect(() => {
    const timer = setTimeout(() => void loadOrders(), 250);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  const resetFilters = () => {
    setKeyword('');
    setStatus('');
    setSource('');
    setFromDate('');
    setToDate('');
    setPage(0);
  };

  const openDetail = async (orderId: number) => {
    setDetailLoading(true);
    setError('');
    try {
      setDetail(await apiClient.get<SalesOrderDetail>(`/api/sales-orders/${orderId}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể tải chi tiết đơn hàng', 'Failed to load order details'));
    } finally {
      setDetailLoading(false);
    }
  };

  const openInvoicePreview = async (orderId: number) => {
    setDetailLoading(true);
    setError('');
    try {
      setPreviewDetail(await apiClient.get<SalesOrderDetail>(`/api/sales-orders/${orderId}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể tải hóa đơn', 'Failed to load invoice'));
    } finally {
      setDetailLoading(false);
    }
  };

  const recordPayment = async () => {
    if (!detail) return;
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > detail.debtAmount) {
      setError(
        tx(
          'Số tiền thanh toán phải lớn hơn 0 và không vượt quá số còn nợ',
          'Payment amount must be greater than 0 and not exceed the remaining balance',
        ),
      );
      return;
    }
    setActionLoading(true);
    setError('');
    try {
      const updated = await apiClient.patch<SalesOrderDetail>(
        `/api/sales-orders/${detail.id}/payment?amount=${encodeURIComponent(String(Math.round(amount)))}`,
      );
      setDetail(updated);
      setPaymentAmount('');
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể ghi nhận thanh toán', 'Failed to record payment'));
    } finally {
      setActionLoading(false);
    }
  };

  const cancelOrder = async () => {
    if (
      !detail ||
      !window.confirm(
        tx(
          `Xác nhận hủy đơn ${detail.orderCode} và hoàn toàn bộ hàng về kho?`,
          `Confirm canceling order ${detail.orderCode} and restoring all items to stock?`,
        ),
      )
    ) return;
    setActionLoading(true);
    setError('');
    try {
      const updated = await apiClient.post<SalesOrderDetail>(`/api/sales-orders/${detail.id}/cancel`);
      setDetail(updated);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể hủy đơn hàng', 'Failed to cancel order'));
    } finally {
      setActionLoading(false);
    }
  };

  const requestCancellation = async () => {
    if (!detail) return;
    if (!cancelReason.trim()) {
      setError(tx('Vui lòng nhập lý do yêu cầu hủy đơn', 'Please enter a reason for the cancellation request'));
      return;
    }
    setActionLoading(true);
    setError('');
    try {
      const updated = await apiClient.post<SalesOrderDetail>(
        `/api/sales-orders/${detail.id}/cancel-request`,
        { reason: cancelReason.trim() },
      );
      setDetail(updated);
      setCancelReason('');
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể gửi yêu cầu hủy đơn', 'Failed to submit cancellation request'));
    } finally {
      setActionLoading(false);
    }
  };

  const statusLabel = (value: string) => {
    if (value === 'CONFIRMED') return tx('Đã xác nhận', 'Confirmed');
    if (value === 'CANCEL_REQUESTED') return tx('Chờ Owner duyệt hủy', 'Cancel Requested');
    if (value === 'CANCELLED') return tx('Đã hủy', 'Cancelled');
    return tx('Nháp', 'Draft');
  };

  const sourceLabel = (value: string) => (
    value === 'ONLINE' ? tx('Đơn trực tuyến', 'Online Order') : tx('Bán tại quầy', 'POS')
  );

  const formatVnd = (value: number) =>
    locale === 'en'
      ? `${Number(value || 0).toLocaleString(intlLocale)}đ`
      : `${Number(value || 0).toLocaleString(intlLocale)} ₫`;
  const formatNumber = (value: number) => Number(value || 0).toLocaleString(intlLocale, { maximumFractionDigits: 3 });
  const formatDateTime = (value: string) => new Intl.DateTimeFormat(intlLocale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
  const formatMoneyInput = (value: string) => {
    if (!value) return '';
    return value.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, locale === 'en' ? ',' : '.');
  };

  return (
    <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
              {tx('Danh sách đơn hàng', 'Order History')}
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
              {tx('Tra cứu các đơn đã tạo và xem lại giá được lưu tại thời điểm bán', 'Look up created orders and review prices recorded at the time of sale')}
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
              {tx('Đơn hàng', 'Orders')}
            </span>
          </div>
        </div>

        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          <div className="grid gap-3 border-b border-slate-200 p-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto] items-end">
            <label className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input value={keyword} onChange={(event) => { setKeyword(event.target.value); setPage(0); }} placeholder={tx('Tìm theo mã đơn hàng...', 'Search by order code...')} className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-500" /></label>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-xs text-slate-500 font-medium whitespace-nowrap">{tx('Từ ngày:', 'From:')}</span>
              <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(0); }} className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-500" />
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-xs text-slate-500 font-medium whitespace-nowrap">{tx('Đến ngày:', 'To:')}</span>
              <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(0); }} className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-500" />
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => void loadOrders()} className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50" title={tx('Tải lại', 'Refresh')}><RefreshCw className="h-4 w-4" /></button>
              <button onClick={resetFilters} className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50" title={tx('Đặt lại bộ lọc', 'Reset filters')}><RotateCcw className="h-3.5 w-3.5" /> {tx('Đặt lại', 'Reset')}</button>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
            <select value={source} onChange={(event) => { setSource(event.target.value); setPage(0); }} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none"><option value="">{tx('Tất cả nguồn đơn', 'All order sources')}</option><option value="POS">{tx('Bán tại quầy', 'POS')}</option><option value="ONLINE">{tx('Đơn trực tuyến', 'Online Order')}</option></select>
            <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none"><option value="">{tx('Tất cả trạng thái', 'All statuses')}</option><option value="DRAFT">{tx('Nháp', 'Draft')}</option><option value="CONFIRMED">{tx('Đã xác nhận', 'Confirmed')}</option><option value="CANCEL_REQUESTED">{tx('Chờ Owner duyệt hủy', 'Cancel Requested')}</option><option value="CANCELLED">{tx('Đã hủy', 'Cancelled')}</option></select>
          </div>

          {loading ? <div className="flex h-64 items-center justify-center text-sm text-slate-500"><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> {tx('Đang tải đơn hàng...', 'Loading orders...')}</div> : !orders?.content.length ? <div className="flex h-64 flex-col items-center justify-center gap-3 text-slate-400"><p className="font-semibold">{tx('Chưa có đơn hàng phù hợp', 'No matching orders found')}</p></div> : (
            <div className="overflow-x-auto"><table className="min-w-[900px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-400"><tr><th className="px-5 py-3">{tx('Mã đơn', 'Order Code')}</th><th className="px-5 py-3">{tx('Ngày tạo', 'Created At')}</th><th className="px-5 py-3">{tx('Nguồn đơn', 'Source')}</th><th className="px-5 py-3">{tx('Tổng tiền', 'Total')}</th><th className="px-5 py-3">{tx('Đã trả', 'Paid')}</th><th className="px-5 py-3">{tx('Còn nợ', 'Debt')}</th><th className="px-5 py-3">{tx('Trạng thái', 'Status')}</th><th className="px-5 py-3 text-right">{tx('Chi tiết', 'Actions')}</th></tr></thead><tbody className="divide-y divide-slate-100">{orders.content.map((order) => <tr key={order.id} className="hover:bg-slate-50/70"><td className="px-5 py-4 font-black text-slate-900">{order.orderCode}</td><td className="px-5 py-4 text-slate-500">{formatDateTime(order.createdAt)}</td><td className="px-5 py-4 text-slate-600">{sourceLabel(order.source)}</td><td className="px-5 py-4 font-bold">{formatVnd(order.totalAmount)}</td><td className="px-5 py-4 text-emerald-700">{formatVnd(order.paidAmount)}</td><td className="px-5 py-4 font-semibold text-amber-700">{formatVnd(order.debtAmount)}</td><td className="px-5 py-4"><OrderStatus status={order.status} label={statusLabel(order.status)} /></td><td className="px-5 py-4 text-right"><div className="inline-flex gap-1">{order.status === 'CONFIRMED' && <button disabled={detailLoading} onClick={() => void openInvoicePreview(order.id)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100" title={tx('Xem hóa đơn', 'View invoice')}><FileText className="h-4 w-4" /></button>}<button disabled={detailLoading} onClick={() => void openDetail(order.id)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100" title={tx('Xem chi tiết', 'View details')}><Eye className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div>
          )}

          {orders && orders.totalPages > 1 && <div className="flex items-center justify-between border-t border-slate-200 px-5 py-4 text-sm text-slate-500"><span>{orders.totalElements} {tx('đơn hàng', 'orders')}</span><div className="flex items-center gap-2"><button disabled={orders.first} onClick={() => setPage((value) => Math.max(0, value - 1))} aria-label={tx('Trang trước', 'Previous page')} className="rounded-lg border p-2 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button><span>{tx(`Trang ${orders.page + 1}/${orders.totalPages}`, `Page ${orders.page + 1}/${orders.totalPages}`)}</span><button disabled={orders.last} onClick={() => setPage((value) => value + 1)} aria-label={tx('Trang sau', 'Next page')} className="rounded-lg border p-2 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button></div></div>}
        </section>
      </div>

      {detail && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
              <div><h2 className="text-lg font-black text-slate-950">{tx('Đơn hàng', 'Order')} {detail.orderCode}</h2><p className="mt-1 text-xs text-slate-400">{formatDateTime(detail.createdAt)} · {sourceLabel(detail.source)}</p></div>
              <button onClick={() => setDetail(null)} aria-label={tx('Đóng', 'Close')} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-5 p-6">
              <div className="grid gap-3 sm:grid-cols-4"><Summary label={tx('Tổng tiền', 'Total')} value={formatVnd(detail.totalAmount)} /><Summary label={tx('Đã trả', 'Paid')} value={formatVnd(detail.paidAmount)} /><Summary label={tx('Còn nợ', 'Debt')} value={formatVnd(detail.debtAmount)} /><Summary label={tx('Trạng thái', 'Status')} value={statusLabel(detail.status)} /></div>

              {detail.status === 'CONFIRMED' && <button onClick={() => { setDetail(null); setPreviewDetail(detail); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 transition"><FileText className="h-4 w-4" /> {tx('Xem hóa đơn', 'View Invoice')}</button>}

              {detail.status === 'CONFIRMED' && (
                <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-end">
                  <label className="flex-1"><span className="mb-1 block text-xs font-bold uppercase text-slate-500">{tx('Thanh toán thêm', 'Additional Payment')}</span><input disabled={actionLoading || detail.debtAmount <= 0} value={formatMoneyInput(paymentAmount)} onChange={(event) => setPaymentAmount(event.target.value.replace(/\D/g, '').slice(0, 16))} inputMode="numeric" placeholder={detail.debtAmount > 0 ? tx(`Tối đa ${formatVnd(detail.debtAmount)}`, `Max ${formatVnd(detail.debtAmount)}`) : tx('Đơn đã thanh toán đủ', 'Order fully paid')} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none disabled:bg-slate-100" /></label>
                  <button disabled={actionLoading || detail.debtAmount <= 0} onClick={() => void recordPayment()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"><Banknote className="h-4 w-4" /> {tx('Ghi nhận trả nợ', 'Record Payment')}</button>
                  {canManageConfirmedOrder && <button disabled={actionLoading} onClick={() => void cancelOrder()} className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-bold text-red-700 disabled:opacity-40"><Ban className="h-4 w-4" /> {tx('Hủy & hoàn kho', 'Cancel & Restock')}</button>}
                </div>
              )}

              {!canManageConfirmedOrder && detail.status === 'CONFIRMED' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <label><span className="mb-1 block text-xs font-bold uppercase text-amber-800">{tx('Lý do yêu cầu hủy đơn', 'Cancellation Request Reason')}</span><textarea maxLength={500} rows={2} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder={tx('Ví dụ: Khách đổi ý, đặt nhầm sản phẩm...', 'e.g. Customer changed mind, wrong item ordered...')} className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-sm outline-none" /></label>
                  <button disabled={actionLoading || !cancelReason.trim()} onClick={() => void requestCancellation()} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"><Ban className="h-4 w-4" /> {tx('Gửi Owner duyệt hủy', 'Request Owner Approval')}</button>
                </div>
              )}

              {detail.status === 'CANCEL_REQUESTED' && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-black">{tx('Yêu cầu hủy đang chờ Owner xử lý', 'Cancellation request pending Owner review')}</p>
                  <p className="mt-1"><strong>{tx('Lý do:', 'Reason:')}</strong> {detail.cancelRequestReason}</p>
                  {detail.cancelRequestedAt && <p className="mt-1 text-xs text-amber-700">{tx('Gửi lúc', 'Submitted at')} {formatDateTime(detail.cancelRequestedAt)}</p>}
                  {canManageConfirmedOrder && <button disabled={actionLoading} onClick={() => void cancelOrder()} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"><Ban className="h-4 w-4" /> {tx('Xác nhận hủy & hoàn kho', 'Confirm Cancel & Restock')}</button>}
                </div>
              )}

              <div className="overflow-hidden rounded-xl border border-slate-200"><table className="w-full table-fixed text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-400"><tr><th className="px-4 py-3">{tx('Sản phẩm', 'Product')}</th><th className="px-4 py-3">{tx('Đơn vị', 'Unit')}</th><th className="px-4 py-3">{tx('Số lượng', 'Quantity')}</th><th className="px-4 py-3">{tx('Đơn giá', 'Unit Price')}</th><th className="px-4 py-3 text-right">{tx('Thành tiền', 'Subtotal')}</th></tr></thead><tbody className="divide-y divide-slate-100">{detail.items.map((item) => <tr key={item.id}><td className="break-words px-4 py-4 font-bold text-slate-900">{item.productName}</td><td className="px-4 py-4 text-slate-600">{item.unitName}</td><td className="px-4 py-4">{formatNumber(item.quantity)}</td><td className="px-4 py-4">{formatVnd(item.unitPrice)}</td><td className="px-4 py-4 text-right font-black">{formatVnd(item.lineTotal)}</td></tr>)}</tbody></table></div>
              {detail.note && <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600"><strong>{tx('Ghi chú:', 'Note:')}</strong> {detail.note}</div>}
            </div>
          </div>
        </div>
      )}

      {previewDetail && <SalesInvoicePreview detail={previewDetail} onClose={() => setPreviewDetail(null)} />}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-bold uppercase text-slate-400">{label}</p><p className="mt-2 font-black text-slate-900">{value}</p></div>;
}

function OrderStatus({ status, label }: { status: string; label: string }) {
  const className = status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-700' : status === 'CANCELLED' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700';
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${className}`}>{label}</span>;
}
