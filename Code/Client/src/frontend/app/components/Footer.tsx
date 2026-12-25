'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Store,
  ShieldCheck,
  FileText,
  Users,
  Scale,
  ExternalLink,
} from 'lucide-react';
import PolicyModal from './legal/PolicyModal';
import { getLegalDoc, type LegalDocKey } from '@/app/lib/legal-content';
import { useI18n } from '@/app/lib/i18n';

interface TeamMember {
  name: string;
  mssv: string;
  role: 'Leader' | 'Co-Leader' | 'Member';
  github: string;
  avatar: string;
}

const TEAM_MEMBERS: TeamMember[] = [
  {
    name: 'Nguyễn Lê Huy Tâm',
    mssv: '056206011188',
    role: 'Leader',
    github: 'https://github.com/Sleepy2608',
    avatar: 'https://github.com/Sleepy2608.png',
  },
  {
    name: 'Trần Văn Ngọc Thắng',
    mssv: '046206001641',
    role: 'Co-Leader',
    github: 'https://github.com/Thang414',
    avatar: 'https://github.com/Thang414.png',
  },
  {
    name: 'Trần Duy Tân',
    mssv: '083206003584',
    role: 'Member',
    github: 'https://github.com/dzytan',
    avatar: 'https://github.com/dzytan.png',
  },
  {
    name: 'Nguyễn Ngọc Gia Bảo',
    mssv: '079206008279',
    role: 'Member',
    github: 'https://github.com/Baon5824',
    avatar: 'https://github.com/Baon5824.png',
  },
  {
    name: 'Trần Hồng Sơn',
    mssv: '060206012202',
    role: 'Member',
    github: 'https://github.com/trnhongson',
    avatar: 'https://github.com/trnhongson.png',
  },
  {
    name: 'Huỳnh Đình Chấn',
    mssv: '077206002307',
    role: 'Member',
    github: 'https://github.com/Chan-2006',
    avatar: 'https://github.com/Chan-2006.png',
  },
];

