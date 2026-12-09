import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  loginWithEmailOrUsername,
  loginWithGoogle,
  registerStaffAccount,
  requestPasswordReset,
} from '../services/authService';
import { CaspianLogo } from './CaspianLogo';

type AuthView = 'landing' | 'login' | 'register' | 'recovery' | 'registered_success';

const SYSTEM_BOOT_MESSAGES = [
  'INITIALIZING CASPIAN SECURITY SYSTEM...',
  'ESTABLISHING SECURE CONNECTION...',
  'CONNECTION ESTABLISHED.',
  'SYSTEM ONLINE.',
  'AUTHENTICATION REQUIRED.',
];

export const AuthExperience: React.FC = () => {
  const [view, setView] = useState<AuthView>('landing');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [visibleLineCount, setVisibleLineCount] = useState(1);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Register state
  const [regForm, setRegForm] = useState({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    teamspeakUsername: '',
    discordUsername: '',
    invitationCode: '',
  });
  const [showRegPass, setShowRegPass] = useState(false);

  // Recovery state
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoverySent, setRecoverySent] = useState(false);

  // Feedback
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visibleLineCount >= SYSTEM_BOOT_MESSAGES.length) return;
    const timer = window.setTimeout(() => {
      setVisibleLineCount((c) => Math.min(SYSTEM_BOOT_MESSAGES.length, c + 1));
    }, 340);
    return () => window.clearTimeout(timer);
  }, [visibleLineCount]);

  const switchView = (next: AuthView, dir: 1 | -1 = 1) => {
    setErrorMsg(null);
    setRecoverySent(false);
    setDirection(dir);
    setView(next);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      await loginWithEmailOrUsername({ identifier, password, rememberMe });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ورود به حساب.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await loginWithGoogle(rememberMe);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ورود با گوگل ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      await registerStaffAccount(regForm);
      switchView('registered_success', 1);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ایجاد حساب کاربری.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      await requestPasswordReset(recoveryEmail);
      setRecoverySent(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال لینک بازیابی.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#070B12] text-white overflow-hidden flex flex-col justify-between">
      {/* Atmospheric Obsidian Command Backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <img
          src="/src/assets/images/caspian_command_backdrop_1796835085823.jpg"
          alt="Caspian Command Backdrop"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070B12]/90 via-[#070B12]/80 to-[#070B12]" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 25%, rgba(244, 201, 107, 0.10) 0%, rgba(40, 123, 255, 0.06) 40%, transparent 72%)',
          }}
        />
      </div>

      {/* Top Minimal Brand Strip */}
      <header className="relative z-10 max-w-7xl w-full mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CaspianLogo size="sm" />
          <span className="font-display-en text-sm font-semibold tracking-wider text-white whitespace-nowrap">
            CASPIAN ACTIVITY TIME
          </span>
        </div>
        <div className="text-xs text-[#9AA4B2] font-mono-tabular whitespace-nowrap">
          CASPIAN ROLEPLAY · ASIA/TEHRAN
        </div>
      </header>

      {/* Main 3D Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 perspective-1600">
        <div className="w-full max-w-2xl preserve-3d">
          <AnimatePresence mode="wait" custom={direction}>
            {view === 'landing' && (
              <motion.section
                key="landing"
                initial={{ opacity: 0, scale: 0.92, rotateX: 8 }}
                animate={{ opacity: 1, scale: 1, rotateX: 0 }}
                exit={{ opacity: 0, rotateY: -90 * direction, scale: 0.84 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="caspian-surface caspian-gold-ring rounded-3xl p-8 md:p-12 text-center space-y-8 relative overflow-hidden"
              >
                <div className="flex flex-col items-center gap-5">
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    className="relative"
                  >
                    <div className="absolute -inset-4 rounded-full bg-[#F4C96B]/12 blur-2xl" />
                    <CaspianLogo size="xl" className="relative shadow-2xl" />
                  </motion.div>

                  {/* Animated System Messages */}
                  <div
                    dir="ltr"
                    className="w-full max-w-md mx-auto rounded-xl bg-[#070B12]/90 border border-white/10 px-4 py-3 text-left font-mono-tabular text-[11px] leading-relaxed space-y-1"
                  >
                    {SYSTEM_BOOT_MESSAGES.slice(0, visibleLineCount).map((line, idx) => {
                      const isLast = idx === SYSTEM_BOOT_MESSAGES.length - 1;
                      const isOnline = line === 'SYSTEM ONLINE.' || line === 'CONNECTION ESTABLISHED.';
                      return (
                        <motion.div
                          key={line}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.25 }}
                          className={
                            isLast
                              ? 'text-[#F4C96B] font-semibold'
                              : isOnline
                                ? 'text-[#287BFF]'
                                : 'text-[#9AA4B2]'
                          }
                        >
                          {line}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <h1
                    dir="ltr"
                    className="font-display-en text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-white text-balance"
                  >
                    WELCOME TO CASPIAN ACTIVITY TIME
                  </h1>
                  <p className="text-base sm:text-lg text-[#F4C96B] font-medium">
                    به سامانه مدیریت فعالیت کاسپین خوش آمدید.
                  </p>
                  <p dir="ltr" className="font-display-en text-xs tracking-[0.22em] text-[#9AA4B2]">
                    MANAGE YOUR TIME. PROVE YOUR ACTIVITY.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => switchView('login', 1)}
                    className="w-full sm:w-auto min-w-[200px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm hover:brightness-110 active:scale-[0.98] transition shadow-[0_12px_30px_-10px_rgba(244,201,107,0.6)] whitespace-nowrap"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>ورود به حساب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchView('register', -1)}
                    className="w-full sm:w-auto min-w-[200px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#0B1220] border border-[#287BFF]/45 text-white font-semibold text-sm hover:border-[#F4C96B]/60 hover:bg-[#111C32] active:scale-[0.98] transition whitespace-nowrap"
                  >
                    <UserPlus className="w-4 h-4 text-[#287BFF]" />
                    <span>ایجاد حساب جدید</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-white/10">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleLogin}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#9AA4B2] hover:text-white transition"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#F4C96B]" />
                    <span>ورود سریع و ایمن با حساب Google</span>
                  </button>
                  {errorMsg && (
                    <p className="mt-3 text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-lg px-3 py-2">
                      {errorMsg}
                    </p>
                  )}
                </div>
              </motion.section>
            )}

            {view === 'login' && (
              <motion.section
                key="login"
                initial={{
                  opacity: 0,
                  rotateY: -360,
                  scale: 0.7,
                  z: -280,
                }}
                animate={{
                  opacity: 1,
                  rotateY: 0,
                  scale: 1,
                  z: 0,
                }}
                exit={{
                  opacity: 0,
                  rotateY: 180,
                  scale: 0.82,
                }}
                transition={{
                  duration: 1.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="caspian-surface caspian-gold-ring rounded-3xl p-7 md:p-10 max-w-md mx-auto relative overflow-hidden"
              >
                {/* Subtle golden rim glow */}
                <div className="pointer-events-none absolute -top-24 inset-x-10 h-32 bg-[#F4C96B]/15 blur-3xl rounded-full" />

                <div className="relative space-y-6">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => switchView('landing', -1)}
                      className="inline-flex items-center gap-1.5 text-xs text-[#9AA4B2] hover:text-[#F4C96B] transition"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>بازگشت</span>
                    </button>
                    <CaspianLogo size="sm" />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-white">ورود به سامانه کاسپین</h2>
                    <p className="text-xs text-[#9AA4B2] mt-1">
                      برای دسترسی به داشبورد کادر، مشخصات خود را وارد کنید.
                    </p>
                  </div>

                  {errorMsg && (
                    <div className="text-xs text-red-200 bg-red-500/10 border border-red-500/30 rounded-xl p-3.5 leading-relaxed space-y-2.5">
                      <p>{errorMsg}</p>
                      {errorMsg.includes('کنسول Firebase') && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={loading}
                            onClick={handleGoogleLogin}
                            className="px-3 py-1.5 rounded-lg bg-[#F4C96B] text-[#070B12] font-bold text-[11px] hover:brightness-110 transition"
                          >
                            ورود فوری با حساب Google
                          </button>
                          <a
                            href="https://console.firebase.google.com/project/pragmatic-ratio-909p9/authentication/providers"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-medium text-[11px] transition"
                          >
                            باز کردن Sign-in method در Firebase Console
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#9AA4B2]">
                        نام کاربری یا ایمیل
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#9AA4B2] absolute right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          dir="ltr"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="username or email@caspianrp.ir"
                          className="w-full rounded-xl bg-[#070B12]/90 border border-white/10 pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#F4C96B]/70 transition"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#9AA4B2]">رمز عبور</label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#9AA4B2] absolute right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showLoginPass ? 'text' : 'password'}
                          required
                          dir="ltr"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl bg-[#070B12]/90 border border-white/10 pr-10 pl-10 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#F4C96B]/70 transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPass((v) => !v)}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA4B2] hover:text-white"
                        >
                          {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-[#9AA4B2] hover:text-white">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="rounded border-white/20 bg-[#070B12] text-[#F4C96B] focus:ring-[#F4C96B]"
                        />
                        <span>مرا به خاطر بسپار</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => switchView('recovery', 1)}
                        className="text-[#287BFF] hover:text-[#F4C96B] transition"
                      >
                        فراموشی رمز عبور؟
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm hover:brightness-110 disabled:opacity-60 transition shadow-[0_10px_28px_-12px_rgba(244,201,107,0.7)]"
                    >
                      {loading ? 'در حال احراز هویت...' : 'ورود به حساب'}
                    </button>
                  </form>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-white/10" />
                    <span className="mx-3 text-[11px] text-[#9AA4B2]">یا ورود با</span>
                    <div className="flex-grow border-t border-white/10" />
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleLogin}
                    className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white transition"
                  >
                    ورود با حساب گوگل (Google OAuth)
                  </button>

                  <div className="text-center text-xs text-[#9AA4B2]">
                    حساب کاربری ندارید؟{' '}
                    <button
                      type="button"
                      onClick={() => switchView('register', -1)}
                      className="text-[#F4C96B] hover:underline font-medium"
                    >
                      ایجاد حساب جدید
                    </button>
                  </div>
                </div>
              </motion.section>
            )}

            {view === 'register' && (
              <motion.section
                key="register"
                initial={{
                  opacity: 0,
                  rotateY: 180,
                  rotateX: 8,
                  scale: 0.85,
                }}
                animate={{
                  opacity: 1,
                  rotateY: 0,
                  rotateX: 0,
                  scale: 1,
                }}
                exit={{
                  opacity: 0,
                  rotateY: -180,
                  scale: 0.84,
                }}
                transition={{
                  duration: 0.95,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="caspian-surface caspian-gold-ring rounded-3xl p-7 md:p-9 relative overflow-hidden"
              >
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => switchView('landing', 1)}
                      className="inline-flex items-center gap-1.5 text-xs text-[#9AA4B2] hover:text-[#F4C96B] transition"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>بازگشت</span>
                    </button>
                    <CaspianLogo size="sm" />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-white">ثبت‌نام عضو جدید کادر کاسپین</h2>
                    <p className="text-xs text-[#9AA4B2] mt-1">
                      تمام حساب‌های جدید پس از ثبت‌نام نیازمند تأیید مدیریت خواهند بود.
                    </p>
                  </div>

                  {errorMsg && (
                    <div className="text-xs text-red-200 bg-red-500/10 border border-red-500/30 rounded-xl p-3.5 leading-relaxed space-y-2.5">
                      <p>{errorMsg}</p>
                      {errorMsg.includes('Firebase Console') && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={loading}
                            onClick={handleGoogleLogin}
                            className="px-3 py-1.5 rounded-lg bg-[#F4C96B] text-[#070B12] font-bold text-[11px] hover:brightness-110 transition"
                          >
                            ورود / ثبت‌نام با Google
                          </button>
                          <a
                            href="https://console.firebase.google.com/project/pragmatic-ratio-909p9/authentication/providers"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-medium text-[11px] transition"
                          >
                            فعال‌سازی در Firebase Console
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleRegisterSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[
                      {
                        key: 'firstName',
                        label: 'نام',
                        placeholder: 'مثلاً علی',
                        dir: 'rtl',
                        required: true,
                      },
                      {
                        key: 'lastName',
                        label: 'نام خانوادگی',
                        placeholder: 'مثلاً رضایی',
                        dir: 'rtl',
                        required: true,
                      },
                      {
                        key: 'username',
                        label: 'نام کاربری (انگلیسی)',
                        placeholder: 'ali_rezaei',
                        dir: 'ltr',
                        required: true,
                      },
                      {
                        key: 'email',
                        label: 'ایمیل',
                        placeholder: 'ali@example.com',
                        dir: 'ltr',
                        type: 'email',
                        required: true,
                      },
                      {
                        key: 'teamspeakUsername',
                        label: 'نام کاربری TeamSpeak',
                        placeholder: 'TS Identity / Nickname',
                        dir: 'ltr',
                        required: false,
                      },
                      {
                        key: 'discordUsername',
                        label: 'نام کاربری Discord',
                        placeholder: 'username#0000',
                        dir: 'ltr',
                        required: false,
                      },
                    ].map((field, index) => (
                      <motion.div
                        key={field.key}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15 + index * 0.05, duration: 0.3 }}
                        className="space-y-1"
                      >
                        <label className="block text-xs text-[#9AA4B2]">{field.label}</label>
                        <input
                          type={field.type || 'text'}
                          required={field.required}
                          dir={field.dir}
                          value={regForm[field.key as keyof typeof regForm]}
                          onChange={(e) =>
                            setRegForm((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          placeholder={field.placeholder}
                          className="w-full rounded-xl bg-[#070B12]/90 border border-white/10 px-3.5 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#F4C96B]/70 transition"
                        />
                      </motion.div>
                    ))}

                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.45, duration: 0.3 }}
                      className="space-y-1"
                    >
                      <label className="block text-xs text-[#9AA4B2]">رمز عبور (حداقل ۸ کاراکتر)</label>
                      <div className="relative">
                        <input
                          type={showRegPass ? 'text' : 'password'}
                          required
                          dir="ltr"
                          value={regForm.password}
                          onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                          placeholder="••••••••"
                          className="w-full rounded-xl bg-[#070B12]/90 border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]/70 transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPass((v) => !v)}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA4B2] hover:text-white"
                        >
                          {showRegPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5, duration: 0.3 }}
                      className="space-y-1"
                    >
                      <label className="block text-xs text-[#9AA4B2]">تکرار رمز عبور</label>
                      <input
                        type={showRegPass ? 'text' : 'password'}
                        required
                        dir="ltr"
                        value={regForm.confirmPassword}
                        onChange={(e) =>
                          setRegForm((p) => ({ ...p, confirmPassword: e.target.value }))
                        }
                        placeholder="••••••••"
                        className="w-full rounded-xl bg-[#070B12]/90 border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]/70 transition"
                      />
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.55, duration: 0.3 }}
                      className="sm:col-span-2 space-y-1"
                    >
                      <label className="block text-xs text-[#9AA4B2]">کد دعوت (Invitation Code)</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={regForm.invitationCode}
                        onChange={(e) =>
                          setRegForm((p) => ({ ...p, invitationCode: e.target.value }))
                        }
                        placeholder="CASPIAN-2026 (در صورت الزام مدیریت)"
                        className="w-full rounded-xl bg-[#070B12]/90 border border-white/10 px-3.5 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#287BFF]/70 transition"
                      />
                    </motion.div>

                    <div className="sm:col-span-2 pt-2 space-y-3">
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm hover:brightness-110 disabled:opacity-60 transition shadow-[0_10px_28px_-12px_rgba(244,201,107,0.65)]"
                      >
                        {loading ? 'در حال ثبت اطلاعات...' : 'ثبت درخواست عضویت'}
                      </button>

                      <div className="text-center text-xs text-[#9AA4B2]">
                        قبلاً ثبت‌نام کرده‌اید؟{' '}
                        <button
                          type="button"
                          onClick={() => switchView('login', 1)}
                          className="text-[#287BFF] hover:text-[#F4C96B] font-medium"
                        >
                          ورود به حساب
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </motion.section>
            )}

            {view === 'recovery' && (
              <motion.section
                key="recovery"
                initial={{ opacity: 0, rotateY: 180, scale: 0.86 }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                exit={{ opacity: 0, rotateY: -180, scale: 0.86 }}
                transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                className="caspian-surface caspian-gold-ring rounded-3xl p-7 md:p-10 max-w-md mx-auto space-y-6"
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => switchView('login', -1)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#9AA4B2] hover:text-[#F4C96B] transition"
                  >
                    <ArrowRight className="w-4 h-4" />
                    <span>بازگشت به ورود</span>
                  </button>
                  <KeyRound className="w-5 h-5 text-[#F4C96B]" />
                </div>

                <div>
                  <h2 className="text-xl font-bold text-white">بازیابی رمز عبور</h2>
                  <p className="text-xs text-[#9AA4B2] mt-1">
                    ایمیل ثبت‌شده خود را وارد کنید تا لینک بازنشانی رمز ارسال شود.
                  </p>
                </div>

                {errorMsg && (
                  <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                    {errorMsg}
                  </div>
                )}

                {recoverySent ? (
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-xs text-emerald-300 space-y-2">
                    <div className="font-bold">لینک بازیابی ارسال شد</div>
                    <p>لطفاً صندوق ایمیل و پوشه Spam خود را بررسی نمایید.</p>
                  </div>
                ) : (
                  <form onSubmit={handleRecoverySubmit} className="space-y-4">
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={recoveryEmail}
                      onChange={(e) => setRecoveryEmail(e.target.value)}
                      placeholder="staff@caspianrp.ir"
                      className="w-full rounded-xl bg-[#070B12]/90 border border-white/10 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#F4C96B]/70"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 rounded-xl bg-[#287BFF] text-white font-semibold text-sm hover:brightness-110 transition"
                    >
                      {loading ? 'در حال ارسال...' : 'ارسال لینک بازیابی'}
                    </button>
                  </form>
                )}
              </motion.section>
            )}

            {view === 'registered_success' && (
              <motion.section
                key="registered_success"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6 }}
                className="caspian-surface caspian-gold-ring rounded-3xl p-8 md:p-10 max-w-md mx-auto text-center space-y-5"
              >
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F4C96B]/15 border border-[#F4C96B]/40 flex items-center justify-center text-[#F4C96B]">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div dir="ltr" className="font-mono-tabular text-xs text-[#F4C96B] space-y-1">
                  <div>ACCOUNT CREATED SUCCESSFULLY.</div>
                  <div>WAITING FOR MANAGEMENT APPROVAL.</div>
                </div>
                <p className="text-sm text-[#9AA4B2] leading-relaxed">
                  حساب شما با وضعیت «در انتظار تأیید مدیریت» ایجاد شد. پس از تأیید ایمیل و بررسی توسط مدیریت ارشد کاسپین، دسترسی شما فعال خواهد شد.
                </p>
                <button
                  type="button"
                  onClick={() => switchView('login', 1)}
                  className="px-6 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm hover:brightness-110 transition"
                >
                  بازگشت به صفحه ورود
                </button>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      <footer className="relative z-10 max-w-7xl w-full mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#9AA4B2]">
        <span>© {new Date().getFullYear()} CASPIAN ROLEPLAY · تمامی حقوق محفوظ است.</span>
        <span dir="ltr" className="font-display-en tracking-wider text-[11px]">
          CASPIAN ACTIVITY TIME
        </span>
      </footer>
    </div>
  );
};
