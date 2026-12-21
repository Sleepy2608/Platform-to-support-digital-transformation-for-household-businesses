'use client';

import Link from 'next/link';
import CouponManagementPage from '@/app/components/coupons/CouponManagementPage';
import LanguageToggle from '@/app/components/LanguageToggle';
import { useI18n } from '@/app/lib/i18n';

export default function ManagerCouponsPage() {
  const { t } = useI18n();

  return (
    <main className="min-h-screen bg-zinc-950">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 pt-6">
        <Link href="/manager" className="text-sm font-semibold text-amber-400 hover:text-amber-300">
          {t('common.backToManager')}
        </Link>
        <LanguageToggle variant="dark" size="sm" />
      </div>
      <CouponManagementPage />
    </main>
  );
}
