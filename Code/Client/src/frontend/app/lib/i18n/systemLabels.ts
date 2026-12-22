import type { Locale } from './types.ts';

const SYSTEM_PLAN_NAMES_BY_CODE: Record<string, string> = {
  FREE: 'Free Plan',
  BASIC: 'Basic Plan',
  STANDARD: 'Standard Plan',
  VIP: 'VIP Plan',
  PREMIUM: 'Premium Plan',
};

const SYSTEM_PLAN_NAMES_BY_VI: Record<string, string> = {
  'gói miễn phí': 'Free Plan',
  'gói cơ bản': 'Basic Plan',
  'gói cơ bản (standard)': 'Standard Plan',
  'gói standard': 'Standard Plan',
  'gói cao cấp': 'VIP Plan',
  'gói cao cấp (vip)': 'VIP Plan',
  'gói vip': 'VIP Plan',
  'gói cao cấp (test)': 'Premium Plan (Test)',
};

const SYSTEM_TAX_GROUPS_BY_CODE: Record<string, string> = {
  DISTRIBUTION_GOODS: 'Goods Distribution & Supply',
  SERVICES_NO_MATERIALS: 'Services & Construction (excl. Materials)',
  PRODUCTION_TRANSPORT: 'Manufacturing, Transport & Goods-Linked Services',
  OTHER_BUSINESS: 'Other Business Activities',
};

const SYSTEM_TAX_GROUPS_BY_VI: Record<string, string> = {
  'phân phối, cung cấp hàng hóa': 'Goods Distribution & Supply',
  'dịch vụ, xây dựng không bao thầu nguyên vật liệu': 'Services & Construction (excl. Materials)',
  'dịch vụ, xây dựng không bao thầu nvl': 'Services & Construction (excl. Materials)',
  'sản xuất, vận tải, dịch vụ gắn với hàng hóa': 'Manufacturing, Transport & Goods-Linked Services',
  'sản xuất, vận tải, dịch vụ có gắn với hàng hóa, xây dựng có bao thầu nguyên vật liệu':
    'Manufacturing, Transport & Goods-Linked Services',
  'hoạt động kinh doanh khác': 'Other Business Activities',
};

const SYSTEM_FEATURES_BY_CODE: Record<string, string> = {
  PRODUCT_MANAGEMENT: 'Product & Category Management',
  EMPLOYEE_MANAGEMENT: 'Employee Management',
  INVENTORY_MANAGEMENT: 'Inventory Management',
  SALES_ORDER: 'Sales Order Management',
  ACCOUNTING_BOOK: 'Accounting Ledgers',
  TAX_MANAGEMENT: 'Tax Management',
  AI_ASSISTANT: 'AI Assistant',
  REPORT_GENERATION: 'Report Generation',
  DEBT_MANAGEMENT: 'Customer Debt Management',
  CUSTOMER_MANAGEMENT: 'Customer Management',
};

const SYSTEM_FEATURES_BY_VI: Record<string, string> = {
  'quản lý sản phẩm & danh mục': 'Product & Category Management',
  'quản lý nhân viên': 'Employee Management',
  'quản lý kho hàng': 'Inventory Management',
  'quản lý đơn hàng': 'Sales Order Management',
  'sổ kế toán': 'Accounting Ledgers',
  'quản lý thuế': 'Tax Management',
  'trợ lý ai': 'AI Assistant',
  'tạo báo cáo': 'Report Generation',
  'quản lý công nợ': 'Customer Debt Management',
  'quản lý khách hàng': 'Customer Management',
};

