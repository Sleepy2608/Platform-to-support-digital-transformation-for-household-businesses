'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Shield, Cpu, Clock, ArrowRight, Database, ShieldCheck } from 'lucide-react';
import ScrollReveal from '../components/ScrollReveal';
import { getAuthItem } from '../lib/apiClient';
import { isAdmin, type AppRole } from '../lib/roles';
import { useI18n } from '@/app/lib/i18n';

export default function AdminDashboard() {
  const { tx } = useI18n();
  const [managerCount, setManagerCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRoles, setUserRoles] = useState<AppRole[]>([]);

  useEffect(() => {
    // Lấy role từ session để quyết định hiển thị UI
    try {
      const rolesRaw = getAuthItem('roles');
      if (rolesRaw) {
        setUserRoles(JSON.parse(rolesRaw) as AppRole[]);
      }
    } catch {
      // ignore
    }

    const fetchManagers = async () => {
      const token = sessionStorage.getItem('accessToken');
      try {
        const response = await fetch('http://localhost:8080/api/admin/accounts', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (response.ok) {
          const res = await response.json();
          if (res.success && Array.isArray(res.data)) {
            setManagerCount(res.data.length);
          }
        }
      } catch (err) {
        console.error('Error fetching manager count', err);
      } finally {
        setLoading(false);
      }
    };

    fetchManagers();
  }, []);

  const headAdmin = isAdmin(userRoles);

  const stats = [
    {
      id: 'managers',
      name: tx('Tài khoản Manager', 'Manager Accounts'),
      value: managerCount !== null ? managerCount.toString() : '...',
      subText: tx('Đang hoạt động trên hệ thống', 'Active on the platform'),
      icon: Users,
      color: 'text-white bg-white/10',
    },
    {
      id: 'status',
      name: tx('Trạng thái Hệ thống', 'System Status'),
      value: tx('Hoạt động', 'Operational'),
      subText: tx('Tất cả các dịch vụ ổn định', 'All services running smoothly'),
      icon: Cpu,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      id: 'environment',
      name: tx('Môi trường', 'Environment'),
      value: 'Development',
      subText: tx('Phiên bản v2.1.0', 'Version v2.1.0'),
      icon: Shield,
      color: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">{tx('Tổng quan Hệ thống', 'System Overview')}</h1>
          {/* Menu Guard indicator – hiển thị role badge */}
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> ADMIN
            </span>
        </div>
        <p className="text-zinc-400 text-sm mt-1">
          {tx('Bảng điều khiển quản trị trung tâm của HBDT.DIGITAL', 'Central administration dashboard for HBDT.DIGITAL')}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <ScrollReveal key={stat.id} delay={index * 0.1}>
              <div className="p-6 bg-zinc-900 border border-zinc-800/80 rounded-2xl flex items-center justify-between shadow-lg">
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block">
                    {stat.name}
                  </span>
                  <div className="text-2xl sm:text-3xl font-black">
                    {stat.value}
                  </div>
                  <span className="text-xs text-zinc-500 block">
                    {stat.subText}
                  </span>
                </div>
                <div className={`p-4 rounded-xl border border-zinc-700/50 ${stat.color}`}>
                  <Icon className="w-6 h-6" />
                </div>
              </div>
            </ScrollReveal>
          );
        })}
      </div>

      {/* Quick Links & Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Quick Actions */}
        <ScrollReveal delay={0.3}>
          <div className="p-6 bg-zinc-900 border border-zinc-800/80 rounded-2xl space-y-6 h-full flex flex-col justify-between">
            <div>
              <h2 className="text-lg font-bold">{tx('Thao tác nhanh', 'Quick Actions')}</h2>
              <p className="text-zinc-400 text-xs mt-1">
                {tx('Các phím tắt điều hướng nhanh đến các khu vực quản trị quan trọng.', 'Quick shortcuts to key administration sections.')}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link 
                href="/admin/accounts"
                className="p-4 bg-zinc-800/60 border border-zinc-700/40 hover:border-zinc-500 rounded-xl flex flex-col justify-between gap-4 transition-all duration-200 hover:scale-[1.02] hover:bg-zinc-800 active:scale-95 group"
              >
                <div className="p-2.5 bg-white/5 border border-zinc-700 w-fit rounded-lg">
                  <Users className="w-5 h-5 text-white" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{tx('Tài khoản Manager', 'Manager Accounts')}</span>
                  <ArrowRight className="w-4 h-4 text-zinc-500 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </Link>

              {/* Menu Guard: chỉ HEAD_ADMIN thấy shortcut Seek Data */}
              {headAdmin && (
                <Link 
                  href="/admin/seed"
                  className="p-4 bg-amber-500/5 border border-amber-500/20 hover:border-amber-500/40 rounded-xl flex flex-col justify-between gap-4 transition-all duration-200 hover:scale-[1.02] hover:bg-amber-500/10 active:scale-95 group"
                >
                  <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 w-fit rounded-lg">
                    <Database className="w-5 h-5 text-amber-400" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-amber-300">{tx('Seek Data', 'Seed Data')}</span>
                    <ArrowRight className="w-4 h-4 text-amber-500/60 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </Link>
              )}
            </div>
          </div>
        </ScrollReveal>

        {/* System Activity Log */}
        <ScrollReveal delay={0.4}>
          <div className="p-6 bg-zinc-900 border border-zinc-800/80 rounded-2xl space-y-6">
            <div>
              <h2 className="text-lg font-bold">{tx('Nhật ký hoạt động', 'Activity Log')}</h2>
              <p className="text-zinc-400 text-xs mt-1">
                {tx('Các sự kiện bảo mật và vận hành hệ thống mới nhất.', 'Latest security and system operation events.')}
              </p>
            </div>
            <div className="space-y-4">
              <div className="flex gap-4 items-start text-xs border-b border-zinc-800 pb-3">
                <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-400 flex-shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-semibold text-zinc-300">{tx('Khởi chạy hệ thống hoàn tất', 'System startup completed')}</p>
                  <p className="text-zinc-500 mt-0.5">{tx('DatabaseSeeder đã khởi tạo vai trò và tài khoản HEAD_ADMIN mặc định.', 'DatabaseSeeder initialized default roles and the HEAD_ADMIN account.')}</p>
                </div>
              </div>
              <div className="flex gap-4 items-start text-xs">
                <div className="p-2 bg-blue-500/10 rounded-lg text-blue-400 flex-shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-semibold text-zinc-300">{tx('Biên dịch mã nguồn thành công', 'Source build succeeded')}</p>
                  <p className="text-zinc-500 mt-0.5">{tx('Lombok annotation processor hoạt động tốt trên môi trường JDK 25.', 'Lombok annotation processor is running properly on JDK 25.')}</p>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
