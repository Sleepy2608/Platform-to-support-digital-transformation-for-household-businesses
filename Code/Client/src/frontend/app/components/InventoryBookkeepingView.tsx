'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen, Printer, Download, Search, Calendar,
  RefreshCw, AlertCircle, FileSpreadsheet, Loader2, ArrowRight
} from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import {
  InventoryLedgerData,
  InventoryBookkeepingSummary,
  formatCurrency,
  formatQuantity,
  formatDateOnly,
  downloadCsv,
  generateLedgerCsv,
  generateSummaryCsv,
} from '../lib/inventoryBookkeepingViewModel';
import { useI18n } from '../lib/i18n';

interface ProductPickerItem {
  id: number;
  productCode: string;
  productName: string;
  baseUnitName?: string;
}

export function InventoryBookkeepingView() {
  const { locale, tx } = useI18n();
  // Mode: 'LEDGER' (Sổ chi tiết) or 'SUMMARY' (Tổng hợp nhập xuất tồn)
  const [viewMode, setViewMode] = useState<'LEDGER' | 'SUMMARY'>('LEDGER');

  // Product Selection for Ledger
  const [selectedProduct, setSelectedProduct] = useState<ProductPickerItem | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState<ProductPickerItem[]>([]);
  const [searchingProduct, setSearchingProduct] = useState(false);

  // Date filters (defaults to current month)
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });

  // Data states
  const [ledgerData, setLedgerData] = useState<InventoryLedgerData | null>(null);
  const [summaryData, setSummaryData] = useState<InventoryBookkeepingSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Initial load: pick the first active product if none selected
  useEffect(() => {
    const fetchInitialProduct = async () => {
      try {
        const res = await apiClient.get<{ content?: ProductPickerItem[]; data?: ProductPickerItem[] }>(
          '/api/products?status=ACTIVE&size=1'
        );
        const list = res.content || res.data || [];
        if (list.length > 0 && !selectedProduct) {
          setSelectedProduct({
            id: list[0].id,
            productCode: list[0].productCode,
            productName: list[0].productName,
            baseUnitName: list[0].baseUnitName,
          });
        }
      } catch {
        // Ignored
      }
    };
    void fetchInitialProduct();
  }, []);

  // Product autocomplete search
  useEffect(() => {
    if (!productQuery.trim()) {
      setProductResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingProduct(true);
      try {
        const res = await apiClient.get<{ content?: ProductPickerItem[]; data?: ProductPickerItem[] }>(
          `/api/products?keyword=${encodeURIComponent(productQuery.trim())}&status=ACTIVE&size=5`
        );
        setProductResults(res.content || res.data || []);
      } catch {
        setProductResults([]);
      } finally {
        setSearchingProduct(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [productQuery]);

  // Load Ledger
  const fetchLedger = useCallback(async () => {
    if (!selectedProduct) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        productId: String(selectedProduct.id),
      });
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const data = await apiClient.get<InventoryLedgerData>(
        `/api/inventory/bookkeeping/ledger?${params.toString()}`
      );
      setLedgerData(data);
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : tx('Không thể tải dữ liệu Sổ kho S2-HKD.', 'Unable to load S2-HKD Inventory Ledger.'));
      setLedgerData(null);
    } finally {
      setLoading(false);
    }
  }, [selectedProduct, startDate, endDate, tx]);

  // Load Summary
  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const data = await apiClient.get<InventoryBookkeepingSummary>(
        `/api/inventory/bookkeeping/summary?${params.toString()}`
      );
      setSummaryData(data);
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : tx('Không thể tải báo cáo tổng hợp sổ kho.', 'Unable to load inventory summary report.'));
      setSummaryData(null);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, tx]);

  // Fetch when viewMode, product, or dates change
  useEffect(() => {
    if (viewMode === 'LEDGER') {
      if (selectedProduct) void fetchLedger();
    } else {
      void fetchSummary();
    }
  }, [viewMode, selectedProduct, fetchLedger, fetchSummary]);

  // Handle Export CSV
  const handleExportCsv = () => {
    if (viewMode === 'LEDGER' && ledgerData) {
      const csv = generateLedgerCsv(ledgerData, locale);
      const filename = `So-kho-S2-HKD_${ledgerData.productCode}_${startDate}_${endDate}.csv`;
      downloadCsv(filename, csv);
    } else if (viewMode === 'SUMMARY' && summaryData) {
      const csv = generateSummaryCsv(summaryData, locale);
      const filename = `Tong-hop-so-kho-S2-HKD_${startDate}_${endDate}.csv`;
      downloadCsv(filename, csv);
    }
  };

  // Handle Print
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Print-specific stylesheet */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #print-area, #print-area * {
            visibility: visible;
          }
          #print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 20px;
            background: white !important;
            color: black !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Control Bar (Hidden when printing) */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          {/* Mode Switcher */}
          <div className="flex rounded-xl bg-slate-100 p-1 w-fit">
            <button
              type="button"
              onClick={() => setViewMode('LEDGER')}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                viewMode === 'LEDGER'
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              {tx('Sổ chi tiết hàng hóa (Mẫu S2-HKD)', 'Detailed Ledger (Form S2-HKD)')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('SUMMARY')}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
                viewMode === 'SUMMARY'
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              {tx('Bảng tổng hợp nhập - xuất - tồn', 'In-Out-Balance Summary')}
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handlePrint}
              disabled={loading || (viewMode === 'LEDGER' && !ledgerData) || (viewMode === 'SUMMARY' && !summaryData)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition disabled:opacity-50"
            >
              <Printer className="h-4 w-4 text-slate-500" />
              {tx('In sổ (A4)', 'Print (A4)')}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={loading || (viewMode === 'LEDGER' && !ledgerData) || (viewMode === 'SUMMARY' && !summaryData)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 transition disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {tx('Xuất Excel (CSV)', 'Export CSV')}
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
          {/* Product selector for Ledger */}
          {viewMode === 'LEDGER' && (
            <div className="relative">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                {tx('Chọn sản phẩm xem sổ', 'Select Product')}
              </label>
              {selectedProduct ? (
                <div className="flex items-center justify-between rounded-xl border border-slate-300 bg-slate-50/80 px-3.5 py-2">
                  <div className="min-w-0 pr-2">
                    <p className="truncate text-xs font-bold text-slate-900">{selectedProduct.productName}</p>
                    <p className="text-[11px] font-semibold text-slate-500">{selectedProduct.productCode}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setSelectedProduct(null); setProductQuery(''); }}
                    className="text-xs font-bold text-purple-600 hover:underline shrink-0"
                  >
                    {tx('Đổi', 'Change')}
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder={tx('Tìm theo tên hoặc mã SP...', 'Search by name or code...')}
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs font-semibold outline-none focus:border-purple-600"
                  />
                  {searchingProduct && (
                    <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-slate-400" />
                  )}
                  {productResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-20 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                      {productResults.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedProduct(p);
                            setProductResults([]);
                            setProductQuery('');
                          }}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-center justify-between border-b border-slate-100 last:border-b-0"
                        >
                          <div>
                            <p className="font-bold text-slate-900">{p.productName}</p>
                            <p className="text-[10px] text-slate-500">{p.productCode}</p>
                          </div>
                          <span className="text-[10px] text-slate-400">{p.baseUnitName || ''}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Start Date */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              {tx('Từ ngày', 'From Date')}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-purple-600"
            />
          </div>

          {/* End Date */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              {tx('Đến ngày', 'To Date')}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-purple-600"
            />
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-center gap-2.5">
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Content Area (Covered by #print-area for window.print) */}
      <div id="print-area" className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        {loading ? (
          <div className="py-24 text-center">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-purple-600 border-r-transparent" />
            <p className="mt-3 text-sm font-semibold text-slate-500">
              {tx('Đang lập sổ kho kế toán...', 'Generating inventory ledger...')}
            </p>
          </div>
        ) : viewMode === 'LEDGER' ? (
          ledgerData ? (
            /* --- LEDGER VIEW (MẪU S2-HKD) --- */
            <div className="space-y-6">
              {/* Header Standard S2-HKD */}
              <div className="text-center space-y-1 border-b border-slate-200 pb-5">
                <div className="flex flex-col sm:flex-row justify-between text-left text-xs text-slate-600 mb-2">
                  <div>
                    <p><strong>{tx('Hộ kinh doanh:', 'Household Business:')}</strong> {ledgerData.businessName || '—'}</p>
                    <p><strong>{tx('Địa chỉ:', 'Address:')}</strong> {ledgerData.businessAddress || '—'}</p>
                    <p><strong>{tx('Mã số thuế:', 'Tax Code:')}</strong> {ledgerData.taxCode || '—'}</p>
                  </div>
                  <div className="text-right mt-2 sm:mt-0">
                    <p className="font-bold text-slate-900">{tx('Mẫu số S2-HKD', 'Form S2-HKD')}</p>
                    <p className="text-[11px] text-slate-500 italic max-w-xs">
                      {tx(
                        '(Ban hành kèm theo Thông tư 88/2021/TT-BTC ngày 11/10/2021 của Bộ trưởng Bộ Tài chính)',
                        '(Issued with Circular 88/2021/TT-BTC dated 11/10/2021 by the Minister of Finance)',
                      )}
                    </p>
                  </div>
                </div>

                <h1 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">
                  {tx(
                    'SỔ CHI TIẾT VẬT LIỆU, DỤNG CỤ, SẢN PHẨM, HÀNG HÓA',
                    'DETAILED INVENTORY LEDGER (MATERIALS, SUPPLIES, PRODUCTS & GOODS)',
                  )}
                </h1>
                <p className="text-sm font-semibold text-slate-700">
                  {tx('Tên hàng hóa:', 'Product:')}{' '}
                  <span className="text-purple-700 uppercase font-bold">{ledgerData.productName}</span> |{' '}
                  {tx('Mã số:', 'Code:')} <strong>{ledgerData.productCode}</strong> |{' '}
                  {tx('ĐVT:', 'Unit:')} <strong>{ledgerData.unitName}</strong>
                </p>
                <p className="text-xs text-slate-500 italic">
                  {tx('Kỳ báo cáo: Từ', 'Period: From')} {formatDateOnly(ledgerData.startDate, locale)}{' '}
                  {tx('đến', 'to')} {formatDateOnly(ledgerData.endDate, locale)}
                </p>
              </div>

              {/* S2-HKD Accounting Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 text-center font-bold">
                      <th colSpan={2} className="border border-slate-300 p-2">{tx('Chứng từ', 'Voucher')}</th>
                      <th rowSpan={2} className="border border-slate-300 p-2 min-w-[160px]">{tx('Diễn giải', 'Description')}</th>
                      <th rowSpan={2} className="border border-slate-300 p-2">{tx('ĐVT', 'Unit')}</th>
                      <th rowSpan={2} className="border border-slate-300 p-2">{tx('Đơn giá', 'Unit Cost')}</th>
                      <th colSpan={2} className="border border-slate-300 p-2">{tx('Nhập', 'Stock In')}</th>
                      <th colSpan={2} className="border border-slate-300 p-2">{tx('Xuất', 'Stock Out')}</th>
                      <th colSpan={2} className="border border-slate-300 p-2">{tx('Tồn', 'Balance')}</th>
                      <th rowSpan={2} className="border border-slate-300 p-2">{tx('Ghi chú', 'Type')}</th>
                    </tr>
                    <tr className="bg-slate-100 text-slate-700 text-center font-bold">
                      <th className="border border-slate-300 p-1.5 min-w-[85px]">{tx('Số hiệu (A)', 'No. (A)')}</th>
                      <th className="border border-slate-300 p-1.5 min-w-[80px]">{tx('Ngày (B)', 'Date (B)')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Số lượng (2)', 'Qty (2)')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Thành tiền (3)', 'Amount (3)')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Số lượng (4)', 'Qty (4)')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Thành tiền (5)', 'Amount (5)')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Số lượng (6)', 'Qty (6)')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Thành tiền (7)', 'Amount (7)')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Opening Balance Row */}
                    <tr className="bg-slate-50 font-bold text-slate-900">
                      <td className="border border-slate-300 p-2 text-center">—</td>
                      <td className="border border-slate-300 p-2 text-center">—</td>
                      <td className="border border-slate-300 p-2">{tx('Số dư đầu kỳ', 'Opening Balance')}</td>
                      <td className="border border-slate-300 p-2 text-center">{ledgerData.unitName}</td>
                      <td className="border border-slate-300 p-2 text-right">{formatCurrency(ledgerData.openingUnitCost, locale)}</td>
                      <td className="border border-slate-300 p-2 text-right">—</td>
                      <td className="border border-slate-300 p-2 text-right">—</td>
                      <td className="border border-slate-300 p-2 text-right">—</td>
                      <td className="border border-slate-300 p-2 text-right">—</td>
                      <td className="border border-slate-300 p-2 text-right text-purple-900 font-black">
                        {formatQuantity(ledgerData.openingQuantity, locale)}
                      </td>
                      <td className="border border-slate-300 p-2 text-right text-purple-900 font-black">
                        {formatCurrency(ledgerData.openingAmount, locale)}
                      </td>
                      <td className="border border-slate-300 p-2 text-center">—</td>
                    </tr>

                    {/* Transaction Rows */}
                    {ledgerData.entries.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="border border-slate-300 py-6 text-center text-slate-400 italic">
                          {tx('Không có giao dịch phát sinh trong kỳ báo cáo này', 'No transactions recorded during this period')}
                        </td>
                      </tr>
                    ) : (
                      ledgerData.entries.map((entry, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/60 transition">
                          <td className="border border-slate-300 p-2 text-center font-semibold text-slate-800 whitespace-nowrap">
                            {entry.referenceCode || entry.voucherNo}
                          </td>
                          <td className="border border-slate-300 p-2 text-center whitespace-nowrap">
                            {formatDateOnly(entry.voucherDate, locale)}
                          </td>
                          <td className="border border-slate-300 p-2">{entry.description}</td>
                          <td className="border border-slate-300 p-2 text-center">{entry.unitName}</td>
                          <td className="border border-slate-300 p-2 text-right">
                            {entry.unitCost ? formatCurrency(entry.unitCost, locale) : '—'}
                          </td>
                          <td className="border border-slate-300 p-2 text-right font-semibold text-emerald-700">
                            {entry.importQuantity > 0 ? formatQuantity(entry.importQuantity, locale) : '—'}
                          </td>
                          <td className="border border-slate-300 p-2 text-right text-emerald-700">
                            {entry.importAmount > 0 ? formatCurrency(entry.importAmount, locale) : '—'}
                          </td>
                          <td className="border border-slate-300 p-2 text-right font-semibold text-amber-700">
                            {entry.exportQuantity > 0 ? formatQuantity(entry.exportQuantity, locale) : '—'}
                          </td>
                          <td className="border border-slate-300 p-2 text-right text-amber-700">
                            {entry.exportAmount > 0 ? formatCurrency(entry.exportAmount, locale) : '—'}
                          </td>
                          <td className="border border-slate-300 p-2 text-right font-bold text-slate-900">
                            {formatQuantity(entry.balanceAfterQuantity, locale)}
                          </td>
                          <td className="border border-slate-300 p-2 text-right text-slate-900">
                            {formatCurrency(entry.balanceAfterValue, locale)}
                          </td>
                          <td className="border border-slate-300 p-2 text-center text-[11px] text-slate-500">
                            {entry.transactionType}
                          </td>
                        </tr>
                      ))
                    )}

                    {/* Total Row */}
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <td colSpan={2} className="border border-slate-300 p-2 text-center">—</td>
                      <td className="border border-slate-300 p-2">{tx('Cộng phát sinh trong kỳ', 'Total Period Movements')}</td>
                      <td className="border border-slate-300 p-2 text-center">{ledgerData.unitName}</td>
                      <td className="border border-slate-300 p-2 text-center">—</td>
                      <td className="border border-slate-300 p-2 text-right text-emerald-800 font-black">
                        {formatQuantity(ledgerData.totalImportQuantity, locale)}
                      </td>
                      <td className="border border-slate-300 p-2 text-right text-emerald-800 font-black">
                        {formatCurrency(ledgerData.totalImportAmount, locale)}
                      </td>
                      <td className="border border-slate-300 p-2 text-right text-amber-800 font-black">
                        {formatQuantity(ledgerData.totalExportQuantity, locale)}
                      </td>
                      <td className="border border-slate-300 p-2 text-right text-amber-800 font-black">
                        {formatCurrency(ledgerData.totalExportAmount, locale)}
                      </td>
                      <td colSpan={3} className="border border-slate-300 p-2 text-center">—</td>
                    </tr>

                    {/* Closing Balance Row */}
                    <tr className="bg-purple-50/70 font-black text-purple-950">
                      <td colSpan={2} className="border border-slate-300 p-2 text-center">—</td>
                      <td className="border border-slate-300 p-2">{tx('Số dư cuối kỳ', 'Closing Balance')}</td>
                      <td className="border border-slate-300 p-2 text-center">{ledgerData.unitName}</td>
                      <td className="border border-slate-300 p-2 text-right">{formatCurrency(ledgerData.closingUnitCost, locale)}</td>
                      <td colSpan={4} className="border border-slate-300 p-2 text-center">—</td>
                      <td className="border border-slate-300 p-2 text-right text-base text-purple-700">
                        {formatQuantity(ledgerData.closingQuantity, locale)}
                      </td>
                      <td className="border border-slate-300 p-2 text-right text-base text-purple-700">
                        {formatCurrency(ledgerData.closingAmount, locale)}
                      </td>
                      <td className="border border-slate-300 p-2 text-center">—</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Signature Section */}
              <div className="pt-8 grid grid-cols-2 text-center text-xs">
                <div>
                  <p className="font-bold text-slate-800">{tx('Người ghi sổ', 'Bookkeeper')}</p>
                  <p className="text-slate-400 italic text-[11px] mt-0.5">{tx('(Ký, họ tên)', '(Signature, full name)')}</p>
                </div>
                <div>
                  <p className="italic text-slate-500 mb-1">
                    {tx('Ngày ..... tháng ..... năm 20....', 'Date ..... / ..... / 20....')}
                  </p>
                  <p className="font-bold text-slate-800">{tx('Chủ hộ kinh doanh', 'Business Owner')}</p>
                  <p className="text-slate-400 italic text-[11px] mt-0.5">
                    {tx('(Ký, họ tên, đóng dấu nếu có)', '(Signature, full name, stamp if any)')}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center text-slate-500">
              {tx(
                'Vui lòng chọn sản phẩm để hiển thị Sổ chi tiết Mẫu S2-HKD.',
                'Please select a product to view the Form S2-HKD Detailed Ledger.',
              )}
            </div>
          )
        ) : (
          /* --- SUMMARY VIEW (TỔNG HỢP NHẬP XUẤT TỒN) --- */
          summaryData ? (
            <div className="space-y-6">
              {/* Summary Header */}
              <div className="text-center space-y-1 border-b border-slate-200 pb-5">
                <div className="flex flex-col sm:flex-row justify-between text-left text-xs text-slate-600 mb-2">
                  <div>
                    <p><strong>{tx('Hộ kinh doanh:', 'Household Business:')}</strong> {summaryData.businessName || '—'}</p>
                    <p><strong>{tx('Địa chỉ:', 'Address:')}</strong> {summaryData.businessAddress || '—'}</p>
                    <p><strong>{tx('Mã số thuế:', 'Tax Code:')}</strong> {summaryData.taxCode || '—'}</p>
                  </div>
                  <div className="text-right mt-2 sm:mt-0">
                    <p className="font-bold text-slate-900">{tx('Báo cáo Mẫu S2-HKD', 'Form S2-HKD Report')}</p>
                    <p className="text-[11px] text-slate-500 italic">
                      {tx('Tổng hợp xuất - nhập - tồn kho', 'Inventory in-out-balance summary')}
                    </p>
                  </div>
                </div>

                <h1 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">
                  {tx('BÁO CÁO TỔNG HỢP NHẬP - XUẤT - TỒN KHO', 'INVENTORY IN - OUT - BALANCE SUMMARY REPORT')}
                </h1>
                <p className="text-xs text-slate-500 italic">
                  {tx('Kỳ báo cáo: Từ', 'Period: From')} {formatDateOnly(summaryData.startDate, locale)}{' '}
                  {tx('đến', 'to')} {formatDateOnly(summaryData.endDate, locale)}
                </p>
              </div>

              {/* Summary Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 text-center font-bold">
                      <th rowSpan={2} className="border border-slate-300 p-2">{tx('STT', 'No.')}</th>
                      <th rowSpan={2} className="border border-slate-300 p-2">{tx('Mã SP', 'Code')}</th>
                      <th rowSpan={2} className="border border-slate-300 p-2 min-w-[150px]">{tx('Tên hàng hóa', 'Product Name')}</th>
                      <th rowSpan={2} className="border border-slate-300 p-2">{tx('ĐVT', 'Unit')}</th>
                      <th colSpan={2} className="border border-slate-300 p-2">{tx('Đầu kỳ', 'Opening')}</th>
                      <th colSpan={2} className="border border-slate-300 p-2">{tx('Nhập trong kỳ', 'Stock In')}</th>
                      <th colSpan={2} className="border border-slate-300 p-2">{tx('Xuất trong kỳ', 'Stock Out')}</th>
                      <th colSpan={2} className="border border-slate-300 p-2">{tx('Cuối kỳ', 'Closing')}</th>
                    </tr>
                    <tr className="bg-slate-100 text-slate-700 text-center font-bold">
                      <th className="border border-slate-300 p-1.5">{tx('Số lượng', 'Qty')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Thành tiền', 'Amount')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Số lượng', 'Qty')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Thành tiền', 'Amount')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Số lượng', 'Qty')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Thành tiền', 'Amount')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Số lượng', 'Qty')}</th>
                      <th className="border border-slate-300 p-1.5">{tx('Thành tiền', 'Amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryData.productSummaries.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="border border-slate-300 py-8 text-center text-slate-400 italic">
                          {tx('Không có dữ liệu tổng hợp kho trong kỳ này', 'No inventory summary data for this period')}
                        </td>
                      </tr>
                    ) : (
                      summaryData.productSummaries.map((p, idx) => (
                        <tr key={p.productId} className="hover:bg-slate-50/60 transition">
                          <td className="border border-slate-300 p-2 text-center text-slate-500">{idx + 1}</td>
                          <td className="border border-slate-300 p-2 font-mono font-semibold">{p.productCode}</td>
                          <td className="border border-slate-300 p-2 font-bold text-slate-900">{p.productName}</td>
                          <td className="border border-slate-300 p-2 text-center text-slate-600">{p.unitName}</td>
                          <td className="border border-slate-300 p-2 text-right">{formatQuantity(p.openingQuantity, locale)}</td>
                          <td className="border border-slate-300 p-2 text-right">{formatCurrency(p.openingAmount, locale)}</td>
                          <td className="border border-slate-300 p-2 text-right font-semibold text-emerald-700">
                            {formatQuantity(p.importQuantity, locale)}
                          </td>
                          <td className="border border-slate-300 p-2 text-right text-emerald-700">
                            {formatCurrency(p.importAmount, locale)}
                          </td>
                          <td className="border border-slate-300 p-2 text-right font-semibold text-amber-700">
                            {formatQuantity(p.exportQuantity, locale)}
                          </td>
                          <td className="border border-slate-300 p-2 text-right text-amber-700">
                            {formatCurrency(p.exportAmount, locale)}
                          </td>
                          <td className="border border-slate-300 p-2 text-right font-black text-purple-900">
                            {formatQuantity(p.closingQuantity, locale)}
                          </td>
                          <td className="border border-slate-300 p-2 text-right font-black text-purple-900">
                            {formatCurrency(p.closingAmount, locale)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {summaryData.productSummaries.length > 0 && (
                    <tfoot>
                      <tr className="bg-slate-100 font-bold text-slate-900">
                        <td colSpan={6} className="border border-slate-300 p-2 text-center uppercase">
                          {tx('Tổng cộng phát sinh toàn bộ kho', 'Total Inventory Movements')}
                        </td>
                        <td className="border border-slate-300 p-2 text-right text-emerald-800 font-black">
                          {formatQuantity(summaryData.totalImportQuantity, locale)}
                        </td>
                        <td className="border border-slate-300 p-2 text-right text-emerald-800 font-black">
                          {formatCurrency(summaryData.totalImportAmount, locale)}
                        </td>
                        <td className="border border-slate-300 p-2 text-right text-amber-800 font-black">
                          {formatQuantity(summaryData.totalExportQuantity, locale)}
                        </td>
                        <td className="border border-slate-300 p-2 text-right text-amber-800 font-black">
                          {formatCurrency(summaryData.totalExportAmount, locale)}
                        </td>
                        <td colSpan={2} className="border border-slate-300 p-2 text-center">—</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {/* Signature Section */}
              <div className="pt-8 grid grid-cols-2 text-center text-xs">
                <div>
                  <p className="font-bold text-slate-800">{tx('Người lập biểu', 'Prepared by')}</p>
                  <p className="text-slate-400 italic text-[11px] mt-0.5">{tx('(Ký, họ tên)', '(Signature, full name)')}</p>
                </div>
                <div>
                  <p className="italic text-slate-500 mb-1">
                    {tx('Ngày ..... tháng ..... năm 20....', 'Date ..... / ..... / 20....')}
                  </p>
                  <p className="font-bold text-slate-800">{tx('Chủ hộ kinh doanh', 'Business Owner')}</p>
                  <p className="text-slate-400 italic text-[11px] mt-0.5">
                    {tx('(Ký, họ tên, đóng dấu nếu có)', '(Signature, full name, stamp if any)')}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center text-slate-500">
              {tx('Chưa có dữ liệu tổng hợp kho.', 'No inventory summary data available.')}
            </div>
          )
        )}
      </div>
    </div>
  );
}