const SYSTEM_REPORT_TEMPLATES_BY_VI: Record<string, string> = {
  'sổ chi tiết doanh thu bán hàng hóa, dịch vụ': 'Detailed Sales & Service Revenue Ledger (S1-HKD)',
  'sổ chi tiết vật liệu, dụng cụ, sản phẩm, hàng hóa': 'Detailed Inventory & Materials Ledger (S2-HKD)',
  'sổ chi tiết chi phí sản xuất, kinh doanh': 'Operating & Production Expenses Ledger (S2-HKD)',
  'báo cáo tổng hợp và theo dõi công nợ': 'Accounts Receivable & Debt Summary Report',
  'sổ theo dõi tình hình thanh toán và quỹ tiền mặt': 'Cash & Payment Tracking Ledger (S3-HKD)',
  'tờ khai tổng hợp nghĩa vụ thuế hộ kinh doanh': 'Household Business Tax Return Summary (01/CNKD)',
  'sổ theo dõi tình hình thực hiện nghĩa vụ thuế': 'Tax Obligations Tracking Ledger (S4-HKD)',
  'bảng cân đối tình hình tài chính quản trị': 'Management Financial Position Statement',
};

const SYSTEM_LEGAL_BASIS_BY_VI: Record<string, string> = {
  'thông tư 88/2021/tt-btc': 'Circular 88/2021/TT-BTC',
  'thông tư 40/2021/tt-btc': 'Circular 40/2021/TT-BTC',
  'chế độ kế toán quản trị hbdt': 'HBDT Management Accounting Standard',
  'chuẩn mực kế toán hộ kinh doanh': 'Household Business Accounting Standard',
  'mẫu số s1-hkd': 'Form S1-HKD',
  'mẫu số s2-hkd': 'Form S2-HKD',
  'mẫu số s3-hkd': 'Form S3-HKD',
  'mẫu số s4-hkd': 'Form S4-HKD',
  'mẫu tờ khai 01/cnkd': 'Form 01/CNKD',
  'mẫu quản trị công nợ': 'Debt Management Form',
  'báo cáo tài chính quản trị': 'Management Financial Report',
};

/**
 * Localizes system-seeded subscription plan names while keeping user-created custom plan names verbatim.
 */
export function localizeSystemPlanName(
  rawName: string | null | undefined,
  planCode?: string | null,
  locale: Locale = 'vi',
): string {
  const safe = rawName?.trim() || '';
  if (locale !== 'en' || !safe) return safe;

  const normalizedVi = safe.toLowerCase();
  if (SYSTEM_PLAN_NAMES_BY_VI[normalizedVi]) {
    return SYSTEM_PLAN_NAMES_BY_VI[normalizedVi];
  }
  const normalizedCode = planCode?.trim().toUpperCase();
  if (normalizedCode && SYSTEM_PLAN_NAMES_BY_CODE[normalizedCode]) {
    return SYSTEM_PLAN_NAMES_BY_CODE[normalizedCode];
  }
  return safe;
}

/**
 * Localizes system-seeded Circular 88 / 2026 tax activity group names.
 */
export function localizeSystemTaxGroup(
  rawName: string | null | undefined,
  activityCode?: string | null,
  locale: Locale = 'vi',
): string {
  const safe = rawName?.trim() || '';
  if (locale !== 'en' || !safe) return safe;

  const code = activityCode?.trim().toUpperCase();
  if (code && SYSTEM_TAX_GROUPS_BY_CODE[code]) {
    return SYSTEM_TAX_GROUPS_BY_CODE[code];
  }
  return SYSTEM_TAX_GROUPS_BY_VI[safe.toLowerCase()] ?? safe;
}

/**
 * Localizes system-seeded feature flag names while keeping custom feature names intact.
 */
export function localizeSystemFeatureName(
  rawName: string | null | undefined,
  featureCode?: string | null,
  locale: Locale = 'vi',
): string {
  const safe = rawName?.trim() || '';
  if (locale !== 'en' || !safe) return safe;

  const code = featureCode?.trim().toUpperCase();
  if (code && SYSTEM_FEATURES_BY_CODE[code]) {
    return SYSTEM_FEATURES_BY_CODE[code];
  }
  return SYSTEM_FEATURES_BY_VI[safe.toLowerCase()] ?? safe;
}

/**
 * Localizes official Circular 88 report template names / legal basis while keeping custom user templates verbatim.
 */
