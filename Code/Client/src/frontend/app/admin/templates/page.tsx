'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus, Pencil, RefreshCw, Search, Clock,
  X, Check, Pause, Play, ChevronLeft, ChevronRight, AlertTriangle,
  Table, Trash2, RotateCcw, Columns, Eye, ChevronDown, Filter
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiClient } from '@/app/lib/apiClient';
import { getStoredLocale, useI18n } from '@/app/lib/i18n';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TemplateListItem {
  id: number;
  templateCode: string;
  templateName: string;
  templateType: string;
  currentVersionNumber: number | null;
  status: 'ACTIVE' | 'INACTIVE';
  updatedAt: string | null;
}

interface TemplateVersionItem {
  id: number;
  versionNumber: number;
  configurationJson: unknown;
  updatedBy: number | null;
  status: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  changeSummary?: string | null;
  createdAt: string | null;
}

interface TemplateDetail {
  id: number;
  templateCode: string;
  templateName: string;
  templateType: string;
  officialFormCode: string | null;
  legalBasis: string | null;
  description: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdBy: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  currentVersionId: number | null;
  currentVersionNumber: number | null;
  currentConfigurationJson: unknown;
  versionHistory: TemplateVersionItem[];
}

interface PageData<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface ColumnConfigItem {
  id: string;
  key: string;
  label: string;
  type: 'text' | 'currency' | 'number' | 'date';
  required: boolean;
}

export interface TemplatePreset {
  name: string;
  officialFormCode: string;
  legalBasis: string;
  description: string;
  columns: Omit<ColumnConfigItem, 'id'>[];
}

// ─── Standard Profiles (Thông tư 88/2021/TT-BTC & Thông tư 40/2021/TT-BTC) ────

