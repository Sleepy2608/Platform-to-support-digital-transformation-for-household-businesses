import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import {
  formatLocaleCurrency,
  formatLocaleDate,
  formatLocaleNumber,
  getIntlLocale,
  getTranslationParityReport,
  interpolate,
  normalizeLocale,
  translate,
} from '../app/lib/i18n/core.ts';
import { DEFAULT_LOCALE } from '../app/lib/i18n/types.ts';
import { getConsentItems, getLegalDoc } from '../app/lib/legal-content.ts';
import { getTransactionTypeMeta, validatePaymentAmount } from '../app/lib/debtBookkeepingViewModel.ts';
import { validateMinimumStock } from '../app/lib/lowStockViewModel.ts';
import { previewStockAdjustment, validateAdjustmentForm } from '../app/lib/inventoryAdjustmentViewModel.ts';
import { getTransactionTypeBadge, formatCurrency as formatBookkeepingCurrency } from '../app/lib/inventoryBookkeepingViewModel.ts';
import {
  localizeSystemFeatureName,
  localizeSystemNotificationContent,
  localizeSystemNotificationTitle,
  localizeSystemPlanName,
  localizeSystemReportTemplate,
  localizeSystemTaxGroup,
} from '../app/lib/i18n/systemLabels.ts';

describe('i18n locale normalization', () => {
  test('chuẩn hóa đúng vi và en', () => {
    assert.equal(normalizeLocale('vi'), 'vi');
    assert.equal(normalizeLocale('VI'), 'vi');
    assert.equal(normalizeLocale('vi-VN'), 'vi');
    assert.equal(normalizeLocale('en'), 'en');
    assert.equal(normalizeLocale('EN'), 'en');
    assert.equal(normalizeLocale('en-US'), 'en');
  });

  test('fallback về mặc định (vi) khi giá trị không hợp lệ', () => {
    assert.equal(normalizeLocale('fr'), DEFAULT_LOCALE);
    assert.equal(normalizeLocale(''), DEFAULT_LOCALE);
    assert.equal(normalizeLocale(null), DEFAULT_LOCALE);
    assert.equal(normalizeLocale(undefined), DEFAULT_LOCALE);
  });
});

describe('i18n translation & interpolation', () => {
  test('dịch đúng key giữa vi và en', () => {
    assert.equal(translate('vi', 'navbar.login'), 'Đăng nhập');
    assert.equal(translate('en', 'navbar.login'), 'Sign In');
    assert.equal(translate('vi', 'common.logout'), 'Đăng xuất');
    assert.equal(translate('en', 'common.logout'), 'Log out');
  });

  test('thay thế biến template {{param}} chính xác', () => {
    assert.equal(
      translate('vi', 'onboarding.greeting', { name: 'Minh' }),
      'Xin chào, Minh',
    );
    assert.equal(
      translate('en', 'onboarding.greeting', { name: 'Minh' }),
      'Hello, Minh',
    );
    assert.equal(interpolate('Hello {{user}} (#{{id}})', { user: 'Lan', id: 5 }), 'Hello Lan (#5)');
  });

  test('giữ nguyên placeholder nếu thiếu param hoặc trả về key nếu không tồn tại', () => {
    assert.equal(interpolate('Hello {{missing}}', {}), 'Hello {{missing}}');
    assert.equal(translate('en', 'nonexistent.key.example'), 'nonexistent.key.example');
  });

  test('bộ từ điển vi và en khớp 100% key và không có chuỗi rỗng', () => {
    const report = getTranslationParityReport();
    assert.deepEqual(report.missingInEn, []);
    assert.deepEqual(report.missingInVi, []);
    assert.deepEqual(report.emptyInEn, []);
    assert.deepEqual(report.emptyInVi, []);
  });
});

