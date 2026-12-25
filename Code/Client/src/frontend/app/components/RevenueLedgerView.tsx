'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  TrendingUp,
  Search,
  Calendar,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Receipt,
  Package,
  Layers,
  FileSpreadsheet,
  CalendarDays,
  Clock,
  Sparkles,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Warehouse,
  ClipboardList,
  DollarSign,
  Users,
  BookOpenCheck
} from 'lucide-react';
import { apiClient } from '@/app/lib/apiClient';
import {
  getStoredLocale,
  localizeSystemAccountingStandard,
  localizeSystemReportTemplate,
  localizeSystemTaxGroup,
  useI18n,
} from '@/app/lib/i18n';
import { FeatureGate } from '@/app/components/FeatureGate';

interface RevenueSummary {
  totalRevenue: number;
  totalPaid: number;
  totalDebt: number;
  totalImportCost: number;
  expectedProfit: number;
  actualProfit: number;
  totalQuantity: number;
  totalOrders: number;
  totalItems: number;
}

interface RevenueLedgerItem {
  id: number;
  salesOrderId: number;
  salesOrderItemId: number;
  orderCode: string;
  confirmedAt: string;
  customerId: number | null;
  customerName: string | null;
  productId: number;
  productName: string;
  unitId: number;
  unitName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  orderTotalAmount: number;
  orderPaidAmount: number;
  orderDebtAmount: number;
  orderPaymentStatus: string;
  status: string;
}

interface StockImportLedgerItem {
  id: number;
  importCode: string;
  importDate: string;
  totalAmount: number;
  createdByName: string;
  status: string;
  note?: string;
}

interface RevenuePageResponse {
  items: RevenueLedgerItem[];
  stockImports: StockImportLedgerItem[];
  debts: DebtReportItem[];
  debtSummary: DebtReportSummary;
  operations: BusinessOperationsReport;
  accountingStandard: string;
  summary: RevenueSummary;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

interface DebtReportItem {
  customerId: number;
  customerCode: string;
  customerName: string;
  openingBalance: number;
  debtIncurred: number;
  amountCollected: number;
  adjustments: number;
  closingBalance: number;
  lastTransactionAt: string | null;
}

interface DebtReportSummary {
  openingBalance: number;
  debtIncurred: number;
  amountCollected: number;
  adjustments: number;
  closingBalance: number;
  customersWithDebt: number;
}

interface BusinessOperationsReport {
  fromDate: string | null;
  toDate: string | null;
  salesRevenue: number;
  cashCollected: number;
  debtIncurred: number;
  debtCollected: number;
  closingReceivables: number;
  stockPurchaseValue: number;
  netOperatingCashFlow: number;
  confirmedOrders: number;
  confirmedStockImports: number;
  reportType: string;
  reviewStatus: 'DRAFT' | 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  dataSignature: string;
}

interface AiBookkeepingDraft {
  summary: string;
  observations: string[];
  warnings: string[];
}

interface StatutoryBooks {
  fromDate: string | null;
  toDate: string | null;
  legalBasis: string;
  taxRateBasis: string;
  inventoryCostMethod: string;
  s1RevenueByTaxGroup: Array<{
    taxActivityGroupId: number | null;
    activityCode: string;
    activityName: string;
    vatRate: number;
    pitRate: number;
    revenue: number;
    vatPayable: number;
    pitPayable: number;
  }>;
  s1TotalRevenue: number;
  s2Inventory: Array<{
    productId: number;
    productCode: string;
    productName: string;
    baseUnitName: string;
    openingQuantity: number;
    openingValue: number;
    stockInQuantity: number;
    stockInValue: number;
    returnedQuantity: number;
    returnedValue: number;
    stockOutQuantity: number;
    stockOutValue: number;
    closingQuantity: number;
    closingValue: number;
    averageUnitCost: number;
    costComplete: boolean;
    costWarning: string | null;
  }>;
  s4TaxObligations: Array<{
    taxCode: string;
    taxName: string;
    taxableRevenue: number;
    taxPayable: number;
    paidAmount: number;
    remainingAmount: number;
  }>;
  s4TotalPayable: number;
  s4TotalPaid: number;
  s4TotalRemaining: number;
  reviewStatus: 'DRAFT' | 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  dataSignature: string;
}

interface ProductOption {
  id: number;
  productName: string;
  productCode: string;
}

interface FilledTemplateColumn {
  key: string;
  label: string;
  type: 'text' | 'currency' | 'number' | 'date';
  required: boolean;
}

interface FilledTemplateReport {
  templateId: number;
  templateVersionId: number | null;
  versionNumber: number | null;
  templateCode: string;
  templateName: string;
  templateType: string;
  officialFormCode: string | null;
  legalBasis: string | null;
  columns: FilledTemplateColumn[];
  rows: Array<Record<string, unknown>>;
  warnings: string[];
}

type DatePreset = 'all' | 'today' | 'yesterday' | '7days' | 'thisMonth';
type ViewMode = 'sales' | 'imports' | 'inventory' | 'tax' | 'debts' | 'operations' | 'templates';

export default function RevenueLedgerView({ role }: { role: 'owner' | 'employee' }) {
  const { locale, tx, intlLocale, formatCurrency: formatLocaleVnd } = useI18n();
  const [data, setData] = useState<RevenuePageResponse | null>(null);
  const [statutoryBooks, setStatutoryBooks] = useState<StatutoryBooks | null>(null);
  const [filledTemplates, setFilledTemplates] = useState<FilledTemplateReport[]>([]);
  const [templateLoadError, setTemplateLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [reviewMessage, setReviewMessage] = useState('');
  const [aiDraft, setAiDraft] = useState<AiBookkeepingDraft | null>(null);
  const [generatingAiDraft, setGeneratingAiDraft] = useState(false);

  // View Mode: 'sales' (Sổ bán hàng) or 'imports' (Sổ nhập kho)
  const [viewMode, setViewMode] = useState<ViewMode>('sales');

  // Filters
  const [activePreset, setActivePreset] = useState<DatePreset>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [keyword, setKeyword] = useState('');
  const [productId, setProductId] = useState<string>('');
  const [page, setPage] = useState(0);
  const [products, setProducts] = useState<ProductOption[]>([]);

  // Fetch product list for filter dropdown
  useEffect(() => {
    async function loadProducts() {
      try {
        const res = await apiClient.get<ProductOption[]>('/api/products');
        if (Array.isArray(res)) {
          setProducts(res);
        }
      } catch {
        // Silently ignore if not authorized
      }
    }
    void loadProducts();
  }, []);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError('');
    setTemplateLoadError('');
    const params = new URLSearchParams({
      page: String(page),
      size: '15',
    });
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    if (keyword.trim()) params.set('keyword', keyword.trim());
    if (productId) params.set('productId', productId);

    try {
      const bookParams = new URLSearchParams();
      if (fromDate) bookParams.set('fromDate', fromDate);
      if (toDate) bookParams.set('toDate', toDate);
      const [res, books, templates] = await Promise.all([
        apiClient.get<RevenuePageResponse>(`/api/revenue-ledger?${params.toString()}`),
        apiClient.get<StatutoryBooks>(`/api/accounting/books${bookParams.size ? `?${bookParams.toString()}` : ''}`),
        apiClient.get<FilledTemplateReport[]>(`/api/accounting/template-reports${bookParams.size ? `?${bookParams.toString()}` : ''}`)
          .catch((err) => {
            setTemplateLoadError(
              err instanceof Error
                ? err.message
                : getStoredLocale() === 'en'
                  ? 'Unable to load filled templates'
                  : 'Không thể tải biểu mẫu đã điền'
            );
            return [] as FilledTemplateReport[];
          }),
      ]);
      setData(res);
      setStatutoryBooks(books);
      setFilledTemplates(templates);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : getStoredLocale() === 'en'
            ? 'Unable to load revenue ledger'
            : 'Không thể tải sổ chi tiết doanh thu'
      );
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, keyword, productId, page]);