const STANDARD_PRESETS: Record<string, TemplatePreset> = {
  REVENUE_LEDGER: {
    name: 'Sổ chi tiết doanh thu bán hàng hóa, dịch vụ',
    officialFormCode: 'Mẫu số S1-HKD',
    legalBasis: 'Thông tư 88/2021/TT-BTC',
    description: 'Dùng để theo dõi chi tiết doanh thu bán hàng hóa, dịch vụ theo từng nhóm ngành nghề tính thuế.',
    columns: [
      { key: 'voucherDate', label: 'Ngày ghi chứng từ', type: 'date', required: true },
      { key: 'invoiceNumber', label: 'Số hiệu hóa đơn / chứng từ', type: 'text', required: true },
      { key: 'customerName', label: 'Họ tên người mua hàng', type: 'text', required: false },
      { key: 'productName', label: 'Tên mặt hàng / Dịch vụ', type: 'text', required: true },
      { key: 'unit', label: 'Đơn vị tính', type: 'text', required: false },
      { key: 'quantity', label: 'Số lượng', type: 'number', required: true },
      { key: 'unitPrice', label: 'Đơn giá bán', type: 'currency', required: true },
      { key: 'revenue', label: 'Doanh thu bán hàng', type: 'currency', required: true },
      { key: 'vatAmount', label: 'Tiền thuế GTGT', type: 'currency', required: false },
      { key: 'notes', label: 'Ghi chú', type: 'text', required: false },
    ],
  },
  INVENTORY_LEDGER: {
    name: 'Sổ chi tiết vật liệu, dụng cụ, sản phẩm, hàng hóa',
    officialFormCode: 'Mẫu số S2-HKD',
    legalBasis: 'Thông tư 88/2021/TT-BTC',
    description: 'Theo dõi số lượng và giá trị nhập, xuất, tồn theo dữ liệu kho đã xác nhận.',
    columns: [
      { key: 'productCode', label: 'Mã sản phẩm', type: 'text', required: true },
      { key: 'productName', label: 'Tên sản phẩm', type: 'text', required: true },
      { key: 'unit', label: 'Đơn vị tính', type: 'text', required: true },
      { key: 'openingQuantity', label: 'Tồn đầu số lượng', type: 'number', required: true },
      { key: 'openingValue', label: 'Tồn đầu tiền', type: 'currency', required: true },
      { key: 'stockInQuantity', label: 'Nhập số lượng', type: 'number', required: true },
      { key: 'stockInValue', label: 'Tiền nhập', type: 'currency', required: true },
      { key: 'stockOutQuantity', label: 'Xuất số lượng', type: 'number', required: true },
      { key: 'stockOutValue', label: 'Giá vốn xuất', type: 'currency', required: true },
      { key: 'closingQuantity', label: 'Tồn cuối số lượng', type: 'number', required: true },
      { key: 'closingValue', label: 'Tồn cuối tiền', type: 'currency', required: true },
    ],
  },
  EXPENSE_LEDGER: {
    name: 'Sổ chi tiết chi phí sản xuất, kinh doanh',
    officialFormCode: 'Mẫu số S2-HKD',
    legalBasis: 'Thông tư 88/2021/TT-BTC',
    description: 'Theo dõi chi tiết các khoản chi phí tiền mua hàng, tiền nhân công và chi phí quản lý.',
    columns: [
      { key: 'expenseDate', label: 'Ngày chi tiền', type: 'date', required: true },
      { key: 'voucherNo', label: 'Số phiếu chi / hóa đơn', type: 'text', required: true },
      { key: 'category', label: 'Khoản mục chi phí', type: 'text', required: true },
      { key: 'amount', label: 'Số tiền chi', type: 'currency', required: true },
      { key: 'payee', label: 'Người nhận tiền', type: 'text', required: false },
      { key: 'description', label: 'Diễn giải nội dung chi', type: 'text', required: true },
      { key: 'notes', label: 'Ghi chú', type: 'text', required: false },
    ],
  },
  DEBT_REPORT: {
    name: 'Báo cáo tổng hợp và theo dõi công nợ',
    officialFormCode: 'Mẫu quản trị công nợ',
    legalBasis: 'Chế độ kế toán quản trị HBDT',
    description: 'Theo dõi số dư nợ đầu kỳ, phát sinh tăng, số đã thanh toán và dư nợ cuối kỳ của khách hàng/NCC.',
    columns: [
      { key: 'partnerCode', label: 'Mã đối tác (Khách hàng/NCC)', type: 'text', required: true },
      { key: 'partnerName', label: 'Tên đối tác', type: 'text', required: true },
      { key: 'openingBalance', label: 'Dư nợ đầu kỳ', type: 'currency', required: true },
      { key: 'incurredAmount', label: 'Số phát sinh tăng', type: 'currency', required: true },
      { key: 'paidAmount', label: 'Số đã thanh toán', type: 'currency', required: true },
      { key: 'closingBalance', label: 'Dư nợ còn lại cuối kỳ', type: 'currency', required: true },
    ],
  },
  CASH_FLOW: {
    name: 'Sổ theo dõi tình hình thanh toán và quỹ tiền mặt',
    officialFormCode: 'Mẫu số S3-HKD',
    legalBasis: 'Thông tư 88/2021/TT-BTC',
    description: 'Ghi nhận dòng tiền thu vào, chi ra và biến động số dư tồn quỹ tiền mặt, tiền gửi ngân hàng.',
    columns: [
      { key: 'transactionDate', label: 'Ngày phát sinh', type: 'date', required: true },
      { key: 'voucherNo', label: 'Số chứng từ', type: 'text', required: true },
      { key: 'description', label: 'Diễn giải dòng tiền', type: 'text', required: true },
      { key: 'cashIn', label: 'Tiền thu vào (+)', type: 'currency', required: true },
      { key: 'cashOut', label: 'Tiền chi ra (-)', type: 'currency', required: true },
      { key: 'balance', label: 'Số dư tồn quỹ', type: 'currency', required: true },
    ],
  },
  TAX_SUMMARY: {
    name: 'Tờ khai tổng hợp nghĩa vụ thuế hộ kinh doanh',
    officialFormCode: 'Mẫu tờ khai 01/CNKD',
    legalBasis: 'Thông tư 40/2021/TT-BTC',
    description: 'Báo cáo xác định doanh thu tính thuế và nghĩa vụ thuế GTGT, TNCN theo từng ngành nghề.',
    columns: [
      { key: 'taxCategory', label: 'Ngành nghề tính thuế', type: 'text', required: true },
      { key: 'taxableRevenue', label: 'Doanh thu tính thuế', type: 'currency', required: true },
      { key: 'vatRate', label: 'Tỷ lệ thuế GTGT (%)', type: 'text', required: true },
      { key: 'pitRate', label: 'Tỷ lệ thuế TNCN (%)', type: 'text', required: true },
      { key: 'totalTax', label: 'Tổng tiền thuế phải nộp', type: 'currency', required: true },
    ],
  },
  TAX_OBLIGATION_LEDGER: {
    name: 'Sổ theo dõi tình hình thực hiện nghĩa vụ thuế',
    officialFormCode: 'Mẫu số S4-HKD',
    legalBasis: 'Thông tư 88/2021/TT-BTC',
    description: 'Theo dõi số thuế phải nộp, đã nộp và còn phải nộp theo từng sắc thuế.',
    columns: [
      { key: 'taxCode', label: 'Mã sắc thuế', type: 'text', required: true },
      { key: 'taxName', label: 'Tên sắc thuế', type: 'text', required: true },
      { key: 'taxableRevenue', label: 'Doanh thu tính thuế', type: 'currency', required: true },
      { key: 'taxPayable', label: 'Số phải nộp', type: 'currency', required: true },
      { key: 'paidAmount', label: 'Số đã nộp', type: 'currency', required: true },
      { key: 'remainingAmount', label: 'Số còn phải nộp', type: 'currency', required: true },
    ],
  },
  BALANCE_SHEET: {
    name: 'Bảng cân đối tình hình tài chính quản trị',
    officialFormCode: 'Báo cáo tài chính quản trị',
    legalBasis: 'Chuẩn mực kế toán hộ kinh doanh',
    description: 'Tổng hợp số dư tài sản, nguồn vốn và công nợ của hộ kinh doanh đầu kỳ và cuối kỳ.',
    columns: [
      { key: 'indicator', label: 'Chỉ tiêu tài chính', type: 'text', required: true },
      { key: 'code', label: 'Mã số chỉ tiêu', type: 'text', required: true },
      { key: 'startPeriod', label: 'Số đầu kỳ', type: 'currency', required: true },
      { key: 'endPeriod', label: 'Số cuối kỳ', type: 'currency', required: true },
    ],
  },
};

const TYPE_PREFIX: Record<string, string> = {
  REVENUE_LEDGER: 'RL',
  INVENTORY_LEDGER: 'IL',
  EXPENSE_LEDGER: 'EL',
  DEBT_REPORT: 'DR',
  CASH_FLOW: 'CF',
  TAX_SUMMARY: 'TS',
  TAX_OBLIGATION_LEDGER: 'TL',
  BALANCE_SHEET: 'BS',
};

const inputClass =
  'w-full rounded-xl border border-zinc-700/80 bg-zinc-800/60 px-4 py-2.5 text-sm text-white outline-none transition focus:border-zinc-400';

const PAGE_SIZE = 10;

// ─── Custom Filter Select Component ─────────────────────────────────────────

interface FilterOption {
  value: string;
  label: string;
}

