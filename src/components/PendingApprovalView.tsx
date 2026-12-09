import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Ban, Clock, LogOut, MailCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { logoutAccount, resendVerificationEmail } from '../services/authService';
import { CaspianLogo } from './CaspianLogo';

export const PendingApprovalView: React.FC = () => {
  const { firebaseUser, staffProfile, refreshUserSession } = useAuth();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const status = staffProfile?.status || 'PENDING';
  const emailVerified = Boolean(firebaseUser?.emailVerified);

  const handleResend = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await resendVerificationEmail();
      setMessage('ایمیل تأیید مجدداً به آدرس شما ارسال شد.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'خطا در ارسال ایمیل تأیید.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    try {
      await refreshUserSession();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B12] text-white flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-lg w-full caspian-surface caspian-gold-ring rounded-3xl p-8 md:p-10 text-center space-y-6"
      >
        <div className="flex justify-center">
          <CaspianLogo size="lg" />
        </div>

        {status === 'SUSPENDED' ? (
          <>
            <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400">
              <Ban className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-red-300">حساب کاربری تعلیق شده است</h1>
            <p className="text-sm text-[#9AA4B2] leading-relaxed">
              دسترسی حساب شما ({staffProfile?.username}) توسط مدیریت کاسپین تعلیق شده است و امکان ورود به داشبورد کادر وجود ندارد.
            </p>
          </>
        ) : status === 'REJECTED' ? (
          <>
            <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-red-300">درخواست عضویت رد شده است</h1>
            <p className="text-sm text-[#9AA4B2] leading-relaxed">
              درخواست عضویت شما در سامانه کادر کاسپین توسط مدیریت تأیید نگردید.
            </p>
          </>
        ) : (
          <>
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F4C96B]/15 border border-[#F4C96B]/35 flex items-center justify-center text-[#F4C96B]">
              <Clock className="w-7 h-7" />
            </div>
            <div dir="ltr" className="font-mono-tabular text-xs text-[#F4C96B] space-y-1">
              <div>ACCOUNT CREATED SUCCESSFULLY.</div>
              <div>WAITING FOR MANAGEMENT APPROVAL.</div>
            </div>
            <h1 className="text-xl font-bold text-white">در انتظار تأیید مدیریت کاسپین</h1>
            <p className="text-sm text-[#9AA4B2] leading-relaxed">
              حساب کاربری <span className="text-white font-semibold">{staffProfile?.firstName} {staffProfile?.lastName}</span> با شناسه{' '}
              <span className="font-mono-tabular text-[#F4C96B]">{staffProfile?.staffCode || '—'}</span> در صف بررسی مدیریت قرار دارد. تا زمان تأیید مدیریت، دسترسی به پنل کادر مسدود است.
            </p>

            {!emailVerified && (
              <div className="rounded-2xl bg-[#287BFF]/10 border border-[#287BFF]/35 p-4 text-xs text-blue-200 space-y-3">
                <p className="leading-relaxed">
                  ایمیل شما ({firebaseUser?.email}) هنوز تأیید نشده است. لطفاً لینک ارسال‌شده به ایمیل خود را باز کرده و سپس دکمه بررسی مجدد را بزنید.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResend}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#287BFF] text-white font-semibold hover:brightness-110 transition"
                  >
                    <MailCheck className="w-3.5 h-3.5" />
                    <span>ارسال مجدد ایمیل تأیید</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRefresh}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 text-white hover:bg-white/15 transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>بررسی مجدد وضعیت</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {message && (
          <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3">
            {message}
          </div>
        )}

        <div className="pt-2 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={busy}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white transition"
          >
            <RefreshCw className="w-4 h-4" />
            <span>بروزرسانی وضعیت</span>
          </button>
          <button
            type="button"
            onClick={() => logoutAccount()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-semibold text-red-300 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج از حساب</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
