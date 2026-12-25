'use client';

import { Check, Globe, Moon, Settings, Sun } from 'lucide-react';
import { useI18n, type Locale } from '../lib/i18n';
import LanguageToggle from './LanguageToggle';

interface WorkspaceSettingsViewProps {
  variant?: 'light' | 'dark';
  embedded?: boolean;
}

export default function WorkspaceSettingsView({
  variant = 'light',
  embedded = false,
}: WorkspaceSettingsViewProps) {
  const { locale, setLocale, tx } = useI18n();
  const isDark = variant === 'dark';

  const cardClass = isDark
    ? 'bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl'
    : 'bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xs';

  const titleClass = isDark ? 'text-white' : 'text-slate-900';
  const subtitleClass = isDark ? 'text-zinc-400' : 'text-slate-500';
  const dividerClass = isDark ? 'border-zinc-800' : 'border-slate-100';
  const iconBoxClass = isDark
    ? 'p-2.5 bg-zinc-800 text-white rounded-xl border border-zinc-700'
    : 'p-2.5 bg-slate-100 text-slate-900 rounded-xl border border-slate-200/80 shadow-2xs';

  const languageOptions: Array<{
    value: Locale;
    code: string;
    name: string;
    description: string;
  }> = [
    {
      value: 'vi',
      code: 'VI',
      name: 'Tiếng Việt',
      description: tx(
        'Ngôn ngữ mặc định cho toàn bộ hệ thống và báo cáo Thông tư 88.',
        'Default language for system menus and Circular 88 ledgers.',
      ),
    },
    {
      value: 'en',
      code: 'EN',
      name: 'English',
      description: tx(
        'Chuyển toàn bộ giao diện hệ thống sang tiếng Anh; giữ nguyên dữ liệu bạn đã nhập.',
        'Switch all system UI to English while preserving your entered data.',
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardClass}`}>
          <div className="flex items-center gap-3.5">
            <div className={iconBoxClass}>
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h1 className={`text-xl sm:text-2xl font-bold tracking-tight ${titleClass}`}>
                {tx('Cài đặt hiển thị', 'Display Settings')}
              </h1>
              <p className={`text-xs sm:text-sm font-medium mt-0.5 ${subtitleClass}`}>
                {tx(
                  'Tùy chỉnh ngôn ngữ và giao diện làm việc của bạn trên hệ thống',
                  'Customize your workspace language and display preferences',
                )}
              </p>
            </div>
          </div>
          <LanguageToggle variant={variant} size="sm" />
        </div>
      )}

      {/* Language Settings Card */}
      <section className={cardClass}>
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b ${dividerClass}`}>
          <div className="flex items-center gap-3">
            <div className={iconBoxClass}>
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-base sm:text-lg font-bold ${titleClass}`}>
                {tx('Ngôn ngữ hiển thị', 'Interface Language')}
              </h2>
              <p className={`text-xs font-medium mt-0.5 ${subtitleClass}`}>
                {tx(
                  'Áp dụng ngay cho toàn bộ menu, biểu mẫu, định dạng ngày/số/tiền tệ (0đ) và hóa đơn PDF.',
                  'Applies instantly to all menus, forms, date/number/currency formatting (0đ), and PDF invoices.',
                )}
              </p>
            </div>
          </div>
          {embedded && <LanguageToggle variant={variant} size="sm" />}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {languageOptions.map((option) => {
            const active = locale === option.value;
            const optionClass = isDark
              ? active
                ? 'border-white bg-zinc-800/90 ring-1 ring-white/20'
                : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-600'
              : active
                ? 'border-slate-900 bg-slate-50/90 ring-1 ring-slate-900/10'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50';

            const badgeClass = isDark
              ? active
                ? 'bg-white text-zinc-950'
                : 'bg-zinc-800 text-zinc-300 border border-zinc-700'
              : active
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 border border-slate-200';

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setLocale(option.value)}
                aria-pressed={active}
                className={`text-left rounded-2xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-3 ${optionClass}`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black tracking-wide ${badgeClass}`}
                  >
                    {option.code}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-sm font-bold ${titleClass}`}>{option.name}</p>
                    <p className={`text-xs mt-1 leading-relaxed ${subtitleClass}`}>
                      {option.description}
                    </p>
                  </div>
                </div>
                <span
                  className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    active
                      ? isDark
                        ? 'bg-white border-white text-zinc-950'
                        : 'bg-slate-900 border-slate-900 text-white'
                      : isDark
                        ? 'border-zinc-700'
                        : 'border-slate-300'
                  }`}
                >
                  {active && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Appearance / Theme Card (extensible for Dark Mode) */}
      <section className={cardClass}>
        <div className={`flex items-center justify-between gap-3 pb-4 mb-5 border-b ${dividerClass}`}>
          <div className="flex items-center gap-3">
            <div className={iconBoxClass}>
              {isDark ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </div>
            <div>
              <h2 className={`text-base sm:text-lg font-bold ${titleClass}`}>
                {tx('Giao diện hiển thị', 'Appearance')}
              </h2>
              <p className={`text-xs font-medium mt-0.5 ${subtitleClass}`}>
                {tx(
                  'Cấu hình chủ đề Sáng / Tối cho không gian làm việc của bạn.',
                  'Configure Light / Dark theme preferences for your workspace.',
                )}
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              isDark
                ? 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            {tx('Sắp hỗ trợ Dark Mode', 'Dark Mode Coming Soon')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div
            className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
              !isDark
                ? 'border-slate-900 bg-slate-50/90'
                : 'border-zinc-800 bg-zinc-950/40 opacity-65'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                  !isDark ? 'bg-slate-900 text-white' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                <Sun className="w-4 h-4" />
              </div>
              <div>
                <p className={`text-sm font-bold ${titleClass}`}>{tx('Chế độ Sáng', 'Light Mode')}</p>
                <p className={`text-xs ${subtitleClass}`}>
                  {!isDark ? tx('Đang sử dụng', 'Currently active') : tx('Sắp ra mắt', 'Coming soon')}
                </p>
              </div>
            </div>
            {!isDark && (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white">
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
            )}
          </div>

          <div
            className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
              isDark
                ? 'border-white bg-zinc-800/90'
                : 'border-slate-200 bg-slate-50/40 opacity-65'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-white text-zinc-950' : 'bg-slate-200 text-slate-500'
                }`}
              >
                <Moon className="w-4 h-4" />
              </div>
              <div>
                <p className={`text-sm font-bold ${titleClass}`}>{tx('Chế độ Tối', 'Dark Mode')}</p>
                <p className={`text-xs ${subtitleClass}`}>
                  {isDark ? tx('Đang sử dụng', 'Currently active') : tx('Sắp ra mắt', 'Coming soon')}
                </p>
              </div>
            </div>
            {isDark && (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-950">
                <Check className="w-3 h-3 stroke-[3]" />
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
