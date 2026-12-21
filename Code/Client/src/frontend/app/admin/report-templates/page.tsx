'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useI18n } from '@/app/lib/i18n';

export default function ReportTemplatesPage() {
  const router = useRouter();
  const { tx } = useI18n();

  useEffect(() => {
    router.replace('/admin/templates');
  }, [router]);

  return (
    <div className="flex h-96 items-center justify-center">
      <div className="flex items-center gap-3 text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-sm font-medium">{tx('Đang chuyển hướng đến trang Mẫu báo cáo...', 'Redirecting to Report Templates...')}</span>
      </div>
    </div>
  );
}