  useEffect(() => {
    const timer = setTimeout(() => void loadLedger(), 300);
    return () => clearTimeout(timer);
  }, [loadLedger]);

  const handlePresetChange = (preset: DatePreset) => {
    setActivePreset(preset);
    setPage(0);
    const now = new Date();
    const formatDateStr = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    if (preset === 'all') {
      setFromDate('');
      setToDate('');
      return;
    }

    if (preset === 'today') {
      const todayStr = formatDateStr(now);
      setFromDate(todayStr);
      setToDate(todayStr);
    } else if (preset === 'yesterday') {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const str = formatDateStr(yesterday);
      setFromDate(str);
      setToDate(str);
    } else if (preset === '7days') {
      const ago7 = new Date(now);
      ago7.setDate(ago7.getDate() - 6);
      setFromDate(formatDateStr(ago7));
      setToDate(formatDateStr(now));
    } else if (preset === 'thisMonth') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(formatDateStr(firstDay));
      setToDate(formatDateStr(now));
    }
  };

  const reviewStatutoryBooks = async (status: 'APPROVED' | 'REJECTED') => {
    const note = status === 'REJECTED'
      ? window.prompt(tx('Nhập lý do và chỉ rõ giao dịch nguồn cần sửa:', 'Enter reason and specify the source transaction to correct:'))
      : null;
    if (status === 'REJECTED' && !note?.trim()) return;
    setReviewing(true);
    setReviewMessage('');
    setError('');
    try {
      const books = await apiClient.post<StatutoryBooks>('/api/accounting/books/review', {
        fromDate: fromDate || null,
        toDate: toDate || null,
        status,
        note: note?.trim() || null,
      });
      setStatutoryBooks(books);
      setReviewMessage(status === 'APPROVED'
        ? tx('Đã xác nhận bộ sổ S1, S2 và S4 hiện tại.', 'Confirmed current S1, S2, and S4 statutory books.')
        : tx('Đã ghi nhận yêu cầu sửa giao dịch nguồn.', 'Recorded request to correct source transactions.'));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể lưu kết quả kiểm tra sổ kế toán', 'Unable to save accounting books review result'));
    } finally {
      setReviewing(false);
    }
  };

  const recordTaxPayment = async (taxCode: string, remainingAmount: number) => {
    const entered = window.prompt(
      tx(`Nhập số tiền đã nộp cho ${taxCode}:`, `Enter tax amount paid for ${taxCode}:`),
      String(Math.max(remainingAmount, 0))
    );
    if (!entered) return;
    const amount = Number(entered.replace(/[.,\s]/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(tx('Số tiền nộp thuế phải lớn hơn 0.', 'Tax payment amount must be greater than 0.'));
      return;
    }
    const documentNumber = window.prompt(tx('Nhập số giấy nộp tiền/chứng từ:', 'Enter tax payment voucher / document number:'));
    if (!documentNumber?.trim()) return;
    setReviewing(true);
    setError('');
    try {
      const now = new Date();
      const paymentDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const books = await apiClient.post<StatutoryBooks>('/api/accounting/books/tax-payments', {
        fromDate: fromDate || null,
        toDate: toDate || null,
        taxCode,
        paymentDate,
        paymentAmount: amount,
        documentNumber: documentNumber.trim(),
        paymentMethod: 'BANK_TRANSFER',
      });
      setStatutoryBooks(books);
      setReviewMessage(
        tx(
          'Đã ghi nhận chứng từ nộp thuế. Bộ sổ chuyển về trạng thái chờ kiểm tra.',
          'Tax payment voucher recorded. Statutory books reset to pending review.'
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể ghi nhận chứng từ nộp thuế', 'Unable to record tax payment voucher'));
    } finally {
      setReviewing(false);
    }
  };

  const exportStatutoryBooks = () => {
    if (!statutoryBooks) return;
    const rows: Array<Array<string | number>> = [
      [tx('S1-HKD - DOANH THU THEO NHÓM THUẾ', 'S1-HKD - REVENUE BY TAX GROUP')],
      [
        tx('Nhóm hoạt động', 'Activity Group'),
        tx('Tỷ lệ GTGT (%)', 'VAT Rate (%)'),
        tx('Tỷ lệ TNCN (%)', 'PIT Rate (%)'),
        tx('Doanh thu', 'Revenue'),
        tx('Thuế GTGT', 'VAT'),
        tx('Thuế TNCN', 'PIT'),
      ],
      ...statutoryBooks.s1RevenueByTaxGroup.map((item) => [item.activityName, item.vatRate, item.pitRate, item.revenue, item.vatPayable, item.pitPayable]),
      [],
      [tx('S2-HKD - NHẬP XUẤT TỒN', 'S2-HKD - INVENTORY MOVEMENT')],
      [
        tx('Mã SP', 'Product Code'),
        tx('Sản phẩm', 'Product'),
        tx('ĐVT', 'Unit'),
        tx('Tồn đầu SL', 'Opening Qty'),
        tx('Tồn đầu tiền', 'Opening Value'),
        tx('Nhập SL', 'Stock-In Qty'),
        tx('Tiền nhập', 'Stock-In Value'),
        tx('Hoàn kho SL', 'Return Qty'),
        tx('Tiền hoàn kho', 'Return Value'),
        tx('Xuất SL', 'Stock-Out Qty'),
        tx('Giá vốn xuất', 'COGS Out'),
        tx('Tồn cuối SL', 'Closing Qty'),
        tx('Tồn cuối tiền', 'Closing Value'),
        tx('Trạng thái giá vốn', 'Cost Status'),
      ],
      ...statutoryBooks.s2Inventory.map((item) => [
        item.productCode,
        item.productName,
        item.baseUnitName,
        item.openingQuantity,
        item.openingValue,
        item.stockInQuantity,
        item.stockInValue,
        item.returnedQuantity,
        item.returnedValue,
        item.stockOutQuantity,
        item.stockOutValue,
        item.closingQuantity,
        item.closingValue,
        item.costComplete ? tx('Đầy đủ', 'Complete') : item.costWarning || tx('Thiếu giá vốn', 'Missing cost'),
      ]),
      [],
      [tx('S4-HKD - NGHĨA VỤ THUẾ', 'S4-HKD - TAX OBLIGATIONS')],
      [
        tx('Sắc thuế', 'Tax Type'),
        tx('Doanh thu tính thuế', 'Taxable Revenue'),
        tx('Phải nộp', 'Payable'),
        tx('Đã nộp', 'Paid'),
        tx('Còn lại', 'Remaining'),
      ],
      ...statutoryBooks.s4TaxObligations.map((item) => [item.taxName, item.taxableRevenue, item.taxPayable, item.paidAmount, item.remainingAmount]),
    ];
    const csv = '\uFEFF' + rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `so-ke-toan-S1-S2-S4-${fromDate || 'dau-ky'}-${toDate || 'hien-tai'}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setActivePreset('all');
    setFromDate('');
    setToDate('');
    setKeyword('');
    setProductId('');
    setPage(0);
  };

  const reviewOperationsReport = async (status: 'APPROVED' | 'REJECTED') => {
    const note = status === 'REJECTED'
      ? window.prompt(tx('Nhập nội dung cần chỉnh sửa trong dữ liệu nguồn:', 'Enter details to correct in the source data:'))
      : null;
    if (status === 'REJECTED' && !note?.trim()) return;

    setReviewing(true);
    setReviewMessage('');
    setError('');
    try {
      const operations = await apiClient.post<BusinessOperationsReport>('/api/revenue-ledger/operations/review', {
        fromDate: fromDate || null,
        toDate: toDate || null,
        status,
        note: note?.trim() || null,
      });
      setData((current) => current ? { ...current, operations } : current);
      setReviewMessage(status === 'APPROVED'
        ? tx('Đã xác nhận bản báo cáo hiện tại.', 'Confirmed current operations report.')
        : tx('Đã ghi nhận yêu cầu chỉnh sửa dữ liệu nguồn.', 'Recorded request to revise source data.'));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể lưu kết quả kiểm tra báo cáo', 'Unable to save report review result'));
    } finally {
      setReviewing(false);
    }
  };

  const generateAiBookkeepingDraft = async () => {
    setGeneratingAiDraft(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      setAiDraft(await apiClient.post<AiBookkeepingDraft>(
        `/api/ai/draft-bookkeeping${params.size ? `?${params.toString()}` : ''}`, {},
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể tạo nhận xét báo cáo bằng AI', 'Unable to generate AI bookkeeping commentary'));
    } finally {
      setGeneratingAiDraft(false);
    }
  };

  const formatCurrency = (amount: number) => formatLocaleVnd(amount || 0);

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString(intlLocale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const formatTemplateValue = (value: unknown, column: FilledTemplateColumn) => {
    if (value === null || value === undefined || value === '') return '—';
    if (column.type === 'currency' && typeof value === 'number') return formatCurrency(value);
    if (column.type === 'number' && typeof value === 'number') return value.toLocaleString(intlLocale);
    if (column.type === 'date' && typeof value === 'string') {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString(intlLocale);
    }
    return String(value);
  };

  const exportFilledTemplate = (report: FilledTemplateReport) => {
    const escapeCell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = [
      report.columns.map((column) => column.label),
      ...report.rows.map((row) => report.columns.map((column) => row[column.key])),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.templateCode}-v${report.versionNumber ?? 0}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderPaymentBadge = (status: string) => {
    if (status === 'PAID') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
          {tx('Đã thanh toán đủ', 'Paid in full')}
        </span>
      );
    } else if (status === 'PARTIALLY_PAID') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
          {tx('Trả góp / 1 phần', 'Partially paid')}
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
          {tx('Chưa thanh toán', 'Unpaid')}
        </span>
      );
    }
  };

  const dateTabs: { id: DatePreset; label: string; icon: React.ElementType }[] = [
    { id: 'all', label: tx('Tất cả thời gian', 'All time'), icon: Layers },
    { id: 'today', label: tx('Hôm nay', 'Today'), icon: Clock },
    { id: 'yesterday', label: tx('Hôm qua', 'Yesterday'), icon: Calendar },
    { id: '7days', label: tx('7 ngày qua', 'Last 7 days'), icon: CalendarDays },
    { id: 'thisMonth', label: tx('Tháng này', 'This month'), icon: Sparkles },
  ];

  return (
    <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Page Title Header (Style Hồ sơ cá nhân) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none">
              {tx('Sổ chi tiết doanh thu & Dòng tiền thực tế', 'Revenue Ledger & Actual Cash Flow')}
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none">
              {tx(
                'Tự động đối soát doanh thu bán hàng, công nợ khách hàng, chi phí nhập kho và lợi nhuận thực tế',
                'Automatically reconcile sales revenue, customer receivables, stock-in costs, and actual cash flow'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
              {role === 'owner' ? 'Owner' : 'Employee'} · HBDT Revenue
            </span>
            <button
              onClick={() => void loadLedger()}
              disabled={loading}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{tx('Làm mới', 'Refresh')}</span>
            </button>
          </div>
        </div>

        {/* Tab Bar Thời Gian (Date Range Presets) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5 p-1.5 bg-white border border-slate-200/80 rounded-2xl shadow-2xs">
          {dateTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activePreset === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handlePresetChange(tab.id)}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all duration-150 cursor-pointer
                  ${isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Metric Cards: 6 Thẻ Thống Kê Tài Chính Phân Biệt Rõ Ràng */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">

          {/* 1. Tổng doanh thu bán hàng */}
          <div className="p-4 sm:p-5 bg-white border border-slate-200/80 rounded-2xl shadow-2xs relative overflow-hidden">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {tx('1. Tổng doanh thu bán', '1. Total Sales Revenue')}
              </span>
              <div className="p-1.5 bg-slate-100 text-slate-700 rounded-lg">
                <Receipt className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 truncate">
              {data?.summary ? formatCurrency(data.summary.totalRevenue) : formatCurrency(0)}
            </div>
            <p className="text-[10px] text-slate-400 mt-1 font-medium truncate">{tx('Tổng giá trị đơn đã bán', 'Total value of confirmed sales')}</p>
          </div>

          {/* 2. Đã thu từ khách hàng */}
          <div className="p-4 sm:p-5 bg-white border border-slate-200/80 rounded-2xl shadow-2xs relative overflow-hidden">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {tx('2. Đã thu từ khách', '2. Collected from Customers')}
              </span>
              <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-emerald-600 mt-1 truncate">
              {data?.summary ? formatCurrency(data.summary.totalPaid) : formatCurrency(0)}
            </div>
            <p className="text-[10px] text-slate-400 mt-1 font-medium truncate">{tx('Số tiền thực tế đã thu', 'Actual amount collected')}</p>
          </div>

          {/* 3. Công nợ khách hàng */}
          <div className="p-4 sm:p-5 bg-white border border-slate-200/80 rounded-2xl shadow-2xs relative overflow-hidden">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {tx('3. Công nợ khách hàng', '3. Customer Receivables')}
              </span>
              <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
                <AlertCircle className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-amber-600 mt-1 truncate">
              {data?.summary ? formatCurrency(data.summary.totalDebt) : formatCurrency(0)}
            </div>
            <p className="text-[10px] text-slate-400 mt-1 font-medium truncate">{tx('Tiền khách còn nợ (1 - 2)', 'Outstanding balance (1 − 2)')}</p>
          </div>

          {/* 4. Tiền vốn (Nhập kho) */}
          <div className="p-4 sm:p-5 bg-white border border-slate-200/80 rounded-2xl shadow-2xs relative overflow-hidden">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {tx('4. Tiền vốn (Nhập kho)', '4. Purchase Cost (Stock-In)')}
              </span>
              <div className="p-1.5 bg-rose-50 text-rose-600 rounded-lg">
                <ArrowDownRight className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-rose-600 mt-1 truncate">
              - {data?.summary ? formatCurrency(data.summary.totalImportCost) : formatCurrency(0)}
            </div>
            <p className="text-[10px] text-slate-400 mt-1 font-medium truncate">{tx('Chi phí nhập hàng trong kỳ', 'Stock-in cost in period')}</p>
          </div>

          {/* 5. Lợi nhuận dự kiến */}
          <div className="p-4 sm:p-5 bg-white border-2 border-slate-900 rounded-2xl shadow-xs relative overflow-hidden">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-900">
                {tx('5. Doanh thu - Nhập hàng', '5. Revenue − Purchases')}
              </span>
              <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className={`text-lg sm:text-xl font-extrabold mt-1 truncate ${data?.summary && data.summary.expectedProfit >= 0 ? 'text-blue-600' : 'text-rose-600'
              }`}>
              {data?.summary ? formatCurrency(data.summary.expectedProfit) : formatCurrency(0)}
            </div>
            <p className="text-[10px] text-slate-400 mt-1 font-medium truncate">{tx('Chỉ tiêu quản trị, không phải lợi nhuận', 'Management metric, not accounting profit')}</p>
          </div>

          {/* 6. Lợi nhuận thực tế đã thu (CARD NỔI BẬT NHẤT) */}
          <div className="p-4 sm:p-5 bg-white border-2 border-slate-900 rounded-2xl shadow-xs relative overflow-hidden">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-900">
                {tx('6. Dòng tiền hoạt động', '6. Operating Cash Flow')}
              </span>
              <div className="p-1.5 bg-slate-900 text-white rounded-lg">
                <DollarSign className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className={`text-lg sm:text-xl font-black mt-1 truncate ${data?.operations && data.operations.netOperatingCashFlow >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}>
              {data?.operations ? formatCurrency(data.operations.netOperatingCashFlow) : formatCurrency(0)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-bold truncate">{tx('Tiền thu - giá trị nhập hàng trong kỳ', 'Cash collected − stock-in value')}</p>
          </div>

        </div>

        {/* Sub-bar: Thông số vận hành đơn hàng */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-white border border-slate-200/80 rounded-2xl text-xs font-semibold text-slate-600 shadow-2xs">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-500" />
            <span>{tx('Tổng số đơn hàng:', 'Total orders:')} <strong className="text-slate-900">{data?.summary ? data.summary.totalOrders.toLocaleString(intlLocale) : 0}</strong> {tx('đơn', 'orders')}</span>
          </div>
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-slate-500" />
            <span>{tx('Tổng số lượng sản phẩm bán:', 'Total units sold:')} <strong className="text-slate-900">{data?.summary ? data.summary.totalQuantity.toLocaleString(intlLocale) : 0}</strong> {tx('sp', 'units')}</span>
          </div>
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-slate-500" />
            <span>{tx('Số dòng chi tiết bán:', 'Sales line items:')} <strong className="text-slate-900">{data?.summary ? data.summary.totalItems.toLocaleString(intlLocale) : 0}</strong> {tx('dòng', 'lines')}</span>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">

          {/* Sub-Header + Chuyển Chế Độ Xem Bán Hàng / Nhập Kho */}
          <div className="flex flex-col gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-slate-100 text-slate-900 rounded-xl border border-slate-200/80 shadow-2xs">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 select-none">
                  {viewMode === 'sales' && tx('Sổ chi tiết doanh thu bán hàng', 'Sales Revenue Detail Ledger')}
                  {viewMode === 'imports' && tx('Sổ chi tiết tiền nhập kho', 'Stock-In Purchase Ledger')}
                  {viewMode === 'inventory' && tx('S2-HKD · Sổ nhập, xuất, tồn kho', 'S2-HKD · Inventory Movement Ledger')}
                  {viewMode === 'tax' && tx('S4-HKD · Sổ nghĩa vụ thuế', 'S4-HKD · Tax Obligations Ledger')}
                  {viewMode === 'debts' && tx('Báo cáo công nợ phải thu', 'Accounts Receivable Report')}
                  {viewMode === 'operations' && tx('Báo cáo hoạt động kinh doanh', 'Business Operations Report')}
                  {viewMode === 'templates' && tx('Biểu mẫu được điền tự động', 'Auto-Filled Statutory Templates')}
                </h2>
                <p className="text-xs text-slate-500 font-medium mt-0.5 select-none">
                  {viewMode === 'sales' && tx('Biểu S1-HKD tham chiếu Thông tư 88/2021/TT-BTC', 'Form S1-HKD per Circular 88/2021/TT-BTC')}
                  {viewMode === 'imports' && tx('Các phiếu nhập kho đã xác nhận trong khoảng thời gian lọc', 'Confirmed stock-in receipts within the selected period')}
                  {viewMode === 'inventory' && tx(
                    `Giá xuất kho theo ${statutoryBooks?.inventoryCostMethod || 'bình quân gia quyền liên hoàn'}`,
                    `COGS method: ${statutoryBooks?.inventoryCostMethod || 'perpetual weighted average'}`
                  )}
                  {viewMode === 'tax' && tx('Thuế GTGT và TNCN tính từ doanh thu đã phân loại trên S1-HKD', 'VAT and PIT calculated from classified S1-HKD revenue')}
                  {viewMode === 'debts' && tx('Báo cáo quản trị được tổng hợp từ phát sinh nợ và các lần thu nợ', 'Management report aggregated from incurred debt and collections')}
                  {viewMode === 'operations' && tx('Bản tổng hợp quản trị cần Owner kiểm tra trước khi sử dụng', 'Management summary requiring Owner review before use')}
                  {viewMode === 'templates' && tx('Dùng phiên bản biểu mẫu ACTIVE mới nhất do Admin cấu hình', 'Uses the latest ACTIVE template version configured by Admin')}
                </p>
              </div>
            </div>

            {/* Toggle View Mode Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 p-1.5 bg-slate-100 border border-slate-200/80 rounded-xl w-full">
              <button
                type="button"
                onClick={() => setViewMode('sales')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${viewMode === 'sales'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Receipt className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tx('1. Doanh thu bán hàng', '1. Sales Revenue')} ({data?.items ? data.items.length : 0})</span>
              </button>

              <button
                type="button"
                onClick={() => { setViewMode('imports'); setProductId(''); setPage(0); }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${viewMode === 'imports'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Warehouse className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tx('2. Tiền nhập kho', '2. Stock-In Cost')} ({data?.stockImports ? data.stockImports.length : 0})</span>
              </button>

              <button
                type="button"
                onClick={() => { setViewMode('inventory'); setProductId(''); setKeyword(''); setPage(0); }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${viewMode === 'inventory'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">3. S2-HKD ({statutoryBooks?.s2Inventory.length ?? 0})</span>
              </button>

              <button
                type="button"
                onClick={() => { setViewMode('tax'); setProductId(''); setKeyword(''); setPage(0); }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${viewMode === 'tax'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <DollarSign className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">4. S4-HKD</span>
              </button>

              <button
                type="button"
                onClick={() => { setViewMode('debts'); setProductId(''); setPage(0); }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${viewMode === 'debts'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tx('5. Công nợ', '5. Receivables')} ({data?.debtSummary?.customersWithDebt ?? 0})</span>
              </button>

              <button
                type="button"
                onClick={() => { setViewMode('operations'); setProductId(''); setKeyword(''); setPage(0); }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${viewMode === 'operations'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <BookOpenCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tx('6. Hoạt động kinh doanh', '6. Operations')}</span>
              </button>

              <button
                type="button"
                onClick={() => { setViewMode('templates'); setProductId(''); setKeyword(''); setPage(0); }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${viewMode === 'templates'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tx('7. Biểu mẫu', '7. Templates')} ({filledTemplates.length})</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs sm:text-sm font-medium flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {data?.accountingStandard && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-900">
              <strong>{tx('Phạm vi báo cáo:', 'Report scope:')}</strong> {localizeSystemAccountingStandard(data.accountingStandard, locale)}.{' '}
              {tx(
                'Số liệu chỉ lấy từ giao dịch đã xác nhận; hãy sửa giao dịch nguồn nếu phát hiện sai trước khi chốt báo cáo.',
                'Figures are compiled strictly from confirmed transactions; correct source transactions before finalizing the report.'
              )}
            </div>
          )}

          {/* Filter Section (InputField style của Hồ sơ cá nhân) */}
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 select-none">
              {tx('Bộ lọc & Tìm kiếm giao dịch', 'Filter & Search Transactions')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Search Keyword */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  {viewMode === 'sales' && tx('Mã đơn / Khách hàng', 'Order Code / Customer')}
                  {viewMode === 'imports' && tx('Mã phiếu nhập', 'Stock-In Code')}
                  {viewMode === 'inventory' && tx('Tổng hợp theo sản phẩm', 'Grouped by Product')}
                  {viewMode === 'tax' && tx('Tổng hợp theo sắc thuế', 'Grouped by Tax Type')}
                  {viewMode === 'debts' && tx('Tên / mã khách hàng', 'Customer Name / Code')}
                  {viewMode === 'operations' && tx('Từ khóa giao dịch', 'Transaction Keyword')}
                  {viewMode === 'templates' && tx('Theo cấu hình Admin', 'Per Admin Config')}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={keyword}
                    disabled={viewMode === 'operations' || viewMode === 'inventory' || viewMode === 'tax' || viewMode === 'templates'}
                    onChange={(e) => {
                      setKeyword(e.target.value);
                      setPage(0);
                    }}
                    placeholder={viewMode === 'sales' ? tx('Tìm mã đơn hoặc khách...', 'Search order code or customer...')
                      : viewMode === 'imports' ? tx('Tìm mã phiếu nhập...', 'Search stock-in code...')
                        : viewMode === 'debts' ? tx('Tìm khách hàng...', 'Search customer...')
                          : viewMode === 'inventory' ? tx('Tổng hợp nhập - xuất - tồn', 'Inventory movement summary')
                            : viewMode === 'tax' ? tx('Tổng hợp GTGT và TNCN', 'VAT & PIT summary')
                              : viewMode === 'templates' ? tx('Cột được lấy từ phiên bản biểu mẫu', 'Columns from template version')
                          : tx('Tổng hợp theo khoảng thời gian', 'Summary by date range')}
                    className="w-full bg-slate-50/80 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-xs sm:text-sm text-slate-900 placeholder-slate-400 font-medium focus:bg-white focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-all disabled:opacity-50"
                  />
                </div>
              </div>

              {/* From Date */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  {tx('Từ ngày', 'From Date')}
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => {
                      setFromDate(e.target.value);
                      setActivePreset('all');
                      setPage(0);
                    }}
                    className="w-full bg-slate-50/80 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-xs sm:text-sm text-slate-900 font-medium focus:bg-white focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-all"
                  />
                </div>
              </div>

              {/* To Date */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  {tx('Đến ngày', 'To Date')}
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => {
                      setToDate(e.target.value);
                      setActivePreset('all');
                      setPage(0);
                    }}
                    className="w-full bg-slate-50/80 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-xs sm:text-sm text-slate-900 font-medium focus:bg-white focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-all"
                  />
                </div>
              </div>

              {/* Product Selector */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {tx('Sản phẩm', 'Product')}
                  </label>
                  {(fromDate || toDate || keyword || productId) && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-[11px] text-rose-500 hover:text-rose-700 font-semibold cursor-pointer"
                    >
                      {tx('Xóa lọc', 'Clear filters')}
                    </button>
                  )}
                </div>
                <select
                  value={productId}
                  disabled={viewMode !== 'sales'}
                  onChange={(e) => {
                    setProductId(e.target.value);
                    setPage(0);
                  }}
                  className="w-full bg-slate-50/80 border border-slate-200 rounded-xl py-2.5 px-3.5 text-xs sm:text-sm text-slate-900 font-medium focus:bg-white focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-all disabled:opacity-50"
                >
                  <option value="">{tx('Tất cả mặt hàng', 'All products')}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.productName} ({p.productCode})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* VIEW 1: SỔ CHI TIẾT DOANH THU BÁN HÀNG */}
          {viewMode === 'sales' && (
            <div className="pt-2 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                {statutoryBooks?.s1RevenueByTaxGroup.map((group) => (
                  <div key={group.activityCode} className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                    <p className="text-xs font-extrabold text-blue-950">
                      {localizeSystemTaxGroup(group.activityName, group.activityCode, locale)}
                    </p>
                    <p className="mt-2 text-lg font-black text-slate-900">{formatCurrency(group.revenue)}</p>
                    <p className="mt-1 text-[11px] text-blue-800">
                      {tx('GTGT', 'VAT')} {group.vatRate}%: {formatCurrency(group.vatPayable)} · {tx('TNCN', 'PIT')} {group.pitRate}%: {formatCurrency(group.pitPayable)}
                    </p>
                  </div>
                ))}
                {statutoryBooks && statutoryBooks.s1RevenueByTaxGroup.length === 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                    {tx('Chưa có doanh thu đã xác nhận trong kỳ.', 'No confirmed revenue in this period.')}
                  </div>
                )}
              </div>
              <div className="border border-slate-200/80 rounded-2xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3.5">{tx('Ngày bán', 'Sale Date')}</th>
                        <th className="px-4 py-3.5">{tx('Mã đơn hàng', 'Order Code')}</th>
                        <th className="px-4 py-3.5">{tx('Khách hàng', 'Customer')}</th>
                        <th className="px-4 py-3.5">{tx('Sản phẩm', 'Product')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Số lượng', 'Qty')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Đơn giá', 'Unit Price')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Thành tiền', 'Line Total')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Tổng đơn', 'Order Total')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Đã thu', 'Paid')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Còn nợ', 'Debt')}</th>
                        <th className="px-4 py-3.5 text-center">{tx('TT Thanh toán', 'Payment')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {loading && (!data || data.items.length === 0) ? (
                        <tr>
                          <td colSpan={11} className="px-4 py-12 text-center text-slate-400">
                            <div className="inline-flex items-center gap-2 text-xs font-semibold">
                              <RefreshCw className="w-4 h-4 animate-spin text-slate-900" />
                              {tx('Đang tải dữ liệu doanh thu...', 'Loading revenue data...')}
                            </div>
                          </td>
                        </tr>
                      ) : !data || data.items.length === 0 ? (
                        <tr>
                          <td colSpan={11} className="px-4 py-12 text-center text-slate-400">
                            <FileSpreadsheet className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                            <p className="text-xs font-semibold text-slate-500">{tx('Chưa có giao dịch bán hàng nào trong kỳ.', 'No sales transactions in this period.')}</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">{tx('Dữ liệu sẽ tự động xuất hiện khi đơn hàng được xác nhận.', 'Entries will appear automatically once sales orders are confirmed.')}</p>
                          </td>
                        </tr>
                      ) : (
                        data.items.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-500 font-medium text-xs">
                              {formatDateTime(item.confirmedAt)}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-900 text-white shadow-2xs">
                                {item.orderCode}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap font-semibold text-slate-900">
                              {item.customerName || tx('Khách lẻ', 'Walk-in customer')}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-slate-900">{item.productName}</div>
                              <div className="text-[11px] text-slate-400 font-medium">{tx('ĐVT:', 'Unit:')} {item.unitName}</div>
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold text-slate-800 whitespace-nowrap">
                              {item.quantity.toLocaleString(intlLocale)} {item.unitName}
                            </td>
                            <td className="px-4 py-3.5 text-right font-medium text-slate-600 whitespace-nowrap">
                              {formatCurrency(item.unitPrice)}
                            </td>
                            <td className="px-4 py-3.5 text-right font-extrabold text-emerald-600 whitespace-nowrap">
                              {formatCurrency(item.lineTotal)}
                            </td>
                            <td className="px-4 py-3.5 text-right font-bold text-slate-900 whitespace-nowrap">
                              {formatCurrency(item.orderTotalAmount)}
                            </td>
                            <td className="px-4 py-3.5 text-right font-bold text-emerald-700 whitespace-nowrap">
                              {formatCurrency(item.orderPaidAmount)}
                            </td>
                            <td className="px-4 py-3.5 text-right font-bold text-amber-700 whitespace-nowrap">
                              {formatCurrency(item.orderDebtAmount)}
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              {renderPaymentBadge(item.orderPaymentStatus)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination footer */}
                {data && data.totalPages > 0 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 bg-slate-50 border-t border-slate-200/80 text-xs font-medium text-slate-500">
                    <div>
                      {tx('Hiển thị', 'Showing')} <span className="font-bold text-slate-900">{data.items.length}</span> /{' '}
                      <span className="font-bold text-slate-900">{data.totalElements}</span> {tx('dòng chi tiết bán hàng', 'sales line items')}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={data.first || loading}
                        onClick={() => setPage((prev) => Math.max(prev - 1, 0))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 font-bold hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> {tx('Trước', 'Prev')}
                      </button>

                      <span className="px-3 py-1 bg-white border border-slate-200 rounded-xl text-slate-900 font-bold shadow-2xs">
                        {data.page + 1} / {data.totalPages}
                      </span>

                      <button
                        type="button"
                        disabled={data.last || loading}
                        onClick={() => setPage((prev) => prev + 1)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 font-bold hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        {tx('Sau', 'Next')} <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 2: SỔ CHI TIẾT TIỀN NHẬP KHO */}
          {viewMode === 'imports' && (
            <div className="pt-2">
              <div className="border border-slate-200/80 rounded-2xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3.5">{tx('Ngày nhập', 'Import Date')}</th>
                        <th className="px-4 py-3.5">{tx('Mã phiếu nhập', 'Receipt Code')}</th>
                        <th className="px-4 py-3.5">{tx('Người tạo phiếu', 'Created By')}</th>
                        <th className="px-4 py-3.5">{tx('Ghi chú', 'Note')}</th>
                        <th className="px-4 py-3.5 text-center">{tx('Trạng thái', 'Status')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Tổng tiền nhập', 'Total Amount')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {loading && (!data || !data.stockImports || data.stockImports.length === 0) ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                            <div className="inline-flex items-center gap-2 text-xs font-semibold">
                              <RefreshCw className="w-4 h-4 animate-spin text-slate-900" />
                              {tx('Đang tải dữ liệu phiếu nhập kho...', 'Loading stock-in receipts...')}
                            </div>
                          </td>
                        </tr>
                      ) : !data || !data.stockImports || data.stockImports.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                            <Warehouse className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                            <p className="text-xs font-semibold text-slate-500">{tx('Chưa có phiếu nhập kho nào trong kỳ.', 'No stock-in receipts in this period.')}</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {tx(
                                'Tiền nhập kho từ mục "Sản phẩm & Danh mục > Nhập kho" sẽ hiển thị tại đây.',
                                'Stock-in costs from "Products & Categories > Stock-In" will appear here.'
                              )}
                            </p>
                          </td>
                        </tr>
                      ) : (
                        data.stockImports.map((imp) => (
                          <tr key={imp.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-500 font-medium text-xs">
                              {formatDateTime(imp.importDate)}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-900 text-white shadow-2xs">
                                {imp.importCode}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap font-semibold text-slate-900">
                              {imp.createdByName || '—'}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 max-w-xs truncate">
                              {imp.note || '—'}
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                                {tx('Đã nhập kho', 'Stocked In')}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right font-extrabold text-rose-600 whitespace-nowrap">
                              {formatCurrency(imp.totalAmount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Footer tổng kết tiền nhập */}
                <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-t border-slate-200/80 text-xs font-medium text-slate-500">
                  <div>
                    {tx('Tổng số phiếu nhập đã xác nhận:', 'Confirmed stock-in receipts:')}{' '}
                    <span className="font-bold text-slate-900">{data?.stockImports ? data.stockImports.length : 0}</span>
                  </div>
                  <div className="text-right">
                    {tx('Tổng tiền nhập kho:', 'Total stock-in cost:')}{' '}
                    <span className="font-extrabold text-rose-600 text-sm">
                      {data?.summary ? formatCurrency(data.summary.totalImportCost) : formatCurrency(0)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* S2-HKD: NHẬP - XUẤT - TỒN THEO GIÁ VỐN */}
          {viewMode === 'inventory' && (
            <div className="pt-2 space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
                <strong>{tx('Phương pháp giá xuất kho:', 'COGS costing method:')}</strong> {statutoryBooks?.inventoryCostMethod}.{' '}
                {tx(
                  'Tồn cuối tiền = tồn đầu tiền + tiền nhập + tiền hoàn kho − giá vốn xuất. Hàng hoàn do hủy bán được tách riêng khỏi hàng nhập.',
                  'Closing value = opening value + stock-in + returns − COGS out. Sales-cancellation returns are tracked separately from purchases.'
                )}
              </div>
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">{tx('Sản phẩm', 'Product')}</th>
                        <th className="px-4 py-3 text-right">{tx('Tồn đầu SL', 'Open Qty')}</th>
                        <th className="px-4 py-3 text-right">{tx('Tồn đầu tiền', 'Open Value')}</th>
                        <th className="px-4 py-3 text-right">{tx('Nhập SL', 'In Qty')}</th>
                        <th className="px-4 py-3 text-right">{tx('Tiền nhập', 'In Value')}</th>
                        <th className="px-4 py-3 text-right">{tx('Hoàn kho SL', 'Ret Qty')}</th>
                        <th className="px-4 py-3 text-right">{tx('Tiền hoàn', 'Ret Value')}</th>
                        <th className="px-4 py-3 text-right">{tx('Xuất SL', 'Out Qty')}</th>
                        <th className="px-4 py-3 text-right">{tx('Giá vốn xuất', 'Out COGS')}</th>
                        <th className="px-4 py-3 text-right">{tx('Tồn cuối SL', 'Close Qty')}</th>
                        <th className="px-4 py-3 text-right">{tx('Tồn cuối tiền', 'Close Value')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {!statutoryBooks?.s2Inventory.length ? (
                        <tr><td colSpan={11} className="px-4 py-12 text-center text-slate-400">{tx('Chưa có giao dịch kho trong kỳ.', 'No inventory movements in this period.')}</td></tr>
                      ) : statutoryBooks.s2Inventory.map((item) => (
                        <tr key={item.productId} className="hover:bg-slate-50">
                          <td className="px-4 py-3"><strong className="text-slate-900">{item.productName}</strong><div className="text-[10px] text-slate-400">{item.productCode} · {item.baseUnitName}</div>{!item.costComplete && <div className="mt-1 max-w-56 text-[10px] font-semibold text-amber-700">{item.costWarning}</div>}</td>
                          <td className="px-4 py-3 text-right">{item.openingQuantity.toLocaleString(intlLocale)}</td>
                          <td className="px-4 py-3 text-right">{formatCurrency(item.openingValue)}</td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-700">{item.stockInQuantity.toLocaleString(intlLocale)}</td>
                          <td className="px-4 py-3 text-right text-emerald-700">{formatCurrency(item.stockInValue)}</td>
                          <td className="px-4 py-3 text-right font-bold text-blue-700">{item.returnedQuantity.toLocaleString(intlLocale)}</td>
                          <td className="px-4 py-3 text-right text-blue-700">{formatCurrency(item.returnedValue)}</td>
                          <td className="px-4 py-3 text-right font-bold text-rose-700">{item.stockOutQuantity.toLocaleString(intlLocale)}</td>
                          <td className="px-4 py-3 text-right text-rose-700">{formatCurrency(item.stockOutValue)}</td>
                          <td className="px-4 py-3 text-right font-bold">{item.closingQuantity.toLocaleString(intlLocale)}</td>
                          <td className="px-4 py-3 text-right font-extrabold text-slate-900">{formatCurrency(item.closingValue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* S4-HKD: NGHĨA VỤ THUẾ */}
          {viewMode === 'tax' && statutoryBooks && (
            <div className="pt-2 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-amber-950">
                    {statutoryBooks.reviewStatus === 'APPROVED' ? tx('Bộ sổ đã được Owner xác nhận', 'Statutory books approved by Owner')
                      : statutoryBooks.reviewStatus === 'REJECTED' ? tx('Bộ sổ đang chờ sửa dữ liệu nguồn', 'Statutory books awaiting source data corrections')
                        : tx('Bộ sổ S1, S2 và S4 đang chờ kiểm tra', 'Statutory books S1, S2, and S4 pending review')}
                  </p>
                  <p className="text-xs text-amber-800">{statutoryBooks.taxRateBasis}</p>
                  {statutoryBooks.reviewedByName && <p className="mt-1 text-[11px] text-amber-700">{statutoryBooks.reviewedByName} · {statutoryBooks.reviewedAt ? formatDateTime(statutoryBooks.reviewedAt) : ''}{statutoryBooks.reviewNote ? ` · ${statutoryBooks.reviewNote}` : ''}</p>}
                </div>
                <span className="rounded-full border border-amber-300 bg-white px-3 py-1 text-[11px] font-bold text-amber-800">
                  {statutoryBooks.reviewStatus === 'DRAFT' ? tx('BẢN NHÁP', 'DRAFT') : statutoryBooks.reviewStatus === 'APPROVED' ? tx('ĐÃ XÁC NHẬN', 'APPROVED') : tx('CẦN CHỈNH SỬA', 'NEEDS REVISION')}
                </span>
              </div>
              {role === 'owner' && <div className="flex flex-wrap gap-3">
                <button type="button" disabled={reviewing} onClick={() => void reviewStatutoryBooks('APPROVED')} className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{tx('Xác nhận bộ sổ', 'Approve Books')}</button>
                <button type="button" disabled={reviewing} onClick={() => void reviewStatutoryBooks('REJECTED')} className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 disabled:opacity-50">{tx('Yêu cầu chỉnh dữ liệu', 'Request Revision')}</button>
                {reviewMessage && <span className="self-center text-xs font-semibold text-emerald-700">{reviewMessage}</span>}
              </div>}
              <button type="button" onClick={exportStatutoryBooks} className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-800"><FileSpreadsheet className="h-4 w-4" />{tx('Xuất dữ liệu S1/S2/S4', 'Export S1/S2/S4 CSV')}</button>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[[tx('Thuế phải nộp', 'Tax Payable'), statutoryBooks.s4TotalPayable, 'text-amber-700'], [tx('Đã nộp', 'Tax Paid'), statutoryBooks.s4TotalPaid, 'text-emerald-700'], [tx('Còn phải nộp', 'Remaining Tax'), statutoryBooks.s4TotalRemaining, 'text-rose-700']].map(([label, value, color]) => (
                  <div key={String(label)} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-[10px] font-bold uppercase text-slate-500">{label}</p><p className={`mt-1 text-lg font-black ${color}`}>{formatCurrency(Number(value))}</p></div>
                ))}
              </div>
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500"><tr><th className="px-4 py-3">{tx('Sắc thuế', 'Tax Type')}</th><th className="px-4 py-3 text-right">{tx('Doanh thu tính thuế', 'Taxable Revenue')}</th><th className="px-4 py-3 text-right">{tx('Phải nộp', 'Payable')}</th><th className="px-4 py-3 text-right">{tx('Đã nộp', 'Paid')}</th><th className="px-4 py-3 text-right">{tx('Còn lại', 'Remaining')}</th>{role === 'owner' && <th className="px-4 py-3 text-center">{tx('Thao tác', 'Action')}</th>}</tr></thead>
                  <tbody className="divide-y divide-slate-100">{statutoryBooks.s4TaxObligations.map((tax) => <tr key={tax.taxCode}><td className="px-4 py-3 font-bold text-slate-900">{tax.taxName}</td><td className="px-4 py-3 text-right">{formatCurrency(tax.taxableRevenue)}</td><td className="px-4 py-3 text-right font-bold text-amber-700">{formatCurrency(tax.taxPayable)}</td><td className="px-4 py-3 text-right text-emerald-700">{formatCurrency(tax.paidAmount)}</td><td className="px-4 py-3 text-right font-extrabold text-rose-700">{formatCurrency(tax.remainingAmount)}</td>{role === 'owner' && <td className="px-4 py-3 text-center"><button type="button" disabled={reviewing || tax.remainingAmount <= 0} onClick={() => void recordTaxPayment(tax.taxCode, tax.remainingAmount)} className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 disabled:opacity-40">{tx('Ghi nhận đã nộp', 'Record Payment')}</button></td>}</tr>)}</tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                {tx(
                  'Số thuế được hệ thống tính từ dữ liệu đã xác nhận. Mỗi lần nộp được lưu thành chứng từ riêng và tự động cập nhật số còn phải nộp.',
                  'Taxes are calculated automatically from confirmed transactions. Each payment is saved as a separate voucher and updates the remaining balance.'
                )}
              </p>
            </div>
          )}

          {/* VIEW 3: BÁO CÁO QUẢN TRỊ CÔNG NỢ */}
          {viewMode === 'debts' && (
            <div className="pt-2 space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  [tx('Dư đầu kỳ', 'Opening Balance'), data?.debtSummary?.openingBalance ?? 0, 'text-slate-900'],
                  [tx('Phát sinh nợ', 'Debt Incurred'), data?.debtSummary?.debtIncurred ?? 0, 'text-amber-700'],
                  [tx('Đã thu nợ', 'Collected'), data?.debtSummary?.amountCollected ?? 0, 'text-emerald-700'],
                  [tx('Điều chỉnh', 'Adjustments'), data?.debtSummary?.adjustments ?? 0, 'text-blue-700'],
                  [tx('Dư cuối kỳ', 'Closing Balance'), data?.debtSummary?.closingBalance ?? 0, 'text-rose-700'],
                ].map(([label, value, color]) => (
                  <div key={String(label)} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
                    <p className={`mt-1 text-sm font-extrabold ${color}`}>{formatCurrency(Number(value))}</p>
                  </div>
                ))}
              </div>

              <div className="border border-slate-200/80 rounded-2xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3.5">{tx('Mã khách', 'Code')}</th>
                        <th className="px-4 py-3.5">{tx('Khách hàng', 'Customer')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Dư đầu kỳ', 'Opening')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Phát sinh nợ', 'Incurred')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Đã thu', 'Collected')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Điều chỉnh', 'Adjustments')}</th>
                        <th className="px-4 py-3.5 text-right">{tx('Dư cuối kỳ', 'Closing')}</th>
                        <th className="px-4 py-3.5">{tx('Giao dịch cuối', 'Last Transaction')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {!data?.debts?.length ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                            <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                            <p className="text-xs font-semibold text-slate-500">{tx('Chưa có phát sinh công nợ trong phạm vi đã chọn.', 'No customer debt activity in the selected range.')}</p>
                          </td>
                        </tr>
                      ) : data.debts.map((item) => (
                        <tr key={item.customerId} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3.5 font-bold text-slate-600">{item.customerCode}</td>
                          <td className="px-4 py-3.5 font-bold text-slate-900">{item.customerName}</td>
                          <td className="px-4 py-3.5 text-right">{formatCurrency(item.openingBalance)}</td>
                          <td className="px-4 py-3.5 text-right font-bold text-amber-700">{formatCurrency(item.debtIncurred)}</td>
                          <td className="px-4 py-3.5 text-right font-bold text-emerald-700">{formatCurrency(item.amountCollected)}</td>
                          <td className="px-4 py-3.5 text-right text-blue-700">{formatCurrency(item.adjustments)}</td>
                          <td className="px-4 py-3.5 text-right font-extrabold text-rose-700">{formatCurrency(item.closingBalance)}</td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                            {item.lastTransactionAt ? formatDateTime(item.lastTransactionAt) : tx('Trước kỳ', 'Prior period')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 4: BÁO CÁO HOẠT ĐỘNG KINH DOANH */}
          {viewMode === 'operations' && data?.operations && (
            <div className="pt-2 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-amber-950">
                    {data.operations.reviewStatus === 'APPROVED' ? tx('Báo cáo đã được xác nhận', 'Report approved')
                      : data.operations.reviewStatus === 'REJECTED' ? tx('Báo cáo đang được yêu cầu chỉnh sửa', 'Revision requested for report')
                        : tx('Bản tổng hợp chờ kiểm tra', 'Summary awaiting review')}
                  </p>
                  <p className="text-xs text-amber-800">{tx('Đối chiếu đơn bán, phiếu nhập và công nợ trước khi sử dụng cho kê khai.', 'Reconcile sales orders, stock-in receipts, and receivables before filing.')}</p>
                  {data.operations.reviewedByName && (
                    <p className="mt-1 text-[11px] text-amber-700">
                      {data.operations.reviewedByName} · {data.operations.reviewedAt ? formatDateTime(data.operations.reviewedAt) : ''}
                      {data.operations.reviewNote ? ` · ${data.operations.reviewNote}` : ''}
                    </p>
                  )}
                </div>
                <span className="self-start rounded-full border border-amber-300 bg-white px-3 py-1 text-[11px] font-bold text-amber-800">
                  {data.operations.reviewStatus === 'DRAFT' ? tx('BẢN NHÁP', 'DRAFT')
                    : data.operations.reviewStatus === 'APPROVED' ? tx('ĐÃ XÁC NHẬN', 'APPROVED') : tx('CẦN CHỈNH SỬA', 'NEEDS REVISION')}
                </span>
              </div>

              {role === 'owner' && <div className="flex flex-wrap items-center gap-3">
                <FeatureGate feature="AI_ASSISTANT" fallback="locked">
                  <button
                    type="button"
                    disabled={generatingAiDraft}
                    onClick={() => void generateAiBookkeepingDraft()}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    {generatingAiDraft ? tx('AI đang phân tích…', 'AI analyzing…') : tx('Tạo nhận xét bằng AI', 'Generate AI Commentary')}
                  </button>
                </FeatureGate>
                <button
                  type="button"
                  disabled={reviewing}
                  onClick={() => void reviewOperationsReport('APPROVED')}
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {tx('Xác nhận báo cáo', 'Approve Report')}
                </button>
                <button
                  type="button"
                  disabled={reviewing}
                  onClick={() => void reviewOperationsReport('REJECTED')}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  {tx('Yêu cầu chỉnh sửa', 'Request Revision')}
                </button>
                {reviewMessage && <span className="text-xs font-semibold text-emerald-700">{reviewMessage}</span>}
              </div>}

              {role === 'owner' && aiDraft && (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5">
                  <p className="flex items-center gap-2 text-sm font-extrabold text-indigo-950"><Sparkles className="h-4 w-4" /> {tx('Bản nhận xét AI chờ chủ hộ kiểm tra', 'AI Commentary Draft (Pending Owner Review)')}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">{aiDraft.summary}</p>
                  {aiDraft.observations.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">{aiDraft.observations.map((item) => <li key={item}>{item}</li>)}</ul>}
                  {aiDraft.warnings.length > 0 && <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{aiDraft.warnings.map((item) => <p key={item}>• {item}</p>)}</div>}
                  <p className="mt-3 text-[11px] font-semibold text-indigo-800">{tx('AI chỉ diễn giải số liệu do hệ thống tính. Hãy đối chiếu chứng từ trước khi xác nhận báo cáo.', 'AI only interprets system-calculated figures. Verify supporting vouchers before approving the report.')}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  [tx('Doanh thu bán hàng', 'Sales Revenue'), data.operations.salesRevenue, tx('Từ đơn đã xác nhận', 'From confirmed sales orders')],
                  [tx('Tiền đã thu', 'Cash Collected'), data.operations.cashCollected, tx('Thu ngay khi bán và thu nợ', 'Direct sales cash and debt collections')],
                  [tx('Nợ phát sinh', 'Debt Incurred'), data.operations.debtIncurred, tx('Giá trị bán chưa thu trong kỳ', 'Unpaid sales value in period')],
                  [tx('Đã thu công nợ', 'Debt Collected'), data.operations.debtCollected, tx('Các lần khách trả nợ trong kỳ', 'Customer debt repayments in period')],
                  [tx('Công nợ cuối kỳ', 'Closing Receivables'), data.operations.closingReceivables, tx('Số phải thu tại cuối phạm vi báo cáo', 'Receivables balance at period end')],
                  [tx('Giá trị nhập hàng', 'Stock Purchase Value'), data.operations.stockPurchaseValue, tx('Phiếu nhập kho đã xác nhận', 'Confirmed stock-in receipts')],
                  [tx('Dòng tiền hoạt động', 'Net Operating Cash Flow'), data.operations.netOperatingCashFlow, tx('Tiền đã thu trừ giá trị nhập hàng', 'Cash collected minus stock purchases')],
                ].map(([label, value, note]) => (
                  <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
                    <p className={`mt-2 text-xl font-extrabold ${Number(value) < 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                      {formatCurrency(Number(value))}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">{note}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-600">{tx('Đơn bán đã xác nhận', 'Confirmed sales orders')}</span>
                  <strong className="text-lg text-slate-900">{data.operations.confirmedOrders.toLocaleString(intlLocale)}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-600">{tx('Phiếu nhập đã xác nhận', 'Confirmed stock-in receipts')}</span>
                  <strong className="text-lg text-slate-900">{data.operations.confirmedStockImports.toLocaleString(intlLocale)}</strong>
                </div>
              </div>

              <p className="text-xs leading-5 text-slate-500">
                {tx(
                  'Báo cáo này phục vụ quản trị nội bộ. “Dòng tiền hoạt động” không phải lợi nhuận kế toán vì hệ thống chưa phân bổ giá vốn theo lượng hàng thực tế đã bán và chưa ghi nhận đầy đủ các chi phí vận hành khác.',
                  'This report is for internal management only. "Net Operating Cash Flow" is not accounting profit because COGS is not allocated to sold units here and other operating expenses are not fully recorded.'
                )}
              </p>
            </div>
          )}

          {viewMode === 'templates' && (
            <div className="space-y-5 pt-2">
              {templateLoadError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
                  {templateLoadError}
                </div>
              )}
              {filledTemplates.length === 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                  {tx(
                    'Chưa có biểu mẫu ACTIVE có phiên bản hợp lệ. Admin cần tạo hoặc kích hoạt biểu mẫu trước.',
                    'No ACTIVE template with a valid version found. Admin must create or activate a template first.'
                  )}
                </div>
              )}
              {filledTemplates.map((report) => (
                <section key={report.templateId} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="flex flex-col gap-2 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="font-extrabold text-slate-950">
                        {localizeSystemReportTemplate(report.templateName, locale)}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {localizeSystemReportTemplate(report.officialFormCode || report.templateCode, locale)} · {tx('Phiên bản', 'Version')} {report.versionNumber ?? '—'}
                        {report.legalBasis ? ` · ${localizeSystemReportTemplate(report.legalBasis, locale)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 self-start">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                        {report.rows.length} {tx('dòng đã điền', 'filled rows')}
                      </span>
                      <button type="button" disabled={report.rows.length === 0} onClick={() => exportFilledTemplate(report)} className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-700 disabled:opacity-40">
                        <FileSpreadsheet className="h-3.5 w-3.5" /> {tx('Xuất CSV', 'Export CSV')}
                      </button>
                    </div>
                  </div>
                  {report.warnings.length > 0 && (
                    <div className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-900">
                      {report.warnings.map((warning) => <p key={warning}>• {warning}</p>)}
                    </div>
                  )}
                  {report.columns.length > 0 && report.rows.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-max text-left text-xs text-slate-700">
                        <thead className="border-b border-slate-200 bg-white text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          <tr>{report.columns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}</tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {report.rows.map((row, rowIndex) => (
                            <tr key={`${report.templateId}-${rowIndex}`} className="hover:bg-slate-50">
                              {report.columns.map((column) => (
                                <td key={column.key} className={`px-4 py-3 ${column.type === 'currency' || column.type === 'number' ? 'text-right' : ''}`}>
                                  {formatTemplateValue(row[column.key], column)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="px-5 py-8 text-center text-sm text-slate-500">{tx('Chưa có dữ liệu có thể điền vào biểu mẫu này.', 'No data available to populate this template.')}</div>
                  )}
                </section>
              ))}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