export function localizeSystemReportTemplate(
  rawText: string | null | undefined,
  locale: Locale = 'vi',
): string {
  const safe = rawText?.trim() || '';
  if (locale !== 'en' || !safe) return safe;
  const lower = safe.toLowerCase();
  return SYSTEM_REPORT_TEMPLATES_BY_VI[lower] ?? SYSTEM_LEGAL_BASIS_BY_VI[lower] ?? safe;
}

/**
 * Localizes system-generated notification titles while preserving user-entered SKUs, product names, and order codes.
 */
export function localizeSystemNotificationTitle(
  title: string | null | undefined,
  locale: Locale = 'vi',
): string {
  const safe = title?.trim() || '';
  if (locale !== 'en' || !safe) return safe;

  if (safe.startsWith('Cảnh báo tồn kho thấp')) {
    return safe.replace(/^Cảnh báo tồn kho thấp/, 'Low stock alert');
  }
  if (safe.startsWith('Tồn kho đã an toàn')) {
    return safe.replace(/^Tồn kho đã an toàn/, 'Stock back to safe level');
  }
  if (safe.startsWith('Đơn nháp AI mới')) {
    return safe.replace(/^Đơn nháp AI mới/, 'New AI draft order');
  }
  if (safe.startsWith('Đơn hàng mới')) {
    return safe.replace(/^Đơn hàng mới/, 'New order');
  }
  if (safe.startsWith('Thông báo hệ thống')) {
    return safe.replace(/^Thông báo hệ thống/, 'System announcement');
  }
  return safe;
}

/**
 * Localizes system-generated notification bodies while preserving user-entered product/customer names verbatim.
 */
export function localizeSystemNotificationContent(
  content: string | null | undefined,
  locale: Locale = 'vi',
): string {
  const safe = content?.trim() || '';
  if (locale !== 'en' || !safe) return safe;

  const lowStockMatch = safe.match(
    /^Sản phẩm\s+(.+?)\s+chỉ còn\s+([^,]+),\s*thấp hơn ngưỡng\s+(.+?)\.?$/i,
  );
  if (lowStockMatch) {
    return `Product ${lowStockMatch[1]} only has ${lowStockMatch[2]} left, below threshold ${lowStockMatch[3]}.`;
  }

  const safeStockMatch = safe.match(
    /^Tồn kho sản phẩm\s+(.+?)\s+đã trở lại mức an toàn:\s*(.+?)\.?$/i,
  );
  if (safeStockMatch) {
    return `Inventory for ${safeStockMatch[1]} is back to a safe level: ${safeStockMatch[2]}.`;
  }

  return safe;
}

/**
 * Localizes system accounting standard scope notes returned by the backend.
 */
export function localizeSystemAccountingStandard(
  raw: string | null | undefined,
  locale: Locale = 'vi',
): string {
  const safe = raw?.trim() || '';
  if (locale !== 'en' || !safe) return safe;
  if (safe.includes('báo cáo công nợ và hoạt động là báo cáo quản trị')) {
    return 'Circular 88/2021/TT-BTC - S1-HKD; debt and operating reports are internal management reports';
  }
  return safe.replace(/Thông tư 88\/2021\/TT-BTC/g, 'Circular 88/2021/TT-BTC');
}

const SYSTEM_AUTH_ERRORS_EN: Record<string, string> = {
  'sai tên đăng nhập hoặc mật khẩu': 'Invalid username or password',
  'tên đăng nhập hoặc mật khẩu không đúng': 'Invalid username or password',
  'tài khoản đã bị khóa': 'Your account has been locked',
  'tài khoản chưa được kích hoạt': 'Your account has not been activated yet',
  'tài khoản không tồn tại': 'Account does not exist',
  'mã otp không hợp lệ hoặc đã hết hạn': 'Invalid or expired OTP code',
};

/**
 * Localizes known system authentication/API error messages while preserving unknown messages.
 */
export function localizeSystemErrorMessage(
  raw: string | null | undefined,
  locale: Locale = 'vi',
): string {
  const safe = raw?.trim() || '';
  if (locale !== 'en' || !safe) return safe;
  return SYSTEM_AUTH_ERRORS_EN[safe.toLowerCase()] ?? safe;
}