describe('i18n formatting helpers', () => {
  test('trả về mã Intl locale tương ứng', () => {
    assert.equal(getIntlLocale('vi'), 'vi-VN');
    assert.equal(getIntlLocale('en'), 'en-US');
  });

  test('định dạng số và tiền tệ theo locale (EN hiển thị 0đ, không hiển thị ₫0/đ0)', () => {
    assert.equal(formatLocaleNumber(1250000, 'en'), '1,250,000');
    assert.equal(formatLocaleCurrency(0, 'en'), '0đ');
    assert.equal(formatLocaleCurrency(150000, 'en'), '150,000đ');
    assert.equal(formatBookkeepingCurrency(0, 'en'), '0đ');
    assert.equal(formatBookkeepingCurrency(500000, 'en'), '500,000đ');
    assert.ok(!/^[₫đ]/.test(formatLocaleCurrency(0, 'en')));
    assert.ok(formatLocaleCurrency(150000, 'vi').endsWith('₫'));
  });

  test('định dạng ngày an toàn với đầu vào hợp lệ và không hợp lệ', () => {
    const formatted = formatLocaleDate('2026-05-15T00:00:00Z', 'en', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    assert.equal(formatted, 'May 15, 2026');
    assert.equal(formatLocaleDate('invalid-date', 'en'), '');
  });
});

describe('i18n localized ViewModels & legal content', () => {
  test('legal-content trả về đúng tài liệu và mục đồng ý theo locale', () => {
    const viTerms = getLegalDoc('terms', 'vi');
    const enTerms = getLegalDoc('terms', 'en');
    assert.notEqual(viTerms.title, enTerms.title);
    assert.equal(getConsentItems('vi').length, getConsentItems('en').length);
  });

  test('debtBookkeepingViewModel trả nhãn và lỗi bằng tiếng Anh khi locale=en', () => {
    const enMeta = getTransactionTypeMeta('DEBT_INCREASE', 'en');
    const viMeta = getTransactionTypeMeta('DEBT_INCREASE', 'vi');
    assert.notEqual(enMeta.label, viMeta.label);
    const enResult = validatePaymentAmount(0, 100000, 100000, 'en');
    assert.equal(enResult.valid, false);
    assert.ok(enResult.error && /[A-Za-z]/.test(enResult.error));
  });

  test('lowStock & inventoryAdjustment & inventoryBookkeeping hỗ trợ locale=en', () => {
    const minResult = validateMinimumStock('-5', 'en');
    assert.equal(minResult.valid, false);
    assert.ok(minResult.message && minResult.message.includes('negative'));

    const preview = previewStockAdjustment(10, 5, 1, 'SET', 'en');
    const adjResult = validateAdjustmentForm(1, 1, 5, '', preview, 'en');
    assert.equal(adjResult.isValid, false);
    assert.ok(adjResult.error && adjResult.error.includes('reason'));

    const enBadge = getTransactionTypeBadge('STOCK_IN', 'en');
    const viBadge = getTransactionTypeBadge('STOCK_IN', 'vi');
    assert.equal(enBadge.label, 'Stock In');
    assert.equal(viBadge.label, 'Nhập kho');
  });
});

function walkTsxFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTsxFiles(full, out);
    else if (entry.name.endsWith('.tsx')) out.push(full);
  }
  return out;
}

