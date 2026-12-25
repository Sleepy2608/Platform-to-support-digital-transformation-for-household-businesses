'use client';

import { Globe } from 'lucide-react';
import { useI18n } from '../lib/i18n';

interface LanguageToggleProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
  showIcon?: boolean;
  className?: string;
}

export default function LanguageToggle({
  variant = 'light',
  size = 'sm',
  showIcon = true,
  className = '',
}: LanguageToggleProps) {
  const { locale, setLocale, t } = useI18n();

  const isDark = variant === 'dark';
  const containerClass = isDark
    ? 'bg-zinc-900/85 border-zinc-700/80 text-zinc-400'
    : 'bg-slate-100/90 border-slate-200/90 text-slate-500';

  const activeClass = isDark
    ? 'bg-white text-zinc-950 shadow-xs'
    : 'bg-slate-900 text-white shadow-xs';

  const inactiveClass = isDark
    ? 'text-zinc-400 hover:text-white'
    : 'text-slate-600 hover:text-slate-900';

  const dividerClass = isDark ? 'text-zinc-600' : 'text-slate-300';

  const paddingClass = size === 'md' ? 'p-1 text-xs' : 'p-0.5 text-[11px]';
  const buttonPaddingClass = size === 'md' ? 'min-w-[34px] px-2 py-1 text-center' : 'min-w-[28px] px-1.5 py-1 text-center';
  const iconClass = size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  return (
    <div
      role="group"
      aria-label={t('lang.switchLabel')}
      className={`inline-flex shrink-0 items-center rounded-xl border backdrop-blur-md select-none ${containerClass} ${paddingClass} ${className}`}
    >
      {showIcon && (
        <Globe
          className={`${iconClass} ml-1.5 mr-1 shrink-0 ${isDark ? 'text-zinc-400' : 'text-slate-400'}`}
          aria-hidden="true"
        />
      )}
      <button
        type="button"
        onClick={() => setLocale('vi')}
        aria-pressed={locale === 'vi'}
        title={t('lang.viFull')}
        className={`rounded-lg font-bold tracking-wide transition-all duration-150 cursor-pointer whitespace-nowrap ${buttonPaddingClass} ${
          locale === 'vi' ? activeClass : inactiveClass
        }`}
      >
        {t('lang.vi')}
      </button>
      <span className={`px-0.5 text-[10px] font-medium select-none ${dividerClass}`} aria-hidden="true">
        |
      </span>
      <button
        type="button"
        onClick={() => setLocale('en')}
        aria-pressed={locale === 'en'}
        title={t('lang.enFull')}
        className={`rounded-lg font-bold tracking-wide transition-all duration-150 cursor-pointer whitespace-nowrap ${buttonPaddingClass} ${
          locale === 'en' ? activeClass : inactiveClass
        }`}
      >
        {t('lang.en')}
      </button>
    </div>
  );
}