function CustomFilterSelect({
  options,
  value,
  onChange,
  placeholder,
  icon: Icon,
}: {
  options: FilterOption[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  icon?: React.ElementType;
}) {
  const { tx } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative flex-shrink-0" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-all cursor-pointer min-w-[170px] sm:min-w-[190px] select-none ${
          isOpen
            ? 'border-zinc-500 bg-zinc-800/90 text-white ring-2 ring-zinc-500/20 shadow-lg'
            : value
              ? 'border-zinc-700/90 bg-zinc-800/80 text-white hover:border-zinc-600'
              : 'border-zinc-800/90 bg-zinc-950/80 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900'
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          {Icon && <Icon className="w-4 h-4 text-zinc-400 flex-shrink-0" />}
          <span className="truncate">{selectedOption?.label || placeholder || tx('Tất cả', 'All')}</span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-zinc-400 flex-shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-white' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 sm:right-auto sm:left-0 top-full mt-1.5 z-50 min-w-[210px] rounded-xl border border-zinc-700/80 bg-zinc-900/95 p-1.5 shadow-2xl backdrop-blur-md"
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-all text-left cursor-pointer ${
                    isSelected
                      ? 'bg-zinc-800 text-white font-bold'
                      : 'text-zinc-300 hover:bg-zinc-800/60 hover:text-white'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Page Component ───────────────────────────────────────────────────────────

export default function FinancialTemplateManagementPage() {
  const { locale, tx, intlLocale } = useI18n();

  const typeOptions = useMemo<FilterOption[]>(() => [
    { value: '', label: tx('Tất cả loại báo cáo', 'All report types') },
    { value: 'REVENUE_LEDGER', label: tx('Sổ chi tiết doanh thu', 'Revenue Ledger') },
    { value: 'INVENTORY_LEDGER', label: tx('S2-HKD · Sổ nhập, xuất, tồn', 'S2-HKD · Inventory Ledger') },
    { value: 'EXPENSE_LEDGER', label: tx('Sổ chi phí kinh doanh', 'Expense Ledger') },
    { value: 'DEBT_REPORT', label: tx('Báo cáo công nợ', 'Debt Report') },
    { value: 'CASH_FLOW', label: tx('Lưu chuyển tiền tệ', 'Cash Flow') },
    { value: 'TAX_SUMMARY', label: tx('Tờ khai tổng hợp thuế', 'Tax Summary') },
    { value: 'TAX_OBLIGATION_LEDGER', label: tx('S4-HKD · Sổ nghĩa vụ thuế', 'S4-HKD · Tax Obligation Ledger') },
    { value: 'BALANCE_SHEET', label: tx('Bảng cân đối kế toán', 'Balance Sheet') },
  ], [tx]);

  const typeLabels = useMemo<Record<string, string>>(() => ({
    REVENUE_LEDGER: tx('Sổ doanh thu', 'Revenue Ledger'),
    INVENTORY_LEDGER: tx('Sổ nhập, xuất, tồn', 'Inventory Ledger'),
    EXPENSE_LEDGER: tx('Sổ chi phí', 'Expense Ledger'),
    DEBT_REPORT: tx('Báo cáo công nợ', 'Debt Report'),
    CASH_FLOW: tx('Lưu chuyển tiền tệ', 'Cash Flow'),
    TAX_SUMMARY: tx('Tổng hợp thuế', 'Tax Summary'),
    TAX_OBLIGATION_LEDGER: tx('Sổ nghĩa vụ thuế', 'Tax Obligations'),
    BALANCE_SHEET: tx('Bảng cân đối', 'Balance Sheet'),
  }), [tx]);

  const statusOptions = useMemo<FilterOption[]>(() => [
    { value: '', label: tx('Tất cả trạng thái', 'All statuses') },
    { value: 'ACTIVE', label: tx('Đang hoạt động', 'Active') },
    { value: 'INACTIVE', label: tx('Ngừng hoạt động', 'Inactive') },
  ], [tx]);

  // ── List state ──
  const [templates, setTemplates] = useState<TemplateListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [isFirst, setIsFirst] = useState(true);
  const [isLast, setIsLast] = useState(true);

  // ── Filters ──
  const [keyword, setKeyword] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // ── Notifications ──
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // ── Create/Edit Modal State ──
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formType, setFormType] = useState('REVENUE_LEDGER');
  const [formOfficialCode, setFormOfficialCode] = useState('');
  const [formLegalBasis, setFormLegalBasis] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formEffectiveFrom, setFormEffectiveFrom] = useState('');
  const [changeSummary, setChangeSummary] = useState('');

  // Column Configuration Table State
  const [columns, setColumns] = useState<ColumnConfigItem[]>([]);

  // ── Version history modal ──
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [versionModalTitle, setVersionModalTitle] = useState('');
  const [versionHistory, setVersionHistory] = useState<TemplateVersionItem[]>([]);
  const [currentVersionId, setCurrentVersionId] = useState<number | null>(null);
  const [selectedVersionColumns, setSelectedVersionColumns] = useState<Array<{ key?: string; label?: string; type?: string; required?: boolean }> | null>(null);

  // ── Debounced search ──
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKeyword(keyword), 350);
    return () => clearTimeout(timer);
  }, [keyword]);

  // Auto-dismiss alerts
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 4500);
    return () => clearTimeout(t);
  }, [error]);

  // ═══════════════════════════════════════════════════════════════════════════
  // API: Load templates list
  // ═══════════════════════════════════════════════════════════════════════════

  const loadTemplates = useCallback(async (page = 0) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('size', String(PAGE_SIZE));
      if (debouncedKeyword.trim()) {
        params.set('search', debouncedKeyword.trim());
        params.set('keyword', debouncedKeyword.trim());
      }
      if (filterType) {
        params.set('type', filterType);
        params.set('templateType', filterType);
      }
      if (filterStatus) {
        params.set('status', filterStatus);
      }

      const res = await apiClient.get<PageData<TemplateListItem>>(
        `/api/admin/templates?${params.toString()}`
      );

      setTemplates(res.content || []);
      setTotalPages(res.totalPages || 0);
      setTotalElements(res.totalElements || 0);
      setIsFirst(res.first ?? true);
      setIsLast(res.last ?? true);
      setCurrentPage(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : (getStoredLocale() === 'en' ? 'Failed to load report templates' : 'Không thể tải danh sách mẫu báo cáo'));
    } finally {
      setLoading(false);
    }
  }, [debouncedKeyword, filterType, filterStatus]);

  useEffect(() => {
    void loadTemplates(0);
  }, [loadTemplates]);

  // Client-side fallback filter to guarantee instantaneous and reliable UI responsiveness
  const displayedTemplates = useMemo(() => {
    let list = [...templates];
    if (filterType) {
      list = list.filter((t) => t.templateType === filterType);
    }
    if (filterStatus) {
      list = list.filter((t) => t.status === filterStatus);
    }
    if (debouncedKeyword.trim()) {
      const kw = debouncedKeyword.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.templateName.toLowerCase().includes(kw) ||
          t.templateCode.toLowerCase().includes(kw)
      );
    }
    return list;
  }, [templates, filterType, filterStatus, debouncedKeyword]);

  // ═══════════════════════════════════════════════════════════════════════════
  // API: Toggle status (ACTIVE / INACTIVE)
  // ═══════════════════════════════════════════════════════════════════════════

  const handleToggleStatus = async (tmpl: TemplateListItem) => {
    const newStatus = tmpl.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiClient.patch(`/api/admin/templates/${tmpl.id}/status`, {
        status: newStatus,
      });
      setNotice(
        tx(
          `Đã ${newStatus === 'ACTIVE' ? 'kích hoạt' : 'ngừng hoạt động'} mẫu "${tmpl.templateName}"`,
          `${newStatus === 'ACTIVE' ? 'Activated' : 'Deactivated'} template "${tmpl.templateName}"`
        )
      );
      await loadTemplates(currentPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể thay đổi trạng thái', 'Failed to change status'));
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // Helper: Load Standard Profile by Type
  // ═══════════════════════════════════════════════════════════════════════════

  const loadStandardProfile = (type: string, isCreate = true) => {
    const preset = STANDARD_PRESETS[type] || STANDARD_PRESETS.REVENUE_LEDGER;
    setFormType(type);

    const initialCols: ColumnConfigItem[] = preset.columns.map((col, idx) => ({
      ...col,
      id: `${col.key}_${idx}`,
    }));
    setColumns(initialCols);

    if (isCreate) {
      const prefix = TYPE_PREFIX[type] || 'RPT';
      const randomSuffix = Math.floor(100 + Math.random() * 900);
      setFormCode(`${prefix}-${new Date().getFullYear()}-${randomSuffix}`);
      setFormName(preset.name);
      setFormOfficialCode(preset.officialFormCode);
      setFormLegalBasis(preset.legalBasis);
      setFormDescription(preset.description);
    }
  };

  // ── Column Configuration Actions ──

  const handleUpdateColumnLabel = (id: string, label: string) => {
    setColumns(columns.map((c) => (c.id === id ? { ...c, label } : c)));
  };

  const handleUpdateColumnType = (id: string, type: ColumnConfigItem['type']) => {
    setColumns(columns.map((c) => (c.id === id ? { ...c, type } : c)));
  };

  const handleToggleColumnRequired = (id: string) => {
    setColumns(columns.map((c) => (c.id === id ? { ...c, required: !c.required } : c)));
  };

  const handleRemoveColumn = (id: string) => {
    if (columns.length <= 1) {
      setError(tx('Mẫu báo cáo bắt buộc phải có ít nhất 1 cột', 'Template must have at least 1 column'));
      return;
    }
    setColumns(columns.filter((c) => c.id !== id));
  };

  const handleAddColumn = () => {
    const timestamp = Date.now().toString().slice(-4);
    const newCol: ColumnConfigItem = {
      id: `custom_${timestamp}`,
      key: `col_${timestamp}`,
      label: tx('Cột mới', 'New column'),
      type: 'text',
      required: false,
    };
    setColumns([...columns, newCol]);
  };

  const handleResetToStandardColumns = () => {
    const preset = STANDARD_PRESETS[formType] || STANDARD_PRESETS.REVENUE_LEDGER;
    const standardCols: ColumnConfigItem[] = preset.columns.map((col, idx) => ({
      ...col,
      id: `${col.key}_${idx}`,
    }));
    setColumns(standardCols);
    setNotice(tx('Đã khôi phục danh sách cột về chuẩn quy định của Bộ Tài chính', 'Restored columns to Ministry of Finance standard'));
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // Modal: Open Create
  // ═══════════════════════════════════════════════════════════════════════════

  const openCreate = () => {
    setEditId(null);
    setFormEffectiveFrom('');
    setChangeSummary('');
    loadStandardProfile('REVENUE_LEDGER', true);
    setModalOpen(true);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // Modal: Open Edit
  // ═══════════════════════════════════════════════════════════════════════════

  const openEdit = async (id: number) => {
    setError('');
    try {
      const detail = await apiClient.get<TemplateDetail>(`/api/admin/templates/${id}`);
      setEditId(detail.id);
      setFormCode(detail.templateCode);
      setFormName(detail.templateName);
      setFormType(detail.templateType);
      setFormOfficialCode(detail.officialFormCode || '');
      setFormLegalBasis(detail.legalBasis || '');
      setFormDescription(detail.description || '');
      setFormEffectiveFrom('');
      setChangeSummary('');

      // Parse existing columns configuration
      const config = detail.currentConfigurationJson as { fields?: Array<{ key?: string; label?: string; type?: ColumnConfigItem['type']; required?: boolean }> } | null;
      if (config && Array.isArray(config.fields) && config.fields.length > 0) {
        const loaded: ColumnConfigItem[] = config.fields.map((f, idx: number) => ({
          id: f.key || `col_${idx}`,
          key: f.key || `key_${idx}`,
          label: f.label || f.key || tx('Cột không tên', 'Untitled column'),
          type: f.type || 'text',
          required: f.required !== false,
        }));
        setColumns(loaded);
      } else {
        loadStandardProfile(detail.templateType, false);
      }

      setModalOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể lấy thông tin chi tiết', 'Failed to load template details'));
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // Modal: Version history
  // ═══════════════════════════════════════════════════════════════════════════

  const openVersionHistory = async (id: number, name: string) => {
    setError('');
    try {
      const detail = await apiClient.get<TemplateDetail>(`/api/admin/templates/${id}`);
      setVersionModalTitle(name);
      setVersionHistory(detail.versionHistory || []);
      setCurrentVersionId(detail.currentVersionId);
      setSelectedVersionColumns(null);
      setVersionModalOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể tải lịch sử phiên bản', 'Failed to load version history'));
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // Form Submit: Create / Update
  // ═══════════════════════════════════════════════════════════════════════════

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!formName.trim()) {
      setError(tx('Vui lòng nhập tên mẫu báo cáo', 'Please enter a template name'));
      return;
    }

    if (columns.length === 0) {
      setError(tx('Mẫu báo cáo bắt buộc phải có ít nhất 1 cột', 'Template must have at least 1 column'));
      return;
    }

    // Build structured JSON schema according to accounting standards
    const finalConfig = {
      title: formName.trim(),
      officialFormCode: formOfficialCode.trim() || null,
      legalBasis: formLegalBasis.trim() || null,
      description: formDescription.trim() || null,
      fields: columns.map((col) => ({
        key: col.key,
        label: col.label.trim(),
        type: col.type,
        required: col.required,
      })),
    };

    setSaving(true);
    setError('');

    try {
      if (editId) {
        await apiClient.put(`/api/admin/templates/${editId}`, {
          name: formName.trim(),
          templateName: formName.trim(),
          officialFormCode: formOfficialCode.trim() || null,
          legalBasis: formLegalBasis.trim() || null,
          description: formDescription.trim() || null,
          configurationJson: finalConfig,
          effectiveFrom: formEffectiveFrom ? formEffectiveFrom : null,
          changeSummary: changeSummary.trim() || tx('Cập nhật cấu hình cột báo cáo', 'Updated report column configuration'),
        });
        setNotice(
          tx(
            `Đã cập nhật mẫu "${formName}" (phiên bản mới được lưu thành công)`,
            `Updated template "${formName}" (new version saved)`
          )
        );
      } else {
        await apiClient.post('/api/admin/templates', {
          name: formName.trim(),
          templateName: formName.trim(),
          templateCode: formCode.trim().toUpperCase(),
          type: formType,
          templateType: formType,
          officialFormCode: formOfficialCode.trim() || null,
          legalBasis: formLegalBasis.trim() || null,
          description: formDescription.trim() || null,
          configurationJson: finalConfig,
        });
        setNotice(
          tx(
            `Đã tạo thành công mẫu báo cáo "${formName}"`,
            `Created report template "${formName}"`
          )
        );
      }
      setModalOpen(false);
      await loadTemplates(currentPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Có lỗi xảy ra khi lưu mẫu báo cáo', 'Failed to save report template'));
    } finally {
      setSaving(false);
    }
  };

  // ── Format date helper ──
  const formatDate = (isoStr: string | null) => {
    if (!isoStr) return '—';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString(intlLocale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="space-y-6 relative pb-10">
      {/* Toast Alert */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -50, scale: 0.9 }}
            className="fixed top-6 right-6 z-50 bg-emerald-950/90 border border-emerald-500 text-emerald-200 px-5 py-3 rounded-2xl flex items-center gap-3 backdrop-blur-md shadow-2xl"
          >
            <div className="p-1 bg-emerald-500 rounded-full text-zinc-950">
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
            <span className="text-sm font-semibold">{notice}</span>
          </motion.div>
        )}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -50, scale: 0.9 }}
            className="fixed top-6 right-6 z-50 bg-red-950/90 border border-red-500 text-red-200 px-5 py-3 rounded-2xl flex items-center gap-3 backdrop-blur-md shadow-2xl"
          >
            <div className="p-1 bg-red-500 rounded-full text-zinc-950">
              <AlertTriangle className="w-4 h-4 stroke-[3]" />
            </div>
            <span className="text-sm font-semibold">{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            {tx('Quản lý Mẫu Báo cáo Tài chính', 'Financial Report Templates')}
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            {tx('Quản lý và cấu hình các mẫu báo cáo, sổ sách kế toán theo quy định của Bộ Tài chính.', 'Manage and configure accounting ledgers and financial report templates.')}
          </p>
        </div>
        <button
          onClick={openCreate}
          className="bg-white hover:bg-zinc-200 text-zinc-950 font-bold px-5 py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-105 active:scale-95 shadow-lg flex-shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[3]" /> {tx('Tạo mẫu mới', 'New Template')}
        </button>
      </div>

      {/* Filter and search bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center bg-zinc-900 border border-zinc-800 rounded-2xl p-4 gap-3 shadow-sm">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Search className="w-5 h-5 text-zinc-400 flex-shrink-0" />
          <input
            type="text"
            placeholder={tx('Tìm kiếm theo tên hoặc mã mẫu...', 'Search by template name or code...')}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="bg-transparent border-none outline-none w-full text-sm text-white placeholder-zinc-500"
          />
          {keyword && (
            <button
              onClick={() => setKeyword('')}
              className="p-1 text-zinc-500 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0 flex-wrap sm:flex-nowrap">
          <CustomFilterSelect
            options={typeOptions}
            value={filterType}
            onChange={(val) => {
              setFilterType(val);
              setCurrentPage(0);
            }}
            placeholder={tx('Tất cả loại báo cáo', 'All report types')}
            icon={Filter}
          />

          <CustomFilterSelect
            options={statusOptions}
            value={filterStatus}
            onChange={(val) => {
              setFilterStatus(val);
              setCurrentPage(0);
            }}
            placeholder={tx('Tất cả trạng thái', 'All statuses')}
          />

          <button
            onClick={() => loadTemplates(currentPage)}
            disabled={loading}
            className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-2.5 text-zinc-400 hover:text-white hover:bg-zinc-800 hover:border-zinc-700 transition-all flex-shrink-0 cursor-pointer disabled:opacity-50"
            title={tx('Tải lại', 'Reload')}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main content table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 font-semibold bg-zinc-800/20">
                <th className="p-4 pl-6">{tx('Mã mẫu', 'Code')}</th>
                <th className="p-4">{tx('Tên mẫu báo cáo', 'Template Name')}</th>
                <th className="p-4">{tx('Loại biểu mẫu', 'Report Type')}</th>
                <th className="p-4 text-center">{tx('Phiên bản', 'Version')}</th>
                <th className="p-4 text-center">{tx('Trạng thái', 'Status')}</th>
                <th className="p-4">{tx('Cập nhật', 'Updated')}</th>
                <th className="p-4 pr-6 text-right">{tx('Thao tác', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center text-zinc-500 text-sm">
                    <div className="flex flex-col items-center gap-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-zinc-400" />
                      <span>{tx('Đang tải danh sách mẫu báo cáo...', 'Loading report templates...')}</span>
                    </div>
                  </td>
                </tr>
              ) : displayedTemplates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center text-zinc-500 text-sm">
                    {keyword || filterType || filterStatus
                      ? tx('Không tìm thấy mẫu báo cáo nào khớp với bộ lọc', 'No templates match your filters')
                      : tx('Chưa có mẫu báo cáo nào trong hệ thống', 'No report templates yet')}
                  </td>
                </tr>
              ) : (
                displayedTemplates.map((tmpl) => (
                  <tr key={tmpl.id} className="hover:bg-zinc-800/20 transition-colors">
                    <td className="p-4 pl-6 font-mono text-xs text-zinc-300">
                      {tmpl.templateCode}
                    </td>
                    <td className="p-4 font-semibold text-white">{tmpl.templateName}</td>
                    <td className="p-4">
                      <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-300 border border-zinc-700/60">
                        {typeLabels[tmpl.templateType] || tmpl.templateType}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-mono font-semibold bg-zinc-800 text-zinc-400 border border-zinc-700/50">
                        v{tmpl.currentVersionNumber ?? 1}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                          tmpl.status === 'ACTIVE'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-zinc-800 text-zinc-500 border border-zinc-700/60'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            tmpl.status === 'ACTIVE' ? 'bg-emerald-400' : 'bg-zinc-500'
                          }`}
                        />
                        {tmpl.status === 'ACTIVE' ? tx('Đang hoạt động', 'Active') : tx('Ngừng hoạt động', 'Inactive')}
                      </span>
                    </td>
                    <td className="p-4 text-zinc-400 text-xs">
                      {formatDate(tmpl.updatedAt)}
                    </td>
                    <td className="p-4 pr-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(tmpl.id)}
                          title={tx('Cấu hình & chỉnh sửa mẫu', 'Configure & edit template')}
                          className="p-2 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openVersionHistory(tmpl.id, tmpl.templateName)}
                          title={tx('Lịch sử phiên bản', 'Version history')}
                          className="p-2 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                        >
                          <Clock className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(tmpl)}
                          title={tmpl.status === 'ACTIVE' ? tx('Ngừng hoạt động', 'Deactivate') : tx('Kích hoạt', 'Activate')}
                          className="p-2 hover:bg-zinc-800 text-zinc-400 hover:text-emerald-400 rounded-lg transition-colors cursor-pointer"
                        >
                          {tmpl.status === 'ACTIVE' ? (
                            <Pause className="w-4 h-4 text-zinc-400 hover:text-amber-400" />
                          ) : (
                            <Play className="w-4 h-4 text-zinc-400 hover:text-emerald-400" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-800 px-6 py-4 bg-zinc-900/50">
            <span className="text-xs text-zinc-400">
              {locale === 'en' ? (
                <>
                  Page <span className="text-white font-semibold">{currentPage + 1}</span> /{' '}
                  <span className="text-white font-semibold">{totalPages}</span> ({totalElements} total)
                </>
              ) : (
                <>
                  Trang <span className="text-white font-semibold">{currentPage + 1}</span> /{' '}
                  <span className="text-white font-semibold">{totalPages}</span> (Tổng{' '}
                  {totalElements} mẫu)
                </>
              )}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={isFirst || loading}
                onClick={() => loadTemplates(currentPage - 1)}
                className="p-2 rounded-xl border border-zinc-700/80 bg-zinc-800/40 text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title={tx('Trang trước', 'Previous page')}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={isLast || loading}
                onClick={() => loadTemplates(currentPage + 1)}
                className="p-2 rounded-xl border border-zinc-700/80 bg-zinc-800/40 text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title={tx('Trang sau', 'Next page')}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* Create / Edit Modal (Chuẩn Kế toán & Cấu hình Cột Chuyên nghiệp)   */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-3xl bg-zinc-900 border border-zinc-800 rounded-3xl p-6 md:p-8 shadow-2xl my-8 overflow-hidden max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-4 border-b border-zinc-800 mb-5 flex-shrink-0">
                <div>
                  <h2 className="text-xl font-extrabold text-white">
                    {editId ? tx('Cập nhật cấu hình mẫu báo cáo', 'Update Report Template') : tx('Tạo mẫu báo cáo tài chính mới', 'Create Financial Report Template')}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {tx('Thiết lập thông tin biểu mẫu và cấu hình danh sách các cột dữ liệu hiển thị.', 'Set up form metadata and configure displayed data columns.')}
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleSubmit} className="space-y-5 overflow-y-auto pr-1 flex-1">
                {/* 1. Thông tin chung của mẫu */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                      {tx('Loại báo cáo / Sổ kế toán', 'Report / Ledger Type')} <span className="text-red-400">*</span>
                    </label>
                    <select
                      className={`${inputClass} ${editId ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                      value={formType}
                      onChange={(e) => loadStandardProfile(e.target.value, !editId)}
                      disabled={!!editId}
                      required
                    >
                      {typeOptions.filter((o) => o.value).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                      {tx('Mã định danh mẫu', 'Template Code')} <span className="text-red-400">*</span>
                    </label>
                    <input
                      className={`${inputClass} font-mono ${editId ? 'opacity-60 cursor-not-allowed' : ''}`}
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value)}
                      placeholder={tx('VD: RL-2026-001', 'e.g. RL-2026-001')}
                      disabled={!!editId}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                    {tx('Tên mẫu báo cáo', 'Template Name')} <span className="text-red-400">*</span>
                  </label>
                  <input
                    className={inputClass}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder={tx('VD: Sổ chi tiết doanh thu bán hàng hóa, dịch vụ', 'e.g. Detailed Sales Revenue Ledger')}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                      {tx('Mẫu biểu theo quy định', 'Official Form Code')}
                    </label>
                    <input
                      className={inputClass}
                      value={formOfficialCode}
                      onChange={(e) => setFormOfficialCode(e.target.value)}
                      placeholder={tx('VD: Mẫu số S1-HKD', 'e.g. Form S1-HKD')}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                      {tx('Căn cứ pháp lý', 'Legal Basis')}
                    </label>
                    <input
                      className={inputClass}
                      value={formLegalBasis}
                      onChange={(e) => setFormLegalBasis(e.target.value)}
                      placeholder={tx('VD: Thông tư 88/2021/TT-BTC', 'e.g. Circular 88/2021/TT-BTC')}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                    {tx('Mô tả phạm vi áp dụng', 'Scope & Description')}
                  </label>
                  <textarea
                    className={`${inputClass} resize-none h-16`}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder={tx('Mục đích sử dụng của mẫu báo cáo...', 'Intended purpose of this report template...')}
                  />
                </div>

                {/* 2. Cấu hình bảng cột dữ liệu (Report Columns Config Table) */}
                <div className="bg-zinc-950/60 border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Columns className="w-4 h-4 text-emerald-400" />
                      <span className="text-sm font-bold text-white">
                        {tx(`Cấu hình các cột hiển thị (${columns.length} cột)`, `Column Configuration (${columns.length} columns)`)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetToStandardColumns}
                        className="flex items-center gap-1 text-xs text-zinc-400 hover:text-white px-2.5 py-1.5 rounded-lg border border-zinc-800 hover:bg-zinc-800 transition-colors cursor-pointer"
                        title={tx('Khôi phục danh sách cột mặc định theo Thông tư', 'Reset to standard circular columns')}
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> {tx('Chuẩn Thông tư', 'Reset Standard')}
                      </button>
                      <button
                        type="button"
                        onClick={handleAddColumn}
                        className="flex items-center gap-1 text-xs font-bold text-zinc-950 bg-white hover:bg-zinc-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[3]" /> {tx('Thêm cột', 'Add Column')}
                      </button>
                    </div>
                  </div>

                  {/* Columns Editable Table */}
                  <div className="overflow-x-auto border border-zinc-800 rounded-xl max-h-64 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-zinc-900 sticky top-0 z-10 text-zinc-400 border-b border-zinc-800">
                        <tr>
                          <th className="py-2.5 px-3 w-12 text-center">{tx('STT', '#')}</th>
                          <th className="py-2.5 px-3 min-w-[180px]">{tx('Tiêu đề cột (Tên hiển thị)', 'Column Label')}</th>
                          <th className="py-2.5 px-3 min-w-[130px]">{tx('Mã trường (Field Key)', 'Field Key')}</th>
                          <th className="py-2.5 px-3 min-w-[130px]">{tx('Loại dữ liệu', 'Data Type')}</th>
                          <th className="py-2.5 px-3 w-24 text-center">{tx('Bắt buộc', 'Required')}</th>
                          <th className="py-2.5 px-3 w-12 text-center">{tx('Xóa', 'Del')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/60 bg-zinc-900/40">
                        {columns.map((col, idx) => (
                          <tr key={col.id} className="hover:bg-zinc-800/30 transition-colors">
                            <td className="py-2 px-3 text-center text-zinc-500 font-mono">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={col.label}
                                onChange={(e) => handleUpdateColumnLabel(col.id, e.target.value)}
                                className="w-full bg-zinc-800/80 border border-zinc-700/60 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-zinc-400 font-medium"
                                placeholder={tx('Nhập tên cột...', 'Column label...')}
                                required
                              />
                            </td>
                            <td className="py-2 px-3">
                              <span className="font-mono text-zinc-300 bg-zinc-800 px-2 py-1 rounded border border-zinc-700/60 text-[11px] block truncate">
                                {col.key}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={col.type}
                                onChange={(e) =>
                                  handleUpdateColumnType(col.id, e.target.value as ColumnConfigItem['type'])
                                }
                                className="w-full bg-zinc-800/80 border border-zinc-700/60 rounded-lg px-2 py-1.5 text-xs text-zinc-200 outline-none focus:border-zinc-400 cursor-pointer"
                              >
                                <option value="text">{tx('Văn bản', 'Text')}</option>
                                <option value="currency">{tx('Số tiền (VND)', 'Currency (VND)')}</option>
                                <option value="number">{tx('Số lượng', 'Number')}</option>
                                <option value="date">{tx('Ngày tháng', 'Date')}</option>
                              </select>
                            </td>
                            <td className="py-2 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={col.required}
                                onChange={() => handleToggleColumnRequired(col.id)}
                                className="w-4 h-4 accent-white rounded cursor-pointer"
                                title={tx('Cột bắt buộc có số liệu', 'Required field')}
                              />
                            </td>
                            <td className="py-2 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveColumn(col.id)}
                                className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                                title={tx('Xóa cột này', 'Remove column')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 3. Ngày hiệu lực & Lý do điều chỉnh (chỉ hiện khi cập nhật) */}
                {editId && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                        {tx('Ngày hiệu lực phiên bản mới', 'New Version Effective Date')}
                      </label>
                      <input
                        type="date"
                        className={inputClass}
                        value={formEffectiveFrom}
                        onChange={(e) => setFormEffectiveFrom(e.target.value)}
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        {tx('Để trống nếu áp dụng ngay hôm nay. Nếu chọn ngày tương lai, phiên bản sẽ lưu ở trạng thái Chờ kích hoạt (DRAFT).', 'Leave blank to apply today. A future date saves the version as pending (DRAFT).')}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                        {tx('Ghi chú thay đổi (Change summary)', 'Change Summary')} <span className="text-red-400">*</span>
                      </label>
                      <input
                        className={inputClass}
                        value={changeSummary}
                        onChange={(e) => setChangeSummary(e.target.value)}
                        placeholder={tx('VD: Cập nhật tiêu đề cột doanh thu, bổ sung cột...', 'e.g. Updated revenue column label, added new column...')}
                        required
                      />
                      <p className="text-[11px] text-zinc-500 mt-1">
                        {tx('Cơ chế Bất biến: Tự động sinh phiên bản v(N+1) bảo toàn dữ liệu báo cáo lịch sử.', 'Immutable versioning: Automatically creates v(N+1) while preserving historical reports.')}
                      </p>
                    </div>
                  </div>
                )}

                {/* Submit Actions */}
                <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-5 py-3 border border-zinc-700/80 hover:bg-zinc-800 text-zinc-300 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {tx('Hủy', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-white hover:bg-zinc-200 text-zinc-950 font-bold px-6 py-3 rounded-xl transition-all cursor-pointer shadow-lg disabled:opacity-50 text-sm"
                  >
                    {saving ? tx('Đang lưu...', 'Saving...') : editId ? tx('Lưu & Nâng phiên bản', 'Save New Version') : tx('Tạo mẫu mới', 'Create Template')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* Version History Modal                                              */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {versionModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-3xl p-6 md:p-8 shadow-2xl my-8 overflow-hidden"
            >
              <div className="flex items-center justify-between pb-4 border-b border-zinc-800 mb-6">
                <div>
                  <h2 className="text-xl font-extrabold text-white">{tx('Lịch sử phiên bản mẫu', 'Template Version History')}</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">{versionModalTitle}</p>
                </div>
                <button
                  onClick={() => setVersionModalOpen(false)}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 max-h-[480px] overflow-y-auto pr-1">
                {versionHistory.length === 0 ? (
                  <p className="text-center py-10 text-zinc-500 text-sm">
                    {tx('Chưa có lịch sử phiên bản nào.', 'No version history available.')}
                  </p>
                ) : (
                  versionHistory.map((ver) => {
                    const isCurrent = ver.id === currentVersionId;
                    const config = ver.configurationJson as { fields?: Array<{ key?: string; label?: string; type?: string; required?: boolean }> } | null;
                    const fields = config?.fields || [];
                    const isExpanded = selectedVersionColumns === fields;

                    return (
                      <div
                        key={ver.id}
                        className={`p-4 rounded-2xl border transition-all ${
                          isCurrent
                            ? 'bg-emerald-500/5 border-emerald-500/30'
                            : 'bg-zinc-800/40 border-zinc-700/60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-sm font-bold text-white">
                              {tx(`Phiên bản v${ver.versionNumber}`, `Version v${ver.versionNumber}`)}
                            </span>
                            {ver.status === 'ACTIVE' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                <Check className="w-3 h-3 stroke-[3]" /> {tx('Hiện hành', 'Current')}
                              </span>
                            )}
                            {ver.status === 'DRAFT' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                {tx('Chờ hiệu lực', 'Scheduled')}
                              </span>
                            )}
                            {ver.status === 'SUPERSEDED' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-800 text-zinc-400 border border-zinc-700/50">
                                {tx('Đã thay thế', 'Superseded')}
                              </span>
                            )}
                            {ver.status === 'ARCHIVED' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-900 text-zinc-500 border border-zinc-800">
                                {tx('Đã lưu trữ', 'Archived')}
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-zinc-400">
                            {formatDate(ver.createdAt)}
                          </span>
                        </div>

                        {ver.changeSummary && (
                          <p className="mt-1.5 text-xs text-zinc-300">
                            <span className="text-zinc-500 font-semibold">{tx('Ghi chú:', 'Notes:')}</span> {ver.changeSummary}
                          </p>
                        )}

                        <div className="mt-2 text-xs text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-3">
                            <span>Admin #{ver.updatedBy ?? tx('Hệ thống', 'System')}</span>
                            {ver.effectiveFrom && (
                              <span>
                                {tx('Hiệu lực:', 'Effective:')} <strong className="text-zinc-300">{formatDate(ver.effectiveFrom)}</strong>
                                {ver.effectiveTo ? ` → ${formatDate(ver.effectiveTo)}` : ''}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedVersionColumns(isExpanded ? null : fields)
                            }
                            className="text-xs font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {isExpanded
                              ? tx('Ẩn danh sách cột', 'Hide columns')
                              : tx(`Xem danh sách cột (${fields.length})`, `View columns (${fields.length})`)}
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="mt-3 p-3 bg-zinc-950 border border-zinc-800 rounded-xl overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="text-zinc-500 border-b border-zinc-800">
                                  <th className="pb-1.5">{tx('Tiêu đề cột', 'Column Label')}</th>
                                  <th className="pb-1.5">{tx('Mã trường', 'Field Key')}</th>
                                  <th className="pb-1.5">{tx('Loại', 'Type')}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-800/40 text-zinc-300">
                                {fields.map((f, fIdx: number) => (
                                  <tr key={fIdx}>
                                    <td className="py-1.5 font-medium">{f.label || f.key}</td>
                                    <td className="py-1.5 font-mono text-[11px] text-zinc-400">
                                      {f.key}
                                    </td>
                                    <td className="py-1.5 text-zinc-400">
                                      {f.type === 'currency'
                                        ? tx('Số tiền', 'Currency')
                                        : f.type === 'date'
                                        ? tx('Ngày', 'Date')
                                        : f.type === 'number'
                                        ? tx('Số lượng', 'Number')
                                        : tx('Văn bản', 'Text')}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex justify-end pt-5 border-t border-zinc-800 mt-6">
                <button
                  type="button"
                  onClick={() => setVersionModalOpen(false)}
                  className="bg-white hover:bg-zinc-200 text-zinc-950 font-bold px-6 py-2.5 rounded-xl transition-all cursor-pointer shadow-lg text-sm"
                >
                  {tx('Đóng', 'Close')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
