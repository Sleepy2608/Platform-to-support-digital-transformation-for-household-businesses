'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useRef } from 'react';
import {
  ArrowLeft, Mail, KeyRound, Lock, AlertCircle,
  CheckCircle2, Eye, EyeOff, ShieldCheck,
} from 'lucide-react';
import ScrollReveal from '../components/ScrollReveal';
import LanguageToggle from '../components/LanguageToggle';
import { useI18n } from '../lib/i18n';

type Step = 'email' | 'reset' | 'done';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { tx } = useI18n();
  const [step, setStep] = useState<Step>('email');

  // Step 1: email
  const [email, setEmail] = useState('');

  // Step 2: OTP + new passwords
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // ── Step 1: Request OTP ──────────────────────────────────────────────────────
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8080/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || tx('Không tìm thấy email', 'Email not found'));
      setStep('reset');
    } catch (err: unknown) {
      setError((err as Error).message || tx('Có lỗi xảy ra', 'An error occurred'));
    } finally {
      setLoading(false);
    }
  };

  // ── OTP inputs ───────────────────────────────────────────────────────────────
  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text.length === 6) {
      setOtp(text.split(''));
      inputRefs.current[5]?.focus();
    }
  };

  // ── Step 2: Reset password ───────────────────────────────────────────────────
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword !== confirmPassword) {
      setError(tx('Mật khẩu xác nhận không khớp', 'Confirmation password does not match'));
      return;
    }
    if (newPassword.length < 6) {
      setError(tx('Mật khẩu phải có ít nhất 6 ký tự', 'Password must be at least 6 characters'));
      return;
    }

    const otpCode = otp.join('');
    if (otpCode.length < 6) {
      setError(tx('Vui lòng nhập đầy đủ 6 chữ số OTP', 'Please enter all 6 OTP digits'));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('http://localhost:8080/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          otp: otpCode,
          newPassword,
          confirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || tx('Đặt lại mật khẩu thất bại', 'Password reset failed'));
      setStep('done');
      setTimeout(() => router.push('/login'), 2500);
    } catch (err: unknown) {
      setError(
        (err as Error).message ||
          tx('Mã OTP không hợp lệ hoặc đã hết hạn', 'Invalid or expired OTP code')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-white relative flex items-center justify-center p-4 overflow-hidden">
      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-20 pointer-events-none"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1614064641938-3bbee52942c7?q=80&w=2000&auto=format&fit=crop')`,
        }}
      />

      <Link
        href="/login"
        className="absolute top-6 left-6 z-20 flex items-center gap-2 text-zinc-400 hover:text-white bg-zinc-900/80 border border-zinc-700/80 px-4 py-2 rounded-xl backdrop-blur-md transition-all duration-200 hover:scale-105 active:scale-95 text-sm font-medium shadow-lg"
      >
        <ArrowLeft className="w-4 h-4" /> {tx('Quay lại đăng nhập', 'Back to Sign In')}
      </Link>

      <div className="absolute top-6 right-6 z-20">
        <LanguageToggle variant="dark" size="sm" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <ScrollReveal>
          <div className="bg-zinc-900/90 border border-zinc-700/80 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl">

            {/* ── Done State ── */}
            {step === 'done' && (
              <div className="text-center py-8 space-y-4">
                <div className="inline-flex p-4 bg-emerald-500/10 rounded-full border border-emerald-500/30">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                </div>
                <h1 className="text-2xl font-bold text-white">
                  {tx('Đặt lại thành công!', 'Password Reset Complete!')}
                </h1>
                <p className="text-zinc-400 text-sm">
                  {tx(
                    'Mật khẩu của bạn đã được cập nhật. Đang chuyển đến trang đăng nhập...',
                    'Your password has been updated. Redirecting to sign in...'
                  )}
                </p>
              </div>
            )}

            {/* ── Step 1: Email ── */}
            {step === 'email' && (
              <>
                <div className="text-center mb-8">
                  <div className="inline-flex p-3 bg-amber-500/10 rounded-2xl border border-amber-500/30 mb-4">
                    <KeyRound className="w-8 h-8 text-amber-400" />
                  </div>
                  <h1 className="text-2xl font-bold text-white">
                    {tx('Quên Mật Khẩu', 'Forgot Password')}
                  </h1>
                  <p className="text-zinc-400 text-sm mt-2">
                    {tx(
                      'Nhập email đã đăng ký. Chúng tôi sẽ gửi mã OTP để đặt lại mật khẩu.',
                      'Enter your registered email. We will send an OTP code to reset your password.'
                    )}
                  </p>
                </div>

                {error && (
                  <div className="mb-5 p-3.5 bg-red-950/60 border border-red-800/80 text-red-200 rounded-xl text-xs sm:text-sm flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleRequestOtp} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-2">
                      {tx('Địa chỉ Email', 'Email Address')}
                    </label>
                    <div className="relative">
                      <Mail className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        id="forgot-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@example.com"
                        required
                        className="w-full bg-zinc-800/80 border border-zinc-700 rounded-xl py-3 pl-11 pr-4 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-all"
                      />
                    </div>
                  </div>

                  <button
                    id="forgot-submit"
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 bg-amber-500 text-zinc-950 font-bold rounded-xl hover:bg-amber-400 active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-all duration-200 shadow-xl flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Mail className="w-4 h-4" />
                    {loading ? tx('Đang gửi OTP...', 'Sending OTP...') : tx('Gửi mã OTP', 'Send OTP Code')}
                  </button>
                </form>

                <div className="text-center mt-6 pt-6 border-t border-zinc-800 text-xs text-zinc-400">
                  {tx('Nhớ mật khẩu rồi?', 'Remember your password?')}{' '}
                  <Link href="/login" className="text-white font-semibold hover:underline">
                    {tx('Đăng nhập', 'Sign In')}
                  </Link>
                </div>
              </>
            )}

            {/* ── Step 2: OTP + New Password ── */}
            {step === 'reset' && (
              <>
                <div className="text-center mb-8">
                  <div className="inline-flex p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/30 mb-4">
                    <ShieldCheck className="w-8 h-8 text-indigo-400" />
                  </div>
                  <h1 className="text-2xl font-bold text-white">
                    {tx('Đặt Lại Mật Khẩu', 'Reset Password')}
                  </h1>
                  <p className="text-zinc-400 text-sm mt-2">
                    {tx('Nhập mã OTP đã gửi đến', 'Enter the OTP code sent to')}{' '}
                    <span className="text-white">{email}</span>{' '}
                    {tx('và mật khẩu mới.', 'and your new password.')}
                  </p>
                </div>

                {error && (
                  <div className="mb-5 p-3.5 bg-red-950/60 border border-red-800/80 text-red-200 rounded-xl text-xs sm:text-sm flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleResetPassword} className="space-y-5">
                  {/* OTP */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-3 text-center">
                      {tx('Mã OTP (6 chữ số)', 'OTP Code (6 digits)')}
                    </label>
                    <div className="flex gap-2 justify-center" onPaste={handlePaste}>
                      {otp.map((digit, i) => (
                        <input
                          key={i}
                          ref={(el) => { inputRefs.current[i] = el; }}
                          id={`reset-otp-${i}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          aria-label={tx(`Chữ số OTP thứ ${i + 1}`, `OTP digit ${i + 1}`)}
                          onChange={(e) => handleOtpChange(i, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(i, e)}
                          className="w-11 h-13 text-center text-lg font-bold bg-zinc-800/80 border border-zinc-700 rounded-xl text-white focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
                        />
                      ))}
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-2">
                      {tx('Mật khẩu mới', 'New Password')}
                    </label>
                    <div className="relative">
                      <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        id="reset-new-password"
                        type={showNew ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={tx('Tối thiểu 6 ký tự', 'At least 6 characters')}
                        required
                        className="w-full bg-zinc-800/80 border border-zinc-700 rounded-xl py-3 pl-11 pr-10 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew(!showNew)}
                        aria-label={showNew ? tx('Ẩn mật khẩu mới', 'Hide new password') : tx('Hiện mật khẩu mới', 'Show new password')}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                      >
                        {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-2">
                      {tx('Xác nhận mật khẩu', 'Confirm Password')}
                    </label>
                    <div className="relative">
                      <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                      <input
                        id="reset-confirm-password"
                        type={showConfirm ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={tx('Nhập lại mật khẩu', 'Re-enter password')}
                        required
                        className="w-full bg-zinc-800/80 border border-zinc-700 rounded-xl py-3 pl-11 pr-10 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm(!showConfirm)}
                        aria-label={showConfirm ? tx('Ẩn mật khẩu xác nhận', 'Hide confirmation password') : tx('Hiện mật khẩu xác nhận', 'Show confirmation password')}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                      >
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    id="reset-submit"
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-500 active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-all duration-200 shadow-xl flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {loading ? tx('Đang đặt lại...', 'Resetting...') : tx('Đặt lại mật khẩu', 'Reset Password')}
                  </button>

                  <button
                    type="button"
                    onClick={() => { setStep('email'); setError(''); setOtp(['','','','','','']); }}
                    className="w-full text-xs text-zinc-500 hover:text-zinc-300 transition-colors py-2"
                  >
                    ← {tx('Sử dụng email khác', 'Use a different email')}
                  </button>
                </form>
              </>
            )}

          </div>
        </ScrollReveal>
      </div>
    </main>
  );
}
