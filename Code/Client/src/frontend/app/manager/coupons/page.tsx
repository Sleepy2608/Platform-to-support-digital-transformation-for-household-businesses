'use client';

import Link from 'next/link';
import { Settings } from 'lucide-react';
import CouponManagementPage from '@/app/components/coupons/CouponManagementPage';
import { useI18n } from '@/app/lib/i18n';

export default function ManagerCouponsPage() {
  const { t } = useI18n();

  return (
    <main className="min-h-screen bg-zinc-950">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 pt-6">
        <Link href="/manager" className="text-sm font-semibold text-amber-400 hover:text-amber-300">
          {t('common.backToManager')}
        </Link>
        <Link
          href="/manager/settings"
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-800 hover:text-white"
        >
          <Settings className="h-3.5 w-3.5" />
          {t('manager.settings')}
        </Link>
      </div>
      <CouponManagementPage />
    </main>
  );
}
