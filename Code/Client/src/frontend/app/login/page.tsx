'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Store, ArrowLeft, LogIn, Lock, User, AlertCircle, Eye, EyeOff } from 'lucide-react';
import ScrollReveal from '../components/ScrollReveal';
import LanguageToggle from '../components/LanguageToggle';
import { localizeSystemErrorMessage, useI18n } from '../lib/i18n';
import { saveAuthData } from '../lib/apiClient';
import { getLoginRedirectPath, type AppRole } from '../lib/roles';

export default function LoginPage() {
  const router = useRouter();
  const { locale, tx } = useI18n();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError(tx('Vui lòng nhập tên đăng nhập và mật khẩu', 'Please enter your username and password'));
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://localhost:8080/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const resData = await response.json();

      if (!response.ok) {
        throw new Error(
          resData.message
            ? localizeSystemErrorMessage(resData.message, locale)
            : tx('Đăng nhập không thành công', 'Sign in failed'),
        );
      }

      if (resData.success && resData.data) {
        const {
          accessToken,
          refreshToken,
          userId,
          username: resUser,
          fullName,
          email,
          roles,
          businessId,
          avatarUrl,
        } = resData.data;

        const rolesArr: AppRole[] = Array.isArray(roles) ? roles as AppRole[] : [];

        // ADMIN thì bắt buộc qua /admin/login
        if (rolesArr.includes('ADMIN')) {
          setError(
            tx(
              'Tài khoản admin đăng nhập tại trang đăng nhập cho admin',
              'Admin accounts must sign in through the Admin login page'
            )
          );
          setLoading(false);
          return;
        }

        // Cho phép MANAGER, BUSINESS_OWNER, và EMPLOYEE
        const hasValidRole =
          rolesArr.includes('MANAGER') ||
          rolesArr.includes('BUSINESS_OWNER') ||
          rolesArr.includes('EMPLOYEE');

        if (!hasValidRole) {
          setError(
            tx(
              'Tài khoản không có quyền truy cập cổng này.',
              'This account does not have permission to access this portal.'
            )
          );
          setLoading(false);
          return;
        }

        // Persist the session.
        saveAuthData({
          accessToken,
          refreshToken,
          userId,
          username: resUser,
          fullName,
          email,
          roles: rolesArr,
          businessId,
          avatarUrl,
        });
        sessionStorage.removeItem('isRegisteringOnboarding');

        const redirectPath = getLoginRedirectPath(rolesArr, businessId);
        router.push(redirectPath);
      } else {
        throw new Error(tx('Dữ liệu phản hồi không hợp lệ', 'Invalid response data'));
      }
    } catch (err: unknown) {
      setError(
        (err as Error).message ||
          tx('Có lỗi xảy ra, vui lòng thử lại sau', 'An error occurred. Please try again later.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-white relative flex items-center justify-center p-4 overflow-hidden">
      {/* Background */}
      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-30 pointer-events-none scale-105"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=2000&auto=format&fit=crop')`,
        }}
      />

      {/* Back button */}
      <Link
        href="/"
        className="absolute top-6 left-6 z-20 flex items-center gap-2 text-zinc-400 hover:text-white bg-zinc-900/80 border border-zinc-700/80 px-4 py-2 rounded-xl backdrop-blur-md transition-all duration-200 hover:scale-105 active:scale-95 text-sm font-medium shadow-lg"
      >
        <ArrowLeft className="w-4 h-4" /> {tx('Quay lại trang chủ', 'Back to Home')}
      </Link>

      {/* Language toggle */}
      <div className="absolute top-6 right-6 z-20">
        <LanguageToggle variant="dark" size="sm" />
      </div>

      {/* Login Form */}
      <div className="relative z-10 w-full max-w-md">
        <ScrollReveal>
          <div className="bg-zinc-900/90 border border-zinc-700/80 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl">
            {/* Header */}
            <div className="text-center mb-6">
              <div className="inline-flex p-3 bg-white/10 rounded-2xl border border-zinc-600 mb-4 shadow-inner">
                <Store className="w-8 h-8 text-white" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">
                {tx('Đăng Nhập', 'Sign In')}
              </h1>
              <p className="text-zinc-400 text-sm mt-2">
                {tx(
                  'Hệ thống Quản lý & AI Kế toán HBDT.DIGITAL',
                  'HBDT.DIGITAL Management & AI Accounting Platform'
                )}
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 bg-red-950/60 border border-red-800/80 text-red-200 rounded-xl text-xs sm:text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              {/* Username */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-2">
                  {tx('Tên đăng nhập', 'Username')}
                </label>
                <div className="relative">
                  <User className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={tx('Nhập tên đăng nhập', 'Enter username')}
                    className="w-full bg-zinc-800/80 border border-zinc-700 rounded-xl py-3 pl-11 pr-4 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-all"
                    required
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
                    {tx('Mật khẩu', 'Password')}
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-zinc-400 hover:text-white transition-colors"
                  >
                    {tx('Quên mật khẩu?', 'Forgot password?')}
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-zinc-800/80 border border-zinc-700 rounded-xl py-3 pl-11 pr-11 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-all"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? tx('Ẩn mật khẩu', 'Hide password') : tx('Hiện mật khẩu', 'Show password')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                id="login-submit"
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-white text-zinc-950 font-bold rounded-xl hover:bg-zinc-200 active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-all duration-200 shadow-xl flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                <LogIn className="w-4 h-4" />
                {loading ? tx('Đang xác thực...', 'Signing in...') : tx('Đăng nhập hệ thống', 'Sign In')}
              </button>
            </form>

            {/* Footer */}
            <div className="text-center mt-6 pt-6 border-t border-zinc-800 text-xs text-zinc-400">
              {tx('Chưa có tài khoản?', "Don't have an account?")}{' '}
              <Link href="/register" className="text-white font-semibold hover:underline">
                {tx('Đăng ký dùng thử', 'Start Free Trial')}
              </Link>
              <br />
              {tx('Bạn là Admin?', 'Are you an Admin?')}{' '}
              <Link href="/admin/login" className="text-white font-semibold hover:underline">
                {tx('Đăng nhập bằng Admin', 'Sign in as Admin')}
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </main>
  );
}
