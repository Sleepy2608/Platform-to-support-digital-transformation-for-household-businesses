import assert from 'node:assert/strict';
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

  test('định dạng số và tiền tệ theo locale', () => {
    assert.equal(formatLocaleNumber(1250000, 'en'), '1,250,000');
    assert.equal(formatLocaleCurrency(150000, 'en'), '150,000 VND');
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
