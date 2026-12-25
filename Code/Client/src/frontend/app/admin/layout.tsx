'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { LayoutDashboard, Users, LogOut, Store, Menu, X, Database, BadgeDollarSign, UserCircle, Boxes, FileText, BarChart3, FileCog, MessageSquare, KeyRound, Globe } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { clearAuth, getAccessToken, getAuthItem } from '../lib/apiClient';
import { useI18n } from '../lib/i18n';
import LanguageToggle from '../components/LanguageToggle';
import BackToTop from '../components/BackToTop';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    // Trang dang nhap admin khong can token -> bo qua kiem tra
    if (pathname === '/admin/login') {
      setLoading(false);
      return;
    }

    const token = getAccessToken();
    const rolesStr = getAuthItem('roles');

    if (!token || !rolesStr) {
      router.push('/admin/login');
      return;
    }

    try {
      const roles = JSON.parse(rolesStr);
      if (!roles.includes('ADMIN')) {
        router.push('/admin/login');
        return;
      }

      setFullName(getAuthItem('fullName') || 'Administrator');
      setUsername(getAuthItem('username') || 'admin');
      setAvatarUrl(getAuthItem('avatarUrl') || '');
      setLoading(false);
    } catch (e) {
      router.push('/admin/login');
    }
  }, [router, pathname]);

  useEffect(() => {
    const syncAdminSummary = (event?: Event) => {
      const detail = event instanceof CustomEvent
        ? event.detail as { fullName?: string; avatarUrl?: string }
        : undefined;
      setFullName(detail?.fullName ?? getAuthItem('fullName') ?? 'Administrator');
      setAvatarUrl(detail?.avatarUrl ?? getAuthItem('avatarUrl') ?? '');
    };

    window.addEventListener('admin-profile-updated', syncAdminSummary);
    return () => {
      window.removeEventListener('admin-profile-updated', syncAdminSummary);
    };
  }, []);

  const handleLogout = () => {
    clearAuth();
    router.push('/admin/login');
  };

  // Trang dang nhap admin: render thang, khong bọc sidebar/kiem tra quyen
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-zinc-700 border-t-white animate-spin" />
          <span className="text-zinc-400 text-sm animate-pulse">{t('common.checkingAccess')}</span>
        </div>
      </div>
    );
  }

  const navItems = [
    { name: t('admin.nav.overview'), href: '/admin', icon: LayoutDashboard },
    { name: t('admin.nav.analytics'), href: '/admin/analytics', icon: BarChart3 },
    { name: t('admin.nav.managerAccounts'), href: '/admin/accounts', icon: Users },
    { name: t('admin.nav.subscriptionPlans'), href: '/admin/subscription-plans', icon: BadgeDollarSign },
    { name: t('admin.nav.coupons'), href: '/admin/coupons', icon: KeyRound },
    { name: t('admin.nav.features'), href: '/admin/features', icon: Boxes },
    { name: t('admin.nav.feedback'), href: '/admin/feedback', icon: MessageSquare },
    { name: t('admin.nav.announcements'), href: '/admin/announcements', icon: Store },
    { name: t('admin.nav.templates'), href: '/admin/templates', icon: FileText },
    { name: t('admin.nav.profile'), href: '/admin/profile', icon: UserCircle },
    ...(username === 'Admin'
      ? [{ name: t('admin.nav.seedData'), href: '/admin/seed', icon: Database }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col md:flex-row relative">
      {/* Mobile Top Bar */}
      <div className="md:hidden bg-zinc-900/90 border-b border-zinc-800 px-6 py-4 flex items-center justify-between sticky top-0 z-40 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-white/10 rounded-lg border border-zinc-700">
            <Store className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold tracking-wider text-sm">HBDT.DIGITAL</span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle variant="dark" size="sm" showIcon={false} />
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={t('common.toggleMenu')}
            className="p-1 text-zinc-300 hover:text-white"
          >
            {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Sidebar - Desktop & Mobile */}
      <AnimatePresence>
        {(sidebarOpen || !loading) && (
          <motion.aside
            initial={{ x: -260, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -260, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className={`fixed md:sticky top-0 left-0 bottom-0 z-50 w-[260px] bg-zinc-900 border-r border-zinc-800/80 flex flex-col h-screen md:translate-x-0 ${
              sidebarOpen ? 'flex' : 'hidden md:flex'
            }`}
          >
            {/* Logo Header */}
            <div className="p-6 pb-4 border-b border-zinc-800/80 shrink-0">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-white/10 rounded-xl border border-zinc-700">
                  <Store className="w-5 h-5 text-white" />
                </div>
                <span className="text-lg font-bold tracking-wider">HBDT.DIGITAL</span>
              </div>
            </div>

            {/* Scrollable Navigation & Profile Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-6 py-4 flex flex-col gap-6 custom-scrollbar-dark">
              {/* User Profile Summary */}
              <Link
                href="/admin/profile"
                onClick={() => setSidebarOpen(false)}
                className="p-3.5 bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-700/40 hover:border-zinc-600 rounded-2xl flex items-center gap-3 transition-all group cursor-pointer"
                title={t('admin.profileTooltip')}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Avatar"
                    className="w-10 h-10 rounded-full object-cover border border-zinc-600 flex-shrink-0 group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-zinc-700 flex items-center justify-center font-bold text-zinc-200 border border-zinc-600 flex-shrink-0 group-hover:bg-zinc-600 transition-colors">
                    {fullName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate leading-none text-white">{fullName}</p>
                  <span className="text-[10px] text-zinc-400">@{username}</span>
                </div>
              </Link>

              {/* Navigation Links */}
              <nav className="flex flex-col gap-2">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                        isActive 
                          ? 'bg-white text-zinc-950 shadow-lg shadow-white/5 font-bold scale-[1.02]' 
                          : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                      }`}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Language Tab & Logout */}
            <div className="p-6 pt-4 border-t border-zinc-800/80 shrink-0 space-y-2">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-800/60 border border-zinc-700/60">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="w-4 h-4 text-zinc-400 shrink-0" />
                  <span className="text-xs font-semibold text-zinc-300 truncate">{t('lang.label')}</span>
                </div>
                <LanguageToggle variant="dark" size="sm" showIcon={false} />
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 w-full px-4 py-3 text-red-400 hover:text-red-300 hover:bg-red-950/20 border border-transparent hover:border-red-900/30 rounded-xl text-sm font-medium transition-all active:scale-95 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('common.logout')}</span>
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Backdrop for mobile menu */}
      {sidebarOpen && (
        <div 
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden"
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-6 py-8 sm:px-10 overflow-y-auto max-h-screen">
        {children}
      </main>

      <BackToTop variant="dark" />
    </div>
  );
}
