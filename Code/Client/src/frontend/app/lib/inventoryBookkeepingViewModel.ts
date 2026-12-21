import type { Locale } from './i18n/types.ts';

export interface InventoryTransactionItem {
  transactionId: number;
  productId: number;
  productName: string;
  productCode: string;
  transactionType: string;
  referenceType: string;
  referenceId: number;
  referenceCode?: string;
  enteredQuantity: number;
  baseQuantity: number;
  quantityBefore: number;
  quantityChange: number;
  quantityAfter: number;
  unitName: string;
  unitCost: number;
  transactionValue: number;
  note: string;
  createdByName: string;
  createdAt: string;
}

export interface InventoryLedgerEntry {
  transactionId: number;
  transactionType: string;
  referenceType: string;
  referenceId: number;
  referenceCode?: string;
  voucherNo: string;
  voucherDate: string;
  description: string;
  unitName: string;
  unitCost: number;
  importQuantity: number;
  importAmount: number;
  exportQuantity: number;
  exportAmount: number;
  balanceAfterQuantity: number;
  balanceAfterValue: number;
  createdAt: string;
}

export interface InventoryLedgerData {
  businessId: number;
  businessName: string;
  ownerName: string;
  taxCode: string;
  businessAddress: string;
  productId: number;
  productCode: string;
  productName: string;
  baseUnitId: number;
  unitName: string;
  startDate: string;
  endDate: string;
  fiscalYear: number;
  openingQuantity: number;
  openingUnitCost: number;
  openingAmount: number;
  entries: InventoryLedgerEntry[];
  totalImportQuantity: number;
  totalImportAmount: number;
  totalExportQuantity: number;
  totalExportAmount: number;
  netQuantityChange: number;
  netAmountChange: number;
  closingQuantity: number;
  closingUnitCost: number;
  closingAmount: number;
}

export interface InventoryProductSummary {
  productId: number;
  productCode: string;
  productName: string;
  unitName: string;
  openingQuantity: number;
  openingAmount: number;
  importQuantity: number;
  importAmount: number;
  exportQuantity: number;
  exportAmount: number;
  closingQuantity: number;
  closingAmount: number;
}

export interface InventoryBookkeepingSummary {
  businessId: number;
  businessName: string;
  taxCode: string;
  businessAddress: string;
  startDate: string;
  endDate: string;
  totalImportQuantity: number;
  totalImportAmount: number;
  totalExportQuantity: number;
  totalExportAmount: number;
  totalTransactions: number;
  productSummaries: InventoryProductSummary[];
}

const currencyFormatters: Record<Locale, Intl.NumberFormat> = {
  vi: new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }),
  en: new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }),
};

const quantityFormatters: Record<Locale, Intl.NumberFormat> = {
  vi: new Intl.NumberFormat('vi-VN', {
    maximumFractionDigits: 3,
  }),
  en: new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 3,
  }),
};

export function formatCurrency(amount: number | null | undefined, locale: Locale = 'vi'): string {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return locale === 'en' ? currencyFormatters.en.format(0) : '0 ₫';
  }
  return currencyFormatters[locale].format(amount);
}

export function formatQuantity(qty: number | null | undefined, locale: Locale = 'vi'): string {
  if (qty === null || qty === undefined || isNaN(qty)) return '0';
  return quantityFormatters[locale].format(qty);
}

export function formatDateTime(isoString?: string | null, locale: Locale = 'vi'): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export function formatDateOnly(isoString?: string | null, locale: Locale = 'vi'): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'vi-VN', {
    dateStyle: 'short',
  }).format(date);
}

