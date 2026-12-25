'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Store, UserCircle, Lock, CreditCard,
  AlertTriangle, LogOut, Menu, X, ChevronRight,
  Shield, Users, PackageOpen, ReceiptText, ListOrdered, BellRing, UserSearch,
  Building2, ShieldCheck, ClipboardList, ShoppingCart, Warehouse, TrendingUp,
  History, BookOpen, MessageSquare, Zap, FileBarChart, Globe,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiClient, clearAuth, getAccessToken, getAuthItem } from '../lib/apiClient';
import { isOwner } from '../lib/roles';
import { EntitlementProvider } from '../lib/EntitlementContext';
import { useI18n, type TranslationKey } from '../lib/i18n';
import LanguageToggle from '../components/LanguageToggle';
import NotificationBell from '../components/NotificationBell';
import BackToTop from '../components/BackToTop';

function getCleanHash(rawHash?: string): string {
  if (!rawHash) return 'profile';
  const clean = rawHash.replace(/^#+/, '').split('#')[0].toLowerCase().trim();
  if (clean === 'email' || clean === 'phone' || clean === 'contact' || clean === 'password' || clean === 'personal-info') return 'personal-info';
  if (clean === 'plans' || clean === 'package') return 'subscription';
  if (clean === 'danger-zone') return 'danger';
  if (clean === 'business') return 'business-profile';
  return clean || 'profile';
}

const ACCOUNT_NAV_ITEMS: Array<{ labelKey: TranslationKey; href: string; icon: LucideIcon; hash: string }> = [
  { labelKey: 'owner.nav.profile', href: '/owner/account#profile', icon: UserCircle, hash: '#profile' },
  { labelKey: 'owner.nav.businessProfile', href: '/owner/account#business-profile', icon: Building2, hash: '#business-profile' },
  { labelKey: 'owner.nav.personalInfo', href: '/owner/account#personal-info', icon: Lock, hash: '#personal-info' },
  { labelKey: 'owner.nav.subscription', href: '/owner/account#subscription', icon: CreditCard, hash: '#subscription' },
  { labelKey: 'owner.nav.consent', href: '/owner/account#consent', icon: ShieldCheck, hash: '#consent' },
  { labelKey: 'owner.nav.dangerZone', href: '/owner/account#danger', icon: AlertTriangle, hash: '#danger' },
];

const MANAGE_NAV_ITEMS: Array<{
  labelKey: TranslationKey;
  href: string;
  icon: LucideIcon;
  path: string;
  children?: Array<{ labelKey: TranslationKey; href: string; icon: LucideIcon }>;
}> = [
  {
    labelKey: 'owner.nav.productsGroup',
    href: '/owner/products',
    icon: PackageOpen,
    path: '/owner/products',
    children: [
      { labelKey: 'owner.nav.productList', href: '/owner/products', icon: PackageOpen },
      { labelKey: 'owner.nav.currentStock', href: '/owner/inventory', icon: Warehouse },
      { labelKey: 'owner.nav.stockImport', href: '/owner/products/stock-import', icon: ClipboardList },
      { labelKey: 'owner.nav.inventoryTransactions', href: '/owner/inventory?tab=transactions', icon: History },
      { labelKey: 'owner.nav.inventoryBookkeeping', href: '/owner/inventory?tab=bookkeeping', icon: BookOpen },
      { labelKey: 'owner.nav.inventoryAlerts', href: '/owner/inventory-alerts', icon: BellRing },
    ],
  },
  {
    labelKey: 'owner.nav.ordersGroup',
    href: '/owner/orders/new',
    icon: ReceiptText,
    path: '/owner/orders',
    children: [
      { labelKey: 'owner.nav.createOrderPos', href: '/owner/orders/new', icon: ShoppingCart },
      { labelKey: 'owner.nav.fastSales', href: '/owner/fast-sales', icon: Zap },
      { labelKey: 'owner.nav.orderHistory', href: '/owner/orders/history', icon: ListOrdered },
    ],
  },
  {
    labelKey: 'owner.nav.revenueGroup',
    href: '/owner/revenue',
    icon: TrendingUp,
    path: '/owner/revenue',
    children: [
      { labelKey: 'owner.nav.storeRevenue', href: '/owner/revenue', icon: ReceiptText },
      { labelKey: 'owner.nav.topProducts', href: '/owner/revenue/products', icon: TrendingUp },
      { labelKey: 'owner.nav.financialReports', href: '/owner/reports', icon: FileBarChart },
    ],
  },
  { labelKey: 'owner.nav.customers', href: '/owner/customers', icon: UserSearch, path: '/owner/customers' },
  { labelKey: 'owner.nav.employees', href: '/owner/employees', icon: Users, path: '/owner/employees' },
  { labelKey: 'owner.nav.feedback', href: '/owner/feedback', icon: MessageSquare, path: '/owner/feedback' },
];

function isChildActive(childHref: string, pathname: string, searchParams: URLSearchParams | null): boolean {
  const [childPath, childQuery] = childHref.split('?');

  if (childQuery) {
    if (pathname !== childPath) return false;
    const childParams = new URLSearchParams(childQuery);
    const expectedTab = childParams.get('tab');
    const actualTab = searchParams?.get('tab');
    return expectedTab === actualTab;
  }

  if (childPath === '/owner/inventory') {
    if (pathname !== '/owner/inventory') return false;
    const actualTab = searchParams?.get('tab');
    return !actualTab || actualTab === 'balances';
  }

  if (childPath === '/owner/products' || childPath === '/owner/revenue') {
    return pathname === childPath;
  }

  if (childPath === '/owner/products/stock-import') {
    return pathname === '/owner/products/stock-import' || pathname.startsWith('/owner/products/stock-import/');
  }

  if (childPath === '/owner/orders/history') {
    return pathname === '/owner/orders/history' || pathname.startsWith('/owner/orders/history/');
  }

  if (childPath === '/owner/orders/new') {
    return pathname === '/owner/orders/new';
  }

  return pathname === childPath || pathname.startsWith(childPath + '/');
}

function OwnerManageNav({
  setSidebarOpen,
  lowStockCount,
}: {
  setSidebarOpen: (open: boolean) => void;
  lowStockCount: number;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useI18n();

  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1.5">
        {t('owner.section.storeManagement')}
      </p>
      {MANAGE_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = item.children
          ? item.children.some(child => isChildActive(child.href, pathname, searchParams))
          : (pathname === item.path || pathname.startsWith(item.path + '/'));
        const hasInventoryAlertsChild = item.children?.some(child => child.href === '/owner/inventory-alerts');

        return (
          <div key={item.path}>
            <Link
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 group cursor-pointer
                ${isActive
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
            >
              <div className="flex items-center gap-2.5">
                <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`} />
                <span>{t(item.labelKey)}</span>
                {hasInventoryAlertsChild && lowStockCount > 0 && !isActive && (
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-black bg-red-100 text-red-700">
                    {lowStockCount > 99 ? '99+' : lowStockCount}
                  </span>
                )}
              </div>
              <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isActive ? 'rotate-90' : 'opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0'}`} />
            </Link>

            {isActive && item.children && (
              <div className="ml-5 mt-1 border-l border-slate-200 pl-3 space-y-0.5">
                {item.children.map((child) => {
                  const ChildIcon = child.icon;
                  const childActive = isChildActive(child.href, pathname, searchParams);
                  const isAlertChild = child.href === '/owner/inventory-alerts';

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
                        <ChildIcon className={`h-3.5 w-3.5 flex-shrink-0 ${childActive ? 'text-slate-900' : 'text-slate-400 group-hover:text-slate-600'}`} />
                        <span>{t(child.labelKey)}</span>
                      </div>
                      {isAlertChild && lowStockCount > 0 && (
                        <span className="rounded-full px-1.5 py-0.2 text-[10px] font-black bg-red-100 text-red-700">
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
    </div>
  );
}

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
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
        if (!isOwner(roles as never)) {
          router.push('/login');
          return;
        }

        setFullName(getAuthItem('fullName') || '');
        setUsername(getAuthItem('username') || '');
        setAvatarUrl(getAuthItem('avatarUrl') || '');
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
      if (typeof document !== 'undefined' && document.hidden) return;

      try {
        const summary = await apiClient.get<{ totalLowStock: number }>(
          '/api/inventory/low-stock/summary?limit=1',
          { cacheTtlMs: 25_000 },
        );
        if (active) setLowStockCount(summary.totalLowStock);
      } catch {
        // Navigation remains usable if the optional badge cannot be loaded.
      }
    };
    void refreshCount();
    const timer = window.setInterval(() => void refreshCount(), 60_000);
    const handleNotification = () => void refreshCount();
    const handleVisibilityChange = () => {
      if (!document.hidden) void refreshCount();
    };

    window.addEventListener('hbdt-notification', handleNotification);
    window.addEventListener('product-updated', handleNotification);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('hbdt-notification', handleNotification);
      window.removeEventListener('product-updated', handleNotification);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loading]);

  useEffect(() => {
    const syncOwnerSummary = (event?: Event) => {
      const detail = event instanceof CustomEvent
        ? event.detail as { fullName?: string; avatarUrl?: string }
        : undefined;
      setFullName(detail?.fullName ?? getAuthItem('fullName') ?? '');
      setAvatarUrl(detail?.avatarUrl ?? getAuthItem('avatarUrl') ?? '');
    };

    window.addEventListener('owner-profile-updated', syncOwnerSummary);
    return () => {
      window.removeEventListener('owner-profile-updated', syncOwnerSummary);
    };
  }, []);

  // Keep track of current URL hash to highlight active nav item
  useEffect(() => {
    const syncHash = () => {
      if (typeof window === 'undefined') return;
      const clean = getCleanHash(window.location.hash);
      setCurrentHash(`#${clean}`);
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    const handleCustomTab = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        setCurrentHash(`#${getCleanHash(detail)}`);
      }
    };
    window.addEventListener('owner-tab-change', handleCustomTab);

    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('owner-tab-change', handleCustomTab);
    };
  }, []);

  const handleNavAccount = (e: React.MouseEvent, href: string, hash: string) => {
    e.preventDefault();
    setSidebarOpen(false);

    if (href === '/owner/account/subscription') {
      router.push('/owner/account/subscription');
      return;
    }

    const clean = getCleanHash(hash);
    setCurrentHash(`#${clean}`);

    if (pathname === '/owner/account') {
      window.history.replaceState(null, '', `/owner/account#${clean}`);
      window.dispatchEvent(new CustomEvent('owner-tab-change', { detail: clean }));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else {
      router.push(href);
    }
  };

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

  const displayName = fullName || t('owner.defaultName');
  const initials = displayName
    .split(' ')
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#ededed] text-slate-900 flex flex-col md:flex-row relative font-sans antialiased">

      {/* ── Mobile Top Header ── */}
      <div className="md:hidden bg-white/90 border-b border-slate-200/80 px-5 py-3.5 flex items-center justify-between sticky top-0 z-40 backdrop-blur-md shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-slate-900 text-white rounded-xl shadow-xs">
            <Store className="w-4 h-4" />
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

      {/* ── Sidebar Component ── */}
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
            {/* Brand Logo Header */}
            <div className="px-5 py-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="p-2.5 bg-slate-900 text-white rounded-xl shadow-sm">
                    <Store className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-base font-bold tracking-tight text-slate-900 block leading-tight">HBDT.DIGITAL</span>
                    <span className="text-[11px] text-slate-500 font-medium">{t('owner.brandSubtitle')}</span>
                  </div>
                </div>
                <NotificationBell className="shrink-0" />
              </div>
            </div>

            {/* Scrollable Navigation & Profile Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 py-4 flex flex-col gap-6 custom-scrollbar">
              {/* User Profile Summary — no own background so it matches the sidebar background */}
              <div className="p-3.5 border border-slate-200/70 rounded-2xl flex items-center gap-3 shadow-2xs">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="avatar"
                    className="w-11 h-11 rounded-full object-cover border border-slate-300 flex-shrink-0 shadow-2xs"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold flex-shrink-0 shadow-2xs">
                    {initials || '?'}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{displayName}</p>
                  <span className="text-xs text-slate-500 font-medium">@{username}</span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold border border-emerald-200/60 mt-1">
                    <Shield className="w-3 h-3" /> {t('owner.roleBadge')}
                  </span>
                </div>
              </div>

              {/* Navigation Menu */}
              <nav className="flex flex-col gap-3">
                {/* Quản lý cửa hàng */}
                <Suspense fallback={<div className="h-20 animate-pulse bg-slate-100 rounded-xl" />}>
                  <OwnerManageNav setSidebarOpen={setSidebarOpen} lowStockCount={lowStockCount} />
                </Suspense>

                {/* Cài đặt tài khoản */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1.5">
                    {t('owner.section.accountSettings')}
                  </p>
                  {ACCOUNT_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isDanger = item.hash === '#danger';
                    const isSubscriptionPage = item.href === '/owner/account/subscription';
                    const isActive = isSubscriptionPage
                      ? pathname === '/owner/account/subscription'
                      : pathname === '/owner/account' && currentHash === item.hash;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={(event) => handleNavAccount(event, item.href, item.hash || '#profile')}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 group cursor-pointer
                          ${isActive
                            ? isDanger
                              ? 'bg-red-50 text-red-700 border border-red-200/80 shadow-2xs'
                              : 'bg-slate-900 text-white shadow-sm'
                            : isDanger
                            ? 'text-red-600 hover:bg-red-50 hover:text-red-700'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                          }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? (isDanger ? 'text-red-600' : 'text-white') : 'text-slate-400 group-hover:text-slate-600'}`} />
                          <span>{t(item.labelKey)}</span>
                        </div>
                        <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isActive ? 'translate-x-0' : 'opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0'}`} />
                      </Link>
                    );
                  })}
                </div>
              </nav>
            </div>

            {/* Footer / Language Tab & Logout */}
            <div className="px-5 py-3 border-t border-slate-100 shrink-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50/90 border border-slate-200/80">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="text-xs font-semibold text-slate-600 truncate">{t('lang.label')}</span>
                </div>
                <LanguageToggle variant="light" size="sm" showIcon={false} />
              </div>
              <Link
                href="/"
                className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100/70 transition-colors"
                onClick={() => setSidebarOpen(false)}
              >
                <Store className="w-4 h-4" />
                <span>{t('common.home')}</span>
              </Link>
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

      {/* Mobile Drawer Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 md:hidden"
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        <EntitlementProvider>
          {children}
        </EntitlementProvider>
      </main>

      <BackToTop variant="light" />
    </div>
  );
}
