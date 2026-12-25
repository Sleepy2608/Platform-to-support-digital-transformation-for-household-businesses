'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  UserCircle, Lock, LogOut, Menu, X,
  ChevronRight, Briefcase, ListOrdered, ShoppingCart, BellRing,
  Warehouse, UserSearch, ShieldCheck, TrendingUp, Zap, Globe,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiClient, clearAuth, getAccessToken, getAuthItem } from '../lib/apiClient';
import { isEmployee } from '../lib/roles';
import { EntitlementProvider } from '../lib/EntitlementContext';
import { useI18n, type TranslationKey } from '../lib/i18n';
import LanguageToggle from '../components/LanguageToggle';
import NotificationBell from '../components/NotificationBell';
import BackToTop from '../components/BackToTop';

interface EmployeeNavChild {
  labelKey: TranslationKey;
  href: string;
  icon: LucideIcon;
}

interface EmployeeNavItem {
  labelKey: TranslationKey;
  href: string;
  icon: LucideIcon;
  hash: string;
  /** Tiền tố đường dẫn thuộc nhóm này — dùng để mở rộng + highlight nhóm cha */
  matchPrefixes?: string[];
  children?: EmployeeNavChild[];
}

/** Khớp theo đoạn đường dẫn (thêm '/' để /a không "dính" /a-b) */
function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/'));
}

/** Trang con đang mở — /employee/inventory phải khớp chính xác để không dính /employee/inventory-alerts */
function isChildActive(childHref: string, pathname: string): boolean {
  if (childHref === '/employee/inventory') return pathname === '/employee/inventory';
  return pathname === childHref || pathname.startsWith(childHref + '/');
}

const NAV_ITEMS: EmployeeNavItem[] = [
  {
    labelKey: 'employee.nav.posSales',
    href: '/employee/orders/new',
    icon: ShoppingCart,
    hash: '',
    matchPrefixes: [
      '/employee/orders',
      '/employee/fast-sales',
      '/employee/inventory',
      '/employee/inventory-alerts',
    ],
    children: [
      { labelKey: 'employee.nav.fastSales', href: '/employee/fast-sales', icon: Zap },
      { labelKey: 'employee.nav.orderHistory', href: '/employee/orders/history', icon: ListOrdered },
      { labelKey: 'employee.nav.currentStock', href: '/employee/inventory', icon: Warehouse },
      { labelKey: 'employee.nav.inventoryAlerts', href: '/employee/inventory-alerts', icon: BellRing },
    ],
  },
  { labelKey: 'employee.nav.revenue', href: '/employee/revenue', icon: TrendingUp, hash: '' },
  { labelKey: 'employee.nav.customers', href: '/employee/customers', icon: UserSearch, hash: '' },
  { labelKey: 'employee.nav.profile', href: '/employee/account#profile', icon: UserCircle, hash: '#profile' },
  { labelKey: 'employee.nav.personalInfo', href: '/employee/account#personal-info', icon: Lock, hash: '#personal-info' },
  { labelKey: 'employee.nav.policy', href: '/employee/account#policy', icon: ShieldCheck, hash: '#policy' },
];

