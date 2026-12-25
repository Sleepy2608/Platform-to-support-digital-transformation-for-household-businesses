'use client';

import PlatformAnalyticsDashboard from '../../components/PlatformAnalyticsDashboard';
import { useI18n } from '@/app/lib/i18n';

export default function AdminAnalyticsPage() {
  const { tx } = useI18n();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{tx('Thống kê nền tảng', 'Platform Analytics')}</h1>
        <p className="text-zinc-400 text-sm mt-1">
          {tx('Báo cáo tình hình tăng trưởng Owner, người dùng active và người dùng đăng ký mới.', 'Growth reports for business owners, active users, and new registrations.')}
        </p>
      </div>

      <PlatformAnalyticsDashboard variant="dark" />
    </div>
  );
}