export default function Footer() {
  const { locale, tx } = useI18n();
  const [activeDoc, setActiveDoc] = useState<LegalDocKey | null>(null);

  return (
    <footer className="relative z-10 bg-zinc-950/95 border-t border-zinc-800 text-zinc-300 pt-12 pb-8 overflow-hidden backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 relative z-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-zinc-800/80">
          
          {/* CỘT 1 (BÊN TRÁI): BRAND & BẢN QUYỀN HỆ THỐNG (4 COLS) */}
          <div className="lg:col-span-4 flex flex-col justify-between">
            <div>
              <Link href="/" className="flex items-center gap-2.5 group w-fit mb-4">
                <div className="p-2 bg-white/10 rounded-xl border border-zinc-700 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110">
                  <Store className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-extrabold tracking-wider text-white">
                  HBDT<span className="text-blue-400">.DIGITAL</span>
                </span>
              </Link>

              <div className="space-y-2 text-sm text-zinc-300 font-medium leading-relaxed">
                <p className="text-white font-semibold">
                  {tx(
                    '© 2026 HBDT.DIGITAL. Phát triển bởi Nhóm HBDT Platform.',
                    '© 2026 HBDT.DIGITAL. Developed by HBDT Platform Team.',
                  )}
                </p>
                <p className="text-zinc-400 text-xs">
                  {tx('Bảo lưu mọi quyền theo giấy phép', 'All rights reserved under the')}{' '}
                  <span className="text-zinc-200 font-medium">MIT License</span>.
                </p>
              </div>

              <p className="mt-3 text-xs text-zinc-400 leading-relaxed max-w-sm">
                {tx(
                  'Nền tảng hỗ trợ chuyển đổi số toàn diện cho hộ kinh doanh cá thể: Bán hàng nhanh POS, Quản lý kho, Sổ sách kế toán Thông tư 88/2021/TT-BTC tích hợp Trợ lý AI.',
                  'All-in-one digital transformation platform for household businesses: Fast POS, Inventory Management, Circular 88/2021/TT-BTC Accounting Ledgers, and AI Assistant.',
                )}
              </p>
            </div>

            {/* Live System Status Indicator */}
            <div className="mt-6 flex items-center gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900/90 border border-zinc-800 text-xs text-zinc-300">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="font-medium text-emerald-400">
                  {tx('Hệ thống đang hoạt động', 'All systems operational')}
                </span>
              </div>
            </div>
          </div>

          {/* CỘT 2 (Ở GIỮA): QUY CHUẨN PHÁP LÝ (3 COLS) */}
          <div className="lg:col-span-3">
            <div className="flex items-center gap-2 mb-4">
              <Scale className="w-4 h-4 text-blue-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                {tx('Quy Chuẩn Pháp Lý', 'Legal & Compliance')}
              </h3>
            </div>
            
            <ul className="space-y-2.5 text-xs text-zinc-300">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveDoc('terms')}
                  className="hover:text-white transition-colors duration-150 flex items-center gap-2 text-left cursor-pointer group"
                >
                  <FileText className="w-3.5 h-3.5 text-zinc-400 group-hover:text-blue-400 transition-colors" />
                  <span className="group-hover:underline">
                    {tx('Điều khoản dịch vụ', 'Terms of Service')}
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveDoc('privacy')}
                  className="hover:text-white transition-colors duration-150 flex items-center gap-2 text-left cursor-pointer group"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-zinc-400 group-hover:text-emerald-400 transition-colors" />
                  <span className="group-hover:underline">
                    {tx('Chính sách bảo mật', 'Privacy Policy')}
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveDoc('circular88')}
                  className="hover:text-white transition-colors duration-150 flex items-center gap-2 text-left cursor-pointer group"
                >
                  <FileText className="w-3.5 h-3.5 text-zinc-400 group-hover:text-amber-400 transition-colors" />
                  <span className="group-hover:underline">
                    {tx('Thông tư 88/2021/TT-BTC', 'Circular 88/2021/TT-BTC')}
                  </span>
                </button>
              </li>
              <li>
                <div className="flex items-center gap-2 text-zinc-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                  <span>
                    {tx(
                      'Bảo vệ DLCN (Nghị định 13/2023/NĐ-CP)',
                      'Data Protection (Decree 13/2023/ND-CP)',
                    )}
                  </span>
                </div>
              </li>
              <li>
                <div className="flex items-center gap-2 text-zinc-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                  <span>{tx('Giấy phép mã nguồn mở MIT', 'MIT Open Source License')}</span>
                </div>
              </li>
            </ul>
          </div>

          {/* CỘT 3 (NGOÀI CÙNG BÊN PHẢI): THÔNG TIN NHÓM PHÁT TRIỂN (5 COLS) */}
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                {tx('Thông Tin Nhóm Phát Triển', 'Development Team')}
              </h3>
            </div>

            {/* Grid 6 thành viên nhóm (Row 1: Huy Tâm - Leader & Ngọc Thắng - Co-Leader) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TEAM_MEMBERS.map((member) => (
                <a
                  key={member.mssv}
                  href={member.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/60 transition-all duration-200 group cursor-pointer"
                  title={tx(`Xem GitHub của ${member.name}`, `View ${member.name}'s GitHub`)}
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    {/* GitHub Avatar */}
                    <img
                      src={member.avatar}
                      alt={member.name}
                      className="w-8 h-8 rounded-full border border-zinc-700/80 object-cover shrink-0 bg-zinc-800"
                      loading="lazy"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-200 truncate group-hover:text-white transition-colors">
                        {member.name}
                      </p>
                      <p className="text-[11px] truncate">
                        {member.role === 'Leader' && (
                          <span className="font-semibold text-amber-400">Leader</span>
                        )}
                        {member.role === 'Co-Leader' && (
                          <span className="font-semibold text-blue-400">Co-Leader</span>
                        )}
                        {member.role === 'Member' && (
                          <span className="text-zinc-400">Member</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-200 shrink-0 transition-colors" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* SUB-FOOTER: BẢN QUYỀN CĂN GIỮA */}
        <div className="pt-6 text-center text-xs text-zinc-500">
          <p>
            {tx(
              '© 2026 HBDT.DIGITAL. Phát triển bởi Nhóm HBDT Platform. Giấy phép mã nguồn mở MIT.',
              '© 2026 HBDT.DIGITAL. Developed by HBDT Platform Team. MIT Open Source License.',
            )}
          </p>
        </div>
      </div>

      {/* POLICY MODAL: XEM ĐIỀU KHOẢN, CHÍNH SÁCH BẢO MẬT & TT88 */}
      <PolicyModal
        docKey={activeDoc}
        doc={activeDoc ? getLegalDoc(activeDoc, locale) : null}
        onClose={() => setActiveDoc(null)}
        onAccept={() => setActiveDoc(null)}
        acceptLabel={tx('Đã hiểu và đóng', 'Got it & Close')}
      />
    </footer>
  );
}
