'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Boxes, CheckCircle2, ChevronLeft, ChevronRight,
  PackageX, RefreshCw, Search, Warehouse, Scale, X,
} from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import { isOwner } from '../lib/roles';
import {
  calculateCurrentStockStatistics,
  filterAndSortCurrentStock,
  paginateCurrentStock,
  type CurrentStockListItem,
  type CurrentStockSort,
} from '../lib/currentStockViewModel';
import {
  InventoryAdjustmentModal,
  type SelectedProductInfo,
} from './InventoryAdjustmentModal';
import { useI18n } from '../lib/i18n';

interface CurrentStockBalanceDashboardProps {
  readOnly?: boolean;
  hideHeader?: boolean;
}

export default function CurrentStockBalanceDashboard({
  readOnly = false,
  hideHeader = false,
}: CurrentStockBalanceDashboardProps) {
  const { tx, intlLocale } = useI18n();
  const [items, setItems] = useState<CurrentStockListItem[]>([]);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<CurrentStockSort>('NAME');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const formatQuantity = useCallback(
    (value: number) => new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 3 }).format(value),
    [intlLocale],
  );

  const formatUpdatedAt = useCallback(
    (value: string | null) => {
      if (!value) return tx('Chưa phát sinh', 'No activity yet');
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return '—';
      return new Intl.DateTimeFormat(intlLocale, {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(date);
    },
    [intlLocale, tx],
  );

  // Adjustment Modal state
  const [adjustmentModalOpen, setAdjustmentModalOpen] = useState(false);
  const [adjustingProduct, setAdjustingProduct] = useState<SelectedProductInfo | null>(null);

  // Check role: only owner can adjust stock if not readOnly
  const [isOwnerUser, setIsOwnerUser] = useState(false);
  useEffect(() => {
    setIsOwnerUser(isOwner());
  }, []);

  const canAdjust = !readOnly && isOwnerUser;

  const loadBalances = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    try {
      const data = await apiClient.get<CurrentStockListItem[]>('/api/inventory/balances');
      setItems(Array.isArray(data) ? data : []);
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error
        ? loadError.message
        : tx('Không thể tải dữ liệu tồn kho hiện tại.', 'Unable to load current stock balances.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tx]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void loadBalances(), 0);
    const refreshTimer = window.setInterval(() => void loadBalances(true), 30_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(refreshTimer);
    };
  }, [loadBalances]);

  useEffect(() => {
    const refresh = () => void loadBalances(true);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('product-updated', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.removeEventListener('product-updated', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [loadBalances]);

  const statistics = useMemo(() => calculateCurrentStockStatistics(items), [items]);
  const filteredItems = useMemo(
    () => filterAndSortCurrentStock(items, query, sort),
    [items, query, sort],
  );
  const pageData = useMemo(
    () => paginateCurrentStock(filteredItems, page, 10),
    [filteredItems, page],
  );

  const mainContent = (
    <div className="space-y-6">
      {/* Page Title Header (only when not hidden) */}
      {!hideHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
              {tx('Tồn kho hiện tại', 'Current Stock')}
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
              {tx(
                'Theo dõi số lượng thực tế của từng sản phẩm theo đơn vị cơ sở',
                'Track actual product quantities in base units',
              )}
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
              {tx('Kho hàng', 'Inventory')}
            </span>
            {canAdjust && (
              <button
                type="button"
                onClick={() => {
                  setAdjustingProduct(null);
                  setAdjustmentModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-purple-700 transition cursor-pointer"
              >
                <Scale className="h-4 w-4" />
                {tx('Điều chỉnh tồn kho', 'Adjust Stock')}
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadBalances()}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {tx('Làm mới', 'Refresh')}
            </button>
          </div>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          <span>{error}</span>
          <button type="button" onClick={() => void loadBalances()} className="font-bold underline cursor-pointer">
            {tx('Thử lại', 'Retry')}
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-slate-100 p-3 text-slate-700">
              <Boxes className="h-5 w-5" />
            </div>
            <span className="text-3xl font-black text-slate-950">{statistics.totalProducts}</span>
          </div>
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-400">
            {tx('Sản phẩm đang hoạt động', 'Active Products')}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <span className="text-3xl font-black text-emerald-700">{statistics.inStockProducts}</span>
          </div>
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-400">
            {tx('Còn hàng', 'In Stock')}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-rose-50 p-3 text-rose-600">
              <PackageX className="h-5 w-5" />
            </div>
            <span className="text-3xl font-black text-rose-600">{statistics.outOfStockProducts}</span>
          </div>
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-400">
            {tx('Hết hàng', 'Out of Stock')}
          </p>
        </div>
      </section>

      {/* Search & Sort Filter */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setPage(1); }}
              placeholder={tx('Tìm mã, tên hoặc danh mục...', 'Search code, name, or category...')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm outline-none transition focus:border-slate-400 focus:bg-white"
            />
            {query && (
              <button
                type="button"
                onClick={() => { setQuery(''); setPage(1); }}
                aria-label={tx('Xóa tìm kiếm', 'Clear search')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {hideHeader && canAdjust && (
              <button
                type="button"
                onClick={() => {
                  setAdjustingProduct(null);
                  setAdjustmentModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-purple-700 transition cursor-pointer shrink-0"
              >
                <Scale className="h-4 w-4" />
                {tx('Điều chỉnh tồn kho', 'Adjust Stock')}
              </button>
            )}
            {hideHeader && (
              <button
                type="button"
                onClick={() => void loadBalances()}
                disabled={refreshing}
                title={tx('Làm mới dữ liệu', 'Refresh data')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
            <select
              value={sort}
              onChange={(event) => { setSort(event.target.value as CurrentStockSort); setPage(1); }}
              aria-label={tx('Sắp xếp tồn kho', 'Sort stock')}
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none transition focus:border-slate-400 focus:bg-white cursor-pointer"
            >
              <option value="NAME">{tx('Tên sản phẩm (A-Z)', 'Product Name (A-Z)')}</option>
              <option value="QUANTITY_ASC">{tx('Tồn ít nhất', 'Lowest Stock')}</option>
              <option value="UPDATED_DESC">{tx('Cập nhật mới nhất', 'Recently Updated')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-sm text-slate-400">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> {tx('Đang tải dữ liệu tồn kho...', 'Loading stock balances...')}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Warehouse className="mb-3 h-10 w-10 text-slate-300" />
            <p className="font-bold text-slate-800">
              {query
                ? tx('Không tìm thấy sản phẩm phù hợp', 'No matching products found')
                : tx('Chưa có sản phẩm đang hoạt động', 'No active products yet')}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {query
                ? tx('Thử từ khóa khác hoặc xóa bộ lọc.', 'Try another keyword or clear filters.')
                : tx('Dữ liệu sẽ xuất hiện sau khi hộ kinh doanh có sản phẩm.', 'Data will appear once products are added.')}
            </p>
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-3 inline-flex items-center rounded-lg bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 transition cursor-pointer"
              >
                {tx('Xóa bộ lọc', 'Clear filters')}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">{tx('Sản phẩm', 'Product')}</th>
                    <th className="px-5 py-3.5">{tx('Danh mục', 'Category')}</th>
                    <th className="px-5 py-3.5">{tx('Đơn vị', 'Unit')}</th>
                    <th className="px-5 py-3.5 text-right">{tx('Tồn hiện tại', 'On Hand')}</th>
                    <th className="px-5 py-3.5">{tx('Trạng thái', 'Status')}</th>
                    <th className="px-5 py-3.5">{tx('Cập nhật', 'Updated')}</th>
                    {canAdjust && <th className="px-5 py-3.5 text-right">{tx('Thao tác', 'Action')}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {pageData.items.map((item) => (
                    <tr key={item.productId} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-slate-900">{item.productName}</p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-slate-400">{item.productCode}</p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {item.categoryName ? (
                          <span className="inline-block rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                            {item.categoryName}
                          </span>
                        ) : (
                          <span className="text-slate-400">{tx('Chưa phân loại', 'Uncategorized')}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 font-medium">{item.baseUnitName || '—'}</td>
                      <td className="px-5 py-3.5 text-right">
                        <span className={`font-black text-base ${item.quantityOnHand > 0 ? 'text-slate-950' : 'text-rose-600'}`}>
                          {formatQuantity(item.quantityOnHand)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5"><StockStatus quantity={item.quantityOnHand} /></td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">{formatUpdatedAt(item.updatedAt)}</td>
                      {canAdjust && (
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustingProduct({
                                id: item.productId,
                                productCode: item.productCode,
                                productName: item.productName,
                                baseUnitName: item.baseUnitName,
                                baseUnitId: item.baseUnitId,
                                quantityOnHand: item.quantityOnHand,
                              });
                              setAdjustmentModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-700 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Scale className="h-3.5 w-3.5" />
                            {tx('Điều chỉnh', 'Adjust')}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile View */}
            <div className="grid gap-3 p-4 md:hidden">
              {pageData.items.map((item) => (
                <article key={item.productId} className="rounded-xl border border-slate-200 p-4 bg-white shadow-2xs">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-black text-slate-900">{item.productName}</p>
                      <p className="text-xs font-semibold text-slate-400 font-mono mt-0.5">
                        {item.productCode} · {item.categoryName || tx('Chưa phân loại', 'Uncategorized')}
                      </p>
                    </div>
                    <StockStatus quantity={item.quantityOnHand} />
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-4 border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {tx('Tồn hiện tại', 'On Hand')}
                      </p>
                      <p className={`mt-0.5 text-xl font-black ${item.quantityOnHand > 0 ? 'text-slate-950' : 'text-rose-600'}`}>
                        {formatQuantity(item.quantityOnHand)} <span className="text-xs font-semibold text-slate-500">{item.baseUnitName || ''}</span>
                      </p>
                    </div>
                    <div className="text-right flex flex-col items-end gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {tx('Cập nhật', 'Updated')}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-600">{formatUpdatedAt(item.updatedAt)}</p>
                      </div>
                      {canAdjust && (
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustingProduct({
                              id: item.productId,
                              productCode: item.productCode,
                              productName: item.productName,
                              baseUnitName: item.baseUnitName,
                              baseUnitId: item.baseUnitId,
                              quantityOnHand: item.quantityOnHand,
                            });
                            setAdjustmentModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-700 hover:bg-purple-100 transition cursor-pointer"
                        >
                          <Scale className="h-3 w-3" />
                          {tx('Điều chỉnh', 'Adjust')}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Pagination */}
            {pageData.pageCount > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 bg-slate-50/40">
                <p className="text-xs text-slate-500 font-medium">
                  {tx('Hiển thị', 'Showing')}{' '}
                  <span className="font-bold text-slate-800">{pageData.from}–{pageData.to}</span>{' '}
                  {tx('trong tổng số', 'of')}{' '}
                  <span className="font-bold text-slate-800">{pageData.totalItems}</span>{' '}
                  {tx('sản phẩm', 'products')}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={tx('Trang trước', 'Previous page')}
                    disabled={pageData.page === 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40 transition cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="min-w-16 text-center text-xs font-bold text-slate-600">
                    {tx('Trang', 'Page')} {pageData.page} / {pageData.pageCount}
                  </span>
                  <button
                    type="button"
                    aria-label={tx('Trang sau', 'Next page')}
                    disabled={pageData.page === pageData.pageCount}
                    onClick={() => setPage((current) => Math.min(pageData.pageCount, current + 1))}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40 transition cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Stock Adjustment Modal */}
      <InventoryAdjustmentModal
        isOpen={adjustmentModalOpen}
        onClose={() => setAdjustmentModalOpen(false)}
        initialProduct={adjustingProduct}
        onSuccess={() => void loadBalances(true)}
      />
    </div>
  );

  if (hideHeader) {
    return mainContent;
  }

  return (
    <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
      <div className="mx-auto max-w-7xl">
        {mainContent}
      </div>
    </div>
  );
}

function StockStatus({ quantity }: { quantity: number }) {
  const { tx } = useI18n();
  return quantity > 0 ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      {tx('Còn hàng', 'In Stock')}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
      {tx('Hết hàng', 'Out of Stock')}
    </span>
  );
}