export function getTransactionTypeBadge(
  type: string,
  locale: Locale = 'vi',
): { label: string; colorClass: string } {
  const isEn = locale === 'en';
  switch (type) {
    case 'STOCK_IN':
      return {
        label: isEn ? 'Stock In' : 'Nhập kho',
        colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'STOCK_OUT':
      return {
        label: isEn ? 'Stock Out' : 'Xuất kho',
        colorClass: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'CANCEL_SALE':
      return {
        label: isEn ? 'Restock (Void)' : 'Hoàn kho (Hủy đơn)',
        colorClass: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    case 'ADJUSTMENT':
      return {
        label: isEn ? 'Stock Adjustment' : 'Điều chỉnh kiểm kê',
        colorClass: 'bg-purple-50 text-purple-700 border-purple-200',
      };
    default:
      return { label: type, colorClass: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
}

/**
 * Tạo và tải xuống file CSV chuẩn UTF-8 BOM cho Excel
 */
export function downloadCsv(filename: string, csvContent: string) {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Tạo nội dung CSV cho Sổ kho chi tiết S2-HKD
 */
export function generateLedgerCsv(ledger: InventoryLedgerData, locale: Locale = 'vi'): string {
  const isEn = locale === 'en';
  const lines: string[] = [];
  if (isEn) {
    lines.push(`"FORM S2-HKD: DETAILED INVENTORY LEDGER FOR MATERIALS, SUPPLIES, PRODUCTS & GOODS"`);
    lines.push(`"(Issued with Circular No. 88/2021/TT-BTC dated 11/10/2021 by the Minister of Finance)"`);
    lines.push(`"Household Business:","${ledger.businessName || ''}"`);
    lines.push(`"Address:","${ledger.businessAddress || ''}"`);
    lines.push(`"Tax Code:","${ledger.taxCode || ''}"`);
    lines.push(`"Product Name:","${ledger.productName || ''}"`);
    lines.push(`"Product Code:","${ledger.productCode || ''}"`);
    lines.push(`"Unit:","${ledger.unitName || ''}"`);
    lines.push(`"Reporting Period:","${formatDateOnly(ledger.startDate, locale)} to ${formatDateOnly(ledger.endDate, locale)}"`);
  } else {
    lines.push(`"MẪU SỐ S2-HKD: SỔ CHI TIẾT VẬT LIỆU, DỤNG CỤ, SẢN PHẨM, HÀNG HÓA"`);
    lines.push(`"(Ban hành kèm theo Thông tư số 88/2021/TT-BTC ngày 11/10/2021 của Bộ trưởng Bộ Tài chính)"`);
    lines.push(`"Hộ kinh doanh:","${ledger.businessName || ''}"`);
    lines.push(`"Địa chỉ:","${ledger.businessAddress || ''}"`);
    lines.push(`"Mã số thuế:","${ledger.taxCode || ''}"`);
    lines.push(`"Tên sản phẩm:","${ledger.productName || ''}"`);
    lines.push(`"Mã sản phẩm:","${ledger.productCode || ''}"`);
    lines.push(`"Đơn vị tính:","${ledger.unitName || ''}"`);
    lines.push(`"Kỳ báo cáo:","${formatDateOnly(ledger.startDate, locale)} đến ${formatDateOnly(ledger.endDate, locale)}"`);
  }
  lines.push('');

  // Headers
  lines.push((isEn ? [
    '"Voucher No."',
    '"Voucher Date"',
    '"Description"',
    '"Unit"',
    '"Unit Cost"',
    '"In - Qty"',
    '"In - Amount"',
    '"Out - Qty"',
    '"Out - Amount"',
    '"Balance - Qty"',
    '"Balance - Amount"',
  ] : [
    '"Số chứng từ"',
    '"Ngày chứng từ"',
    '"Diễn giải"',
    '"ĐVT"',
    '"Đơn giá"',
    '"Nhập - Số lượng"',
    '"Nhập - Thành tiền"',
    '"Xuất - Số lượng"',
    '"Xuất - Thành tiền"',
    '"Tồn - Số lượng"',
    '"Tồn - Thành tiền"',
  ]).join(','));

  // Opening balance row
  lines.push([
    '""',
    '""',
    isEn ? '"Opening Balance"' : '"Số dư đầu kỳ"',
    `"${ledger.unitName || ''}"`,
    `"${ledger.openingUnitCost || 0}"`,
    '""',
    '""',
    '""',
    '""',
    `"${ledger.openingQuantity || 0}"`,
    `"${ledger.openingAmount || 0}"`,
  ].join(','));

  // Entries
  for (const entry of ledger.entries) {
    lines.push([
      `"${entry.referenceCode || entry.voucherNo || ''}"`,
      `"${formatDateOnly(entry.voucherDate, locale)}"`,
      `"${(entry.description || '').replace(/"/g, '""')}"`,
      `"${entry.unitName || ''}"`,
      `"${entry.unitCost || 0}"`,
      `"${entry.importQuantity || 0}"`,
      `"${entry.importAmount || 0}"`,
      `"${entry.exportQuantity || 0}"`,
      `"${entry.exportAmount || 0}"`,
      `"${entry.balanceAfterQuantity || 0}"`,
      `"${entry.balanceAfterValue || 0}"`,
    ].join(','));
  }

  // Total row
  lines.push([
    '""',
    '""',
    isEn ? '"Total Period Movements"' : '"Cộng phát sinh trong kỳ"',
    '""',
    '""',
    `"${ledger.totalImportQuantity || 0}"`,
    `"${ledger.totalImportAmount || 0}"`,
    `"${ledger.totalExportQuantity || 0}"`,
    `"${ledger.totalExportAmount || 0}"`,
    '""',
    '""',
  ].join(','));

  // Closing balance row
  lines.push([
    '""',
    '""',
    isEn ? '"Closing Balance"' : '"Số dư cuối kỳ"',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    `"${ledger.closingQuantity || 0}"`,
    `"${ledger.closingAmount || 0}"`,
  ].join(','));

  return lines.join('\r\n');
}

/**
 * Tạo nội dung CSV cho Bảng tổng hợp nhập xuất tồn
 */
export function generateSummaryCsv(summary: InventoryBookkeepingSummary, locale: Locale = 'vi'): string {
  const isEn = locale === 'en';
  const lines: string[] = [];
  if (isEn) {
    lines.push(`"INVENTORY IN-OUT-BALANCE SUMMARY REPORT (FORM S2-HKD)"`);
    lines.push(`"Household Business:","${summary.businessName || ''}"`);
    lines.push(`"Tax Code:","${summary.taxCode || ''}"`);
    lines.push(`"Address:","${summary.businessAddress || ''}"`);
    lines.push(`"Reporting Period:","${formatDateOnly(summary.startDate, locale)} to ${formatDateOnly(summary.endDate, locale)}"`);
  } else {
    lines.push(`"BÁO CÁO TỔNG HỢP NHẬP - XUẤT - TỒN KHO HÀNG HÓA (MẪU S2-HKD)"`);
    lines.push(`"Hộ kinh doanh:","${summary.businessName || ''}"`);
    lines.push(`"Mã số thuế:","${summary.taxCode || ''}"`);
    lines.push(`"Địa chỉ:","${summary.businessAddress || ''}"`);
    lines.push(`"Kỳ báo cáo:","${formatDateOnly(summary.startDate, locale)} đến ${formatDateOnly(summary.endDate, locale)}"`);
  }
  lines.push('');

  lines.push((isEn ? [
    '"No."',
    '"Product Code"',
    '"Product Name"',
    '"Unit"',
    '"Opening - Qty"',
    '"Opening - Amount"',
    '"In - Qty"',
    '"In - Amount"',
    '"Out - Qty"',
    '"Out - Amount"',
    '"Closing - Qty"',
    '"Closing - Amount"',
  ] : [
    '"STT"',
    '"Mã sản phẩm"',
    '"Tên sản phẩm"',
    '"ĐVT"',
    '"Đầu kỳ - SL"',
    '"Đầu kỳ - Tiền"',
    '"Nhập kỳ - SL"',
    '"Nhập kỳ - Tiền"',
    '"Xuất kỳ - SL"',
    '"Xuất kỳ - Tiền"',
    '"Cuối kỳ - SL"',
    '"Cuối kỳ - Tiền"',
  ]).join(','));

  summary.productSummaries.forEach((p, index) => {
    lines.push([
      `"${index + 1}"`,
      `"${p.productCode || ''}"`,
      `"${(p.productName || '').replace(/"/g, '""')}"`,
      `"${p.unitName || ''}"`,
      `"${p.openingQuantity || 0}"`,
      `"${p.openingAmount || 0}"`,
      `"${p.importQuantity || 0}"`,
      `"${p.importAmount || 0}"`,
      `"${p.exportQuantity || 0}"`,
      `"${p.exportAmount || 0}"`,
      `"${p.closingQuantity || 0}"`,
      `"${p.closingAmount || 0}"`,
    ].join(','));
  });

  return lines.join('\r\n');
}