describe('i18n static regression guards', () => {
  const appRoot = path.resolve(import.meta.dirname, '..', 'app');

  test('không còn lời gọi định dạng hard-code vi-VN trong các file .tsx', () => {
    const files = walkTsxFiles(appRoot);
    const hardcodedCallRe =
      /(toLocale(?:String|DateString|TimeString)|Intl\.(?:NumberFormat|DateTimeFormat))\(\s*['"]vi-VN['"]/;
    const offenders: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (hardcodedCallRe.test(content)) {
        offenders.push(path.relative(appRoot, file));
      }
    }

    assert.deepEqual(offenders, []);
  });

  test('nút LanguageToggle hiện diện ở Landing Navbar, các trang Auth, Onboarding và WorkspaceSettingsView', () => {
    const requiredFiles = [
      'components/Navbar.tsx',
      'components/WorkspaceSettingsView.tsx',
      'login/page.tsx',
      'register/page.tsx',
      'forgot-password/page.tsx',
      'verify-email/page.tsx',
      'admin/login/page.tsx',
      'onboarding/layout.tsx',
    ];

    for (const rel of requiredFiles) {
      const content = fs.readFileSync(path.join(appRoot, rel), 'utf8');
      assert.ok(
        content.includes('LanguageToggle'),
        `Expected LanguageToggle in ${rel}`,
      );
    }
  });

  test('các workspace (Owner, Employee, Admin, Manager) đưa chuyển ngôn ngữ vào tab/trang Cài đặt thay vì đặt trực tiếp trên sidebar/header', () => {
    const workspaceLinks: Array<{ file: string; href: string }> = [
      { file: 'owner/layout.tsx', href: '/owner/account#settings' },
      { file: 'employee/layout.tsx', href: '/employee/account#settings' },
      { file: 'admin/layout.tsx', href: '/admin/settings' },
      { file: 'manager/page.tsx', href: '/manager/settings' },
    ];

    for (const { file, href } of workspaceLinks) {
      const content = fs.readFileSync(path.join(appRoot, file), 'utf8');
      assert.ok(content.includes(href), `Expected settings entry "${href}" in ${file}`);
      assert.ok(
        !content.includes('LanguageToggle'),
        `Expected LanguageToggle to be moved into Settings instead of ${file}`,
      );
    }

    const settingsHostFiles = [
      'owner/account/page.tsx',
      'employee/account/page.tsx',
      'admin/settings/page.tsx',
      'manager/settings/page.tsx',
    ];

    for (const rel of settingsHostFiles) {
      const content = fs.readFileSync(path.join(appRoot, rel), 'utf8');
      assert.ok(
        content.includes('WorkspaceSettingsView'),
        `Expected WorkspaceSettingsView in ${rel}`,
      );
    }
  });

  test('không còn dùng Intl style:currency cho VND trong .tsx (tránh lỗi ₫0 ở EN)', () => {
    const files = walkTsxFiles(appRoot);
    const badCurrencyRe = /style:\s*['"]currency['"]\s*,\s*currency:\s*['"]VND['"]/;
    const offenders: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (badCurrencyRe.test(content)) {
        offenders.push(path.relative(appRoot, file));
      }
    }

    assert.deepEqual(offenders, []);
  });
});

describe('i18n system labels vs user-entered data', () => {
  test('dịch nhãn hệ thống sang tiếng Anh nhưng giữ nguyên dữ liệu do người dùng nhập', () => {
    assert.equal(localizeSystemPlanName('Gói Cao Cấp', 'VIP', 'en'), 'VIP Plan');
    assert.equal(localizeSystemPlanName('SIU VIP', 'VERY VIP', 'en'), 'SIU VIP');
    assert.equal(
      localizeSystemTaxGroup('Phân phối, cung cấp hàng hóa', 'DISTRIBUTION_GOODS', 'en'),
      'Goods Distribution & Supply',
    );
    assert.equal(localizeSystemFeatureName('Trợ lý AI', 'AI_ASSISTANT', 'en'), 'AI Assistant');
    assert.equal(
      localizeSystemReportTemplate('Thông tư 88/2021/TT-BTC', 'en'),
      'Circular 88/2021/TT-BTC',
    );
    assert.equal(
      localizeSystemNotificationTitle('Cảnh báo tồn kho thấp · SP002', 'en'),
      'Low stock alert · SP002',
    );
    assert.equal(
      localizeSystemNotificationContent(
        'Sản phẩm Xi măng Hà Tiên (SP002) chỉ còn 5, thấp hơn ngưỡng 10.',
        'en',
      ),
      'Product Xi măng Hà Tiên (SP002) only has 5 left, below threshold 10.',
    );
  });
});