export default function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [position, setPosition] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentHash, setCurrentHash] = useState('#profile');
  const [lowStockCount, setLowStockCount] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const token = getAccessToken();
      const rolesRaw = getAuthItem('roles');
      if (!token || !rolesRaw) {
        router.push('/login');
        return;
      }
      try {
        const roles: string[] = JSON.parse(rolesRaw);
        if (!isEmployee(roles as never)) {
          router.push('/login');
          return;
        }
        setFullName(getAuthItem('fullName') || '');
        setUsername(getAuthItem('username') || '');
        setAvatarUrl(getAuthItem('avatarUrl') || '');
        setPosition(getAuthItem('position') || '');
        setLoading(false);
      } catch {
        router.push('/login');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [router]);

  useEffect(() => {
    if (loading) return;
    let active = true;
    const refreshCount = async () => {
      try {
        const summary = await apiClient.get<{ totalLowStock: number }>(
          '/api/inventory/low-stock/summary?limit=1',
        );
        if (active) setLowStockCount(summary.totalLowStock);
      } catch {
        // Employee can keep using the app if the optional badge is unavailable.
      }
    };
    void refreshCount();
    const timer = window.setInterval(() => void refreshCount(), 30_000);
    const handleNotification = () => void refreshCount();

    window.addEventListener('hbdt-notification', handleNotification);
    window.addEventListener('product-updated', handleNotification);

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('hbdt-notification', handleNotification);
      window.removeEventListener('product-updated', handleNotification);
    };
  }, [loading]);

  useEffect(() => {
    const syncHash = () => {
      setCurrentHash(window.location.hash || '#profile');
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    const interval = setInterval(syncHash, 250);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      clearInterval(interval);
    };
  }, []);

  const handleLogout = () => {
    clearAuth();
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-3 border-slate-200 border-t-slate-900 animate-spin" />
          <span className="text-slate-500 text-sm font-medium animate-pulse">{t('common.loadingSystem')}</span>
        </div>
      </div>
    );
  }

  const displayName = fullName || t('employee.defaultName');
  const initials = displayName.split(' ').map((w) => w[0]).slice(-2).join('').toUpperCase();

  return (
    <div className="min-h-screen bg-[#ededed] text-slate-900 flex flex-col md:flex-row relative font-sans antialiased">

      {/* ── Mobile Top Header ── */}
      <div className="md:hidden bg-white/90 border-b border-slate-200/80 px-5 py-3.5 flex items-center justify-between sticky top-0 z-40 backdrop-blur-md shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-slate-900 text-white rounded-xl shadow-xs">
            <Briefcase className="w-4 h-4" />
          </div>
          <span className="font-bold tracking-tight text-slate-900 text-sm">HBDT.DIGITAL</span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle variant="light" size="sm" showIcon={false} />
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={t('common.toggleMenu')}
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* ── Sidebar ── */}
      <AnimatePresence>
        {(sidebarOpen || true) && (
          <motion.aside
            initial={{ x: -280, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -280, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 220 }}
            className={`fixed md:sticky top-0 left-0 bottom-0 z-50 w-[270px] bg-white border-r border-slate-200/80
              flex flex-col h-screen md:translate-x-0 shadow-xs
              ${sidebarOpen ? 'flex' : 'hidden md:flex'}`}
          >
            {/* Brand Header */}
            <div className="px-5 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="p-2.5 bg-slate-900 text-white rounded-xl shadow-sm">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-base font-bold tracking-tight text-slate-900 block leading-tight">HBDT.DIGITAL</span>
                    <span className="text-[11px] text-slate-500 font-medium">{t('employee.brandSubtitle')}</span>
                  </div>
                </div>
                <NotificationBell className="shrink-0" />
              </div>
            </div>

            {/* Scrollable Navigation & Profile Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 py-4 flex flex-col gap-6 custom-scrollbar">
              {/* User summary — no own background so it matches the sidebar background */}
              <div className="p-3.5 border border-slate-200/70 rounded-2xl flex items-center gap-3 shadow-2xs">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="avatar"
                    className="w-11 h-11 rounded-full object-cover border border-slate-300 flex-shrink-0 shadow-2xs"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-slate-700 text-white flex items-center justify-center text-sm font-bold flex-shrink-0">
                    {initials || '?'}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{displayName}</p>
                  <span className="text-xs text-slate-500 font-medium">@{username}</span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full font-semibold border border-blue-200/60 mt-1">
                    <Briefcase className="w-3 h-3" /> {position || t('employee.defaultPosition')}
                  </span>
                </div>
              </div>

              {/* Nav */}
              <nav className="flex flex-col gap-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-2">
                  {t('employee.section.myAccount')}
                </p>
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const hasChildren = Boolean(item.children?.length);
                  const hasAlertChild = Boolean(
                    item.children?.some((child) => child.href === '/employee/inventory-alerts'),
                  );
                  const isActive = item.hash
                    ? pathname === '/employee/account' && currentHash === item.hash
                    : hasChildren
                    ? pathname === item.href || matchesPrefix(pathname, item.matchPrefixes ?? [])
                    : pathname === item.href;

                  return (
                    <div key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 group cursor-pointer
                          ${isActive
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`} />
                          <span>{t(item.labelKey)}</span>
                          {hasAlertChild && lowStockCount > 0 && !isActive && (
                            <span className="rounded-full px-2 py-0.5 text-[10px] font-black bg-red-100 text-red-700">
                              {lowStockCount > 99 ? '99+' : lowStockCount}
                            </span>
                          )}
                        </div>
                        <ChevronRight
                          className={`w-3.5 h-3.5 transition-transform ${
                            isActive
                              ? hasChildren
                                ? 'rotate-90'
                                : 'translate-x-0'
                              : 'opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0'
                          }`}
                        />
                      </Link>

                      {/* Sub-items of the group */}
                      {isActive && hasChildren && (
                        <div className="ml-5 mt-1 border-l border-slate-200 pl-3 space-y-0.5">
                          {item.children!.map((child) => {
                            const ChildIcon = child.icon;
                            const childActive = isChildActive(child.href, pathname);
                            return (
                              <Link
                                key={child.href}
                                href={child.href}
                                aria-current={childActive ? 'page' : undefined}
                                onClick={() => setSidebarOpen(false)}
                                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                                  childActive
                                    ? 'bg-slate-100 text-slate-950 font-bold shadow-2xs'
                                    : 'text-slate-500 hover:bg-slate-100/70 hover:text-slate-900'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <ChildIcon className={`h-3.5 w-3.5 flex-shrink-0 ${childActive ? 'text-slate-900' : 'text-slate-400'}`} />
                                  <span>{t(child.labelKey)}</span>
                                </div>
                                {child.href === '/employee/inventory-alerts' && lowStockCount > 0 && (
                                  <span className="rounded-full px-1.5 py-0.5 text-[10px] font-black bg-red-100 text-red-700">
                                    {lowStockCount > 99 ? '99+' : lowStockCount}
                                  </span>
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t border-slate-100 shrink-0 space-y-2">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50/90 border border-slate-200/80">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-600 truncate">{t('lang.label')}</span>
                </div>
                <LanguageToggle variant="light" size="sm" showIcon={false} />
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2.5 w-full px-3.5 py-2.5 text-red-600 hover:bg-red-50 hover:text-red-700 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer border border-transparent hover:border-red-200/60"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('common.logout')}</span>
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 md:hidden"
        />
      )}

      <main className="flex-1 min-w-0 overflow-y-auto">
        <EntitlementProvider>
          {children}
        </EntitlementProvider>
      </main>

      <BackToTop variant="light" />
    </div>
  );
}
