'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, BellRing, CheckCircle2, PackageOpen,
  ChevronLeft, ChevronRight, RefreshCw, Save, Search, ShieldCheck, Warehouse,
} from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import {
  calculateLowStockStatistics,
  filterAndSortAlerts,
  paginate,
  shortageAmount,
  stockSeverity,
  validateMinimumStock,
  type LowStockSort,
} from '../lib/lowStockViewModel';
import { useI18n } from '../lib/i18n';

type AlertStatus = 'ACTIVE' | 'RESOLVED';

interface LowStockAlert {
  id: number;
  productId: number;
  productCode: string;
  productName: string;
  quantityOnHand: number;
  minimumStock: number;
  status: AlertStatus;
  needsRestock: boolean;
  triggeredAt: string | null;
  lastDetectedAt: string | null;
  resolvedAt: string | null;
}

interface StockThreshold {
  productId: number;
  productCode: string;
  productName: string;
  quantityOnHand: number;
  minimumStock: number | null;
  configured: boolean;
  lowStock: boolean;
}

interface NotificationEvent {
  id: number;
  type: string;
  title: string;
  content: string;
}

function formatQuantity(value: number | null | undefined, intlLocale: string) {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 3 }).format(value);
}

export default function LowStockAlertDashboard({ canConfigure }: { canConfigure: boolean }) {
  const { locale, tx, intlLocale } = useI18n();
  const [alerts, setAlerts] = useState<LowStockAlert[]>([]);
  const [thresholds, setThresholds] = useState<StockThreshold[]>([]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<LowStockSort>('URGENCY');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [liveNotification, setLiveNotification] = useState<NotificationEvent | null>(null);

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    try {
      const [alertData, thresholdData] = await Promise.all([
        apiClient.get<LowStockAlert[]>('/api/inventory/low-stock/alerts'),
        canConfigure
          ? apiClient.get<StockThreshold[]>('/api/inventory/low-stock/thresholds')
          : Promise.resolve([]),
      ]);
      setAlerts(alertData);
      setThresholds(thresholdData);
      setDrafts((current) => {
        const next = { ...current };
        thresholdData.forEach((item) => {
          if (next[item.productId] === undefined) {
            next[item.productId] = item.minimumStock === null ? '' : String(item.minimumStock);
          }
        });
        return next;
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error
          ? error.message
          : tx('Không thể tải cảnh báo tồn kho', 'Unable to load low stock alerts'),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [canConfigure, tx]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void loadData(), 0);
    const timer = window.setInterval(() => void loadData(true), 30_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [loadData]);

  useEffect(() => {
    const handleNotification = (event: Event) => {
      const notification = (event as CustomEvent<NotificationEvent>).detail;
      if (notification) {
        setLiveNotification(notification);
      }
      void loadData(true);
    };
    const handleProductUpdated = () => {
      void loadData(true);
    };
    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        void loadData(true);
      }
    };

    window.addEventListener('hbdt-notification', handleNotification);
    window.addEventListener('product-updated', handleProductUpdated);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);

    return () => {
      window.removeEventListener('hbdt-notification', handleNotification);
      window.removeEventListener('product-updated', handleProductUpdated);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [loadData]);

  useEffect(() => {
    if (!message && !liveNotification) return;
    const timer = window.setTimeout(() => {
      setMessage(null);
      setLiveNotification(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [message, liveNotification]);

  const statistics = useMemo(
    () => calculateLowStockStatistics(alerts, thresholds),
    [alerts, thresholds],
  );
  const filteredAlerts = useMemo(
    () => filterAndSortAlerts(alerts, query, sort, locale),
    [alerts, query, sort, locale],
  );
  const alertPage = useMemo(
    () => paginate(filteredAlerts, page, 9),
    [filteredAlerts, page],
  );

  const saveThreshold = async (productId: number) => {
    const raw = drafts[productId]?.trim();
    const validation = validateMinimumStock(raw || '', locale);
    if (!validation.valid || validation.value === null) {
      setMessage({ type: 'error', text: validation.message });
      return;
    }
    setSavingId(productId);
    try {
      await apiClient.put(`/api/inventory/low-stock/thresholds/${productId}`, {
        minimumStock: validation.value,
      });
      setMessage({
        type: 'success',
        text: tx('Đã cập nhật ngưỡng tồn kho.', 'Minimum stock threshold updated.'),
      });
      await loadData(true);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error
          ? error.message
          : tx('Không thể cập nhật ngưỡng', 'Unable to update threshold'),
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
              {tx('Cảnh báo tồn kho thấp', 'Low Stock Alerts')}
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
              {tx(
                'Theo dõi sản phẩm sắp hết, thiết lập ngưỡng và chủ động lên kế hoạch nhập hàng',
                'Monitor low-stock items, set thresholds, and plan restocking',
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
              {tx('Kho hàng', 'Inventory')}
            </span>
            {canConfigure && (
              <Link href="/owner/products/stock-import/new" className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-slate-950 px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition hover:bg-slate-800 shadow-xs cursor-pointer">
                <Warehouse className="h-4 w-4" /> {tx('Đi đến nhập kho', 'Go to Stock-In')}
              </Link>
            )}
            <button onClick={() => void loadData()} disabled={refreshing} className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 transition hover:bg-slate-50 shadow-2xs disabled:opacity-60 cursor-pointer">
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> {tx('Làm mới', 'Refresh')}
            </button>
          </div>
        </div>

        {(message || liveNotification) && (
          <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${message?.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
            {message?.text || `${liveNotification?.title}: ${liveNotification?.content}`}
          </div>
        )}

        <section className="grid gap-3 sm:grid-cols-3">
          <SummaryCard icon={AlertTriangle} label={tx('Cần nhập thêm', 'Needs Restock')} value={statistics.activeAlerts} tone="amber" />
          <SummaryCard icon={PackageOpen} label={tx('Sản phẩm theo dõi', 'Tracked Products')} value={statistics.trackedProducts} tone="blue" />
          <SummaryCard
            icon={ShieldCheck}
            label={tx('Đã cấu hình ngưỡng', 'Thresholds Set')}
            value={canConfigure ? statistics.configuredProducts : tx('Theo quyền Owner', 'Owner only')}
            tone="emerald"
          />
        </section>

        {canConfigure && (
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
              <h2 className="font-bold text-slate-900">{tx('Cấu hình ngưỡng theo sản phẩm', 'Product Threshold Settings')}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {tx('Cảnh báo xuất hiện khi tồn thực tế nhỏ hơn ngưỡng.', 'Alerts trigger when on-hand stock falls below the threshold.')}
              </p>
            </div>
            {thresholds.length === 0 && !loading ? (
              <div className="flex flex-col items-center px-5 py-9 text-center">
                <div className="mb-3 rounded-2xl bg-blue-50 p-3 text-blue-600"><PackageOpen className="h-6 w-6" /></div>
                <p className="font-bold text-slate-900">{tx('Chưa có sản phẩm để cấu hình', 'No products to configure')}</p>
                <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
                  {tx(
                    'Tạo sản phẩm trước, sau đó bạn có thể đặt mức tồn kho tối thiểu ngay tại đây.',
                    'Create products first, then set minimum stock thresholds here.',
                  )}
                </p>
                <Link href="/owner/products" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800">
                  <PackageOpen className="h-4 w-4" /> {tx('Quản lý sản phẩm', 'Manage Products')}
                </Link>
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] table-fixed text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="w-[29%] px-4 py-3 sm:px-5">{tx('Sản phẩm', 'Product')}</th>
                    <th className="w-[15%] px-3 py-3">{tx('Tồn hiện tại', 'On Hand')}</th>
                    <th className="w-[31%] px-3 py-3">{tx('Ngưỡng tối thiểu', 'Min Threshold')}</th>
                    <th className="w-[25%] px-3 py-3">{tx('Trạng thái', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {thresholds.map((item) => (
                    <tr key={item.productId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 sm:px-5"><p className="truncate font-bold text-slate-900">{item.productName}</p><p className="text-xs text-slate-500">{item.productCode}</p></td>
                      <td className="px-3 py-3 font-semibold">{formatQuantity(item.quantityOnHand, intlLocale)}</td>
                      <td className="px-3 py-3"><div className="flex items-center gap-2"><input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={15} value={drafts[item.productId] ?? ''} onChange={(event) => { const nextValue = event.target.value; if (nextValue === '' || /^\d+$/.test(nextValue)) setDrafts((current) => ({ ...current, [item.productId]: nextValue })); }} placeholder={tx('Chưa đặt', 'Not set')} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-700" /><button aria-label={tx(`Lưu ngưỡng cho ${item.productName}`, `Save threshold for ${item.productName}`)} title={tx('Lưu ngưỡng', 'Save threshold')} onClick={() => void saveThreshold(item.productId)} disabled={savingId === item.productId} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white transition hover:bg-slate-700 disabled:opacity-60"><Save className="h-4 w-4" /></button></div></td>
                      <td className="px-3 py-3"><StatusBadge low={item.lowStock} configured={item.configured} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </section>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-bold text-slate-900">{tx('Sản phẩm cần nhập thêm', 'Products Needing Restock')}</h2>
            </div>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row lg:w-auto">
              <label className="relative min-w-0 flex-1 lg:w-64"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={tx('Tìm mã hoặc tên sản phẩm', 'Search by product code or name')} className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-700" /></label>
              <select value={sort} onChange={(event) => { setSort(event.target.value as LowStockSort); setPage(1); }} aria-label={tx('Sắp xếp cảnh báo', 'Sort alerts')} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-slate-700">
                <option value="URGENCY">{tx('Ưu tiên thiếu nhiều', 'Most Urgent')}</option>
                <option value="NEWEST">{tx('Mới phát hiện', 'Newest')}</option>
                <option value="NAME">{tx('Tên sản phẩm', 'Product Name')}</option>
              </select>
            </div>
          </div>
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">{tx('Đang tải dữ liệu...', 'Loading data...')}</div>
          ) : filteredAlerts.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-12 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-500" />
              <p className="font-bold text-slate-800">
                {query
                  ? tx('Không tìm thấy sản phẩm phù hợp', 'No matching products found')
                  : tx('Không có sản phẩm tồn kho thấp', 'No low-stock products')}
              </p>
              <p className="text-sm text-slate-500">
                {query
                  ? tx('Thử tìm bằng mã hoặc tên sản phẩm khác.', 'Try searching with another code or name.')
                  : tx('Kho hiện đang ở mức an toàn.', 'All stock levels are safe.')}
              </p>
              {query && (
                <button type="button" onClick={() => setQuery('')} className="mt-2 text-sm font-bold text-blue-700 hover:underline">
                  {tx('Xóa bộ lọc', 'Clear filters')}
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
                {alertPage.items.map((alert) => <AlertCard key={alert.id} alert={alert} canConfigure={canConfigure} />)}
              </div>
              {alertPage.pageCount > 1 && (
                <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-slate-500">
                    {tx('Hiển thị', 'Showing')}{' '}
                    <span className="font-bold text-slate-800">{alertPage.from}–{alertPage.to}</span>{' '}
                    {tx('trong', 'of')} {alertPage.totalItems} {tx('cảnh báo', 'alerts')}
                  </p>
                  <div className="flex items-center gap-2">
                    <button type="button" aria-label={tx('Trang trước', 'Previous page')} disabled={alertPage.page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                    <span className="min-w-20 text-center text-xs font-bold text-slate-600">{tx('Trang', 'Page')} {alertPage.page}/{alertPage.pageCount}</span>
                    <button type="button" aria-label={tx('Trang sau', 'Next page')} disabled={alertPage.page === alertPage.pageCount} onClick={() => setPage((current) => Math.min(alertPage.pageCount, current + 1))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, tone }: { icon: typeof AlertTriangle; label: string; value: number | string; tone: 'amber' | 'blue' | 'emerald' }) {
  const colors = { amber: 'bg-amber-50 text-amber-700 border-amber-200', blue: 'bg-blue-50 text-blue-700 border-blue-200', emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  return <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between gap-3"><div className={`inline-flex shrink-0 rounded-xl border p-2.5 ${colors[tone]}`}><Icon className="h-5 w-5" /></div><p className="truncate text-2xl font-black text-slate-950">{value}</p></div><p className="mt-3 text-xs font-semibold leading-5 text-slate-500 sm:text-sm">{label}</p></div>;
}

function StatusBadge({ low, configured }: { low: boolean; configured: boolean }) {
  const { tx } = useI18n();
  if (!configured) return <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">{tx('Chưa cấu hình', 'Not Set')}</span>;
  return low
    ? <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">{tx('Cần nhập hàng', 'Needs Restock')}</span>
    : <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">{tx('An toàn', 'Safe')}</span>;
}

function AlertCard({ alert, canConfigure }: { alert: LowStockAlert; canConfigure: boolean }) {
  const { tx, intlLocale } = useI18n();
  const active = alert.status === 'ACTIVE';
  const severity = stockSeverity(alert);
  const severityText = severity === 'CRITICAL'
    ? tx('Rất thấp', 'Critical')
    : severity === 'HIGH'
    ? tx('Sắp hết', 'High')
    : severity === 'LOW'
    ? tx('Dưới ngưỡng', 'Low')
    : tx('Đã xử lý', 'Resolved');
  const severityClass = severity === 'CRITICAL' ? 'bg-red-100 text-red-700' : severity === 'HIGH' ? 'bg-orange-100 text-orange-700' : severity === 'LOW' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700';
  return (
    <article className={`rounded-xl border p-4 ${active ? 'border-amber-200 bg-amber-50/60' : 'border-slate-200 bg-slate-50'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-black text-slate-900">{alert.productName}</p>
          <p className="text-xs font-semibold text-slate-500">{alert.productCode}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black ${severityClass}`}>{severityText}</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-white p-3">
          <p className="text-[11px] text-slate-500">{tx('Tồn hiện tại', 'On Hand')}</p>
          <p className="mt-1 text-lg font-black text-red-700">{formatQuantity(alert.quantityOnHand, intlLocale)}</p>
        </div>
        <div className="rounded-lg bg-white p-3">
          <p className="text-[11px] text-slate-500">{tx('Ngưỡng', 'Min')}</p>
          <p className="mt-1 text-lg font-black text-slate-900">{formatQuantity(alert.minimumStock, intlLocale)}</p>
        </div>
        <div className="rounded-lg bg-white p-3">
          <p className="text-[11px] text-slate-500">{tx('Thiếu', 'Short')}</p>
          <p className="mt-1 text-lg font-black text-amber-700">{formatQuantity(shortageAmount(alert), intlLocale)}</p>
        </div>
      </div>
      {active && canConfigure && (
        <Link href="/owner/products" className="mt-3 inline-flex text-xs font-bold text-blue-700 hover:underline">
          {tx('Nhập thêm hàng →', 'Restock now →')}
        </Link>
      )}
    </article>
  );
}
