'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft, ChevronRight, Eye, Package, Plus, RefreshCw, Search, X,
} from 'lucide-react';
import { apiClient } from '@/app/lib/apiClient';
import { getStoredLocale, useI18n } from '@/app/lib/i18n';

interface StockImportSummary {
  id: number;
  importCode: string;
  importDate: string;
  status: string;
  totalAmount: number;
  note: string;
  createdByName: string;
  items: { productName: string; quantity: number; unitName: string }[];
}

interface PageResponse {
  content: StockImportSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

const STATUS_MAP: Record<string, { vi: string; en: string; color: string }> = {
  DRAFT: { vi: 'Nháp', en: 'Draft', color: 'bg-amber-100 text-amber-700' },
  CONFIRMED: { vi: 'Đã nhập kho', en: 'Confirmed', color: 'bg-emerald-100 text-emerald-700' },
};

export default function StockImportListPage() {
  const { tx, intlLocale } = useI18n();
  const [data, setData] = useState<PageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('size', '20');
      if (keyword.trim()) params.set('keyword', keyword.trim());
      const result = await apiClient.get<PageResponse>(`/api/stock-imports?${params}`);
      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : getStoredLocale() === 'en'
            ? 'Failed to load stock import list'
            : 'Không thể tải danh sách phiếu nhập',
      );
    } finally {
      setLoading(false);
    }
  }, [page, keyword]);

  useEffect(() => { void load(); }, [load]);

  const fmt = (n: number) => n.toLocaleString(intlLocale, { maximumFractionDigits: 0 });
  const fmtDate = (s: string) => {
    if (!s) return '—';
    const d = new Date(s);
    return d.toLocaleDateString(intlLocale, { day: '2-digit', month: '2-digit', year: 'numeric' })
      + ' ' + d.toLocaleTimeString(intlLocale, { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Page Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
              {tx('Phiếu nhập kho', 'Stock Imports')}
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
              {tx('Tạo phiếu nhập kho mới, xem lịch sử và xác nhận cập nhật tồn kho', 'Create stock imports, view history, and confirm inventory updates')}
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
              {tx('Nhập kho', 'Stock Import')}
            </span>
            <Link
              href="/owner/products/stock-import/new"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 transition shadow-xs cursor-pointer"
            >
              <Plus className="h-4 w-4" /> {tx('Tạo phiếu nhập kho', 'New Stock Import')}
            </Link>
          </div>
        </div>

        {/* Search */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={tx('Tìm theo mã phiếu...', 'Search by import code...')}
                value={keyword}
                onChange={(e) => { setKeyword(e.target.value); setPage(0); }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-slate-400 focus:bg-white transition"
              />
              {keyword && (
                <button onClick={() => { setKeyword(''); setPage(0); }}
                  aria-label={tx('Xóa tìm kiếm', 'Clear search')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button onClick={load} disabled={loading} title={tx('Tải lại', 'Refresh')}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50 shadow-2xs">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-sm text-slate-400">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> {tx('Đang tải...', 'Loading...')}
            </div>
          ) : !data || data.content.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-sm text-slate-400">
              <Package className="mb-3 h-10 w-10 text-slate-300" />
              {tx('Chưa có phiếu nhập kho nào', 'No stock imports yet')}
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">{tx('Mã phiếu', 'Import Code')}</th>
                    <th className="px-5 py-3">{tx('Ngày nhập', 'Import Date')}</th>
                    <th className="px-5 py-3">{tx('Trạng thái', 'Status')}</th>
                    <th className="px-5 py-3">{tx('Số SP', 'Items')}</th>
                    <th className="px-5 py-3 text-right">{tx('Tổng tiền', 'Total Amount')}</th>
                    <th className="px-5 py-3">{tx('Người tạo', 'Created By')}</th>
                    <th className="px-5 py-3 text-center">{tx('Thao tác', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.content.map((row) => {
                    const st = STATUS_MAP[row.status];
                    const stLabel = st ? tx(st.vi, st.en) : row.status;
                    const stColor = st ? st.color : 'bg-slate-100 text-slate-600';
                    return (
                      <tr key={row.id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-3.5 font-mono font-bold text-slate-900">{row.importCode}</td>
                        <td className="px-5 py-3.5 text-slate-600">{fmtDate(row.importDate)}</td>
                        <td className="px-5 py-3.5">
                          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${stColor}`}>
                            {stLabel}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{row.items?.length || 0} {tx('SP', 'items')}</td>
                        <td className="px-5 py-3.5 text-right font-bold text-slate-900">{fmt(row.totalAmount)} {tx('đ', 'VND')}</td>
                        <td className="px-5 py-3.5 text-slate-600">{row.createdByName}</td>
                        <td className="px-5 py-3.5 text-center">
                          <Link href={`/owner/products/stock-import/${row.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 transition">
                            <Eye className="h-3 w-3" /> {tx('Xem', 'View')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Pagination */}
              {data.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
                  <p className="text-xs text-slate-500">
                    {tx(
                      `Trang ${data.page + 1} / ${data.totalPages} (${data.totalElements} phiếu)`,
                      `Page ${data.page + 1} / ${data.totalPages} (${data.totalElements} receipts)`,
                    )}
                  </p>
                  <div className="flex gap-1.5">
                    <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={data.first}
                      aria-label={tx('Trang trước', 'Previous page')}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-40 cursor-pointer">
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button onClick={() => setPage((p) => p + 1)} disabled={data.last}
                      aria-label={tx('Trang sau', 'Next page')}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-40 cursor-pointer">
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
