import React, { useState } from 'react';
import { Bell, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Save, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import { linkOrUpdatePassword, requestPasswordReset } from '../../services/authService';
import { updateNotificationPreferences, updateOwnProfile } from '../../services/caspianService';
import { formatMinutesToHoursText, formatTehranDateTime } from '../../utils/tehranDate';
import { AccountStatusText, StaffAvatar } from '../../components/CaspianUI';

export const MyProfileView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, privateInfo, currentRole, isFounder } = useAuth();
  const [firstName, setFirstName] = useState(staffProfile?.firstName || '');
  const [lastName, setLastName] = useState(staffProfile?.lastName || '');
  const [ts, setTs] = useState(staffProfile?.teamspeakUsername || '');
  const [dc, setDc] = useState(staffProfile?.discordUsername || '');
  const [photoURL, setPhotoURL] = useState(staffProfile?.photoURL || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (!staffProfile) return null;
  const dept = data.departments.find((d) => d.id === staffProfile.departmentId);
  const regDate = formatTehranDateTime(staffProfile.createdAt);
  const lastLogin = formatTehranDateTime(staffProfile.lastLoginAt);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await updateOwnProfile({
        user: staffProfile,
        firstName,
        lastName,
        teamspeakUsername: ts,
        discordUsername: dc,
        photoURL,
      });
      setMsg('اطلاعات پروفایل با موفقیت بروزرسانی شد.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'خطا در ذخیره پروفایل.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="text-xl font-bold text-white">پروفایل کاربری کادر</h1>

      <div className="caspian-surface rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <StaffAvatar
          photoURL={staffProfile.photoURL}
          name={`${staffProfile.firstName} ${staffProfile.lastName}`}
          isFounder={isFounder}
          size="lg"
        />
        <div className="space-y-1.5 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold text-white">
              {staffProfile.firstName} {staffProfile.lastName}
            </h2>
            <span className="font-mono-tabular text-xs text-[#F4C96B]">{staffProfile.staffCode}</span>
            <AccountStatusText status={staffProfile.status} />
          </div>
          <div className="text-xs text-[#9AA4B2] flex flex-wrap gap-x-4 gap-y-1">
            <span>نام کاربری: {staffProfile.username}</span>
            <span>ایمیل: {privateInfo?.email || '—'}</span>
            <span>رنک: {currentRole?.nameFa || staffProfile.rankId}</span>
            <span>دپارتمان: {dept?.nameFa || 'عمومی'}</span>
          </div>
          <div className="text-[11px] text-[#9AA4B2] font-mono-tabular flex flex-wrap gap-x-4 gap-y-1 pt-1">
            <span>تاریخ ثبت‌نام: {regDate.jalali}</span>
            <span>آخرین ورود: {lastLogin.jalali} {lastLogin.time}</span>
            <span className="text-emerald-400">
              مجموع ساعات تأییدشده: {formatMinutesToHoursText(staffProfile.totalApprovedMinutes)}
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="caspian-surface rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <User className="w-4 h-4 text-[#F4C96B]" />
          <span>ویرایش مشخصات فردی و ارتباطی</span>
        </h3>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{msg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">نام</label>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">نام خانوادگی</label>
            <input
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">نام کاربری TeamSpeak</label>
            <input
              type="text"
              dir="ltr"
              value={ts}
              onChange={(e) => setTs(e.target.value)}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">نام کاربری Discord</label>
            <input
              type="text"
              dir="ltr"
              value={dc}
              onChange={(e) => setDc(e.target.value)}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs text-[#9AA4B2]">آدرس تصویر پروفایل (HTTPS URL)</label>
            <input
              type="url"
              dir="ltr"
              value={photoURL}
              onChange={(e) => setPhotoURL(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 transition"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</span>
        </button>
      </form>
    </div>
  );
};

export const AccountSettingsView: React.FC = () => {
  const { firebaseUser, privateInfo, staffProfile, refreshUserSession } = useAuth();
  const [prefs, setPrefs] = useState({
    notifyActivityWarnings: privateInfo?.notifyActivityWarnings ?? true,
    notifyMeetings: privateInfo?.notifyMeetings ?? true,
    notifyChat: privateInfo?.notifyChat ?? true,
    notifyAnnouncements: privateInfo?.notifyAnnouncements ?? true,
    notifyDesktop: privateInfo?.notifyDesktop ?? true,
    notifyEmail: privateInfo?.notifyEmail ?? true,
  });
  const [desktopPerm, setDesktopPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const hasPasswordLinked = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'password'),
  );

  const handleSavePrefs = async () => {
    if (!firebaseUser) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      await updateNotificationPreferences({
        uid: firebaseUser.uid,
        email: firebaseUser.email || privateInfo?.email || '',
        ...prefs,
      });
      if (prefs.notifyDesktop && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        setDesktopPerm(perm);
      }
      setStatusMsg({ type: 'success', text: 'تنظیمات اعلان‌ها (ویندوز و ایمیل) با موفقیت ذخیره شد.' });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات اعلان.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLinkPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    setStatusMsg(null);
    try {
      const outcome = await linkOrUpdatePassword(newPassword, confirmPassword);
      await refreshUserSession();
      setNewPassword('');
      setConfirmPassword('');
      setStatusMsg({
        type: 'success',
        text:
          outcome === 'linked'
            ? `رمز عبور با موفقیت روی حساب شما تنظیم شد. اکنون می‌توانید با ایمیل (${firebaseUser?.email}) یا نام کاربری (${staffProfile?.username}) نیز وارد شوید.`
            : 'رمز عبور حساب شما با موفقیت بروزرسانی شد.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'خطا در ثبت رمز عبور.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!firebaseUser?.email) return;
    setStatusMsg(null);
    try {
      await requestPasswordReset(firebaseUser.email);
      setStatusMsg({
        type: 'success',
        text: 'ایمیل بازنشانی رمز عبور به آدرس ایمیل شما ارسال شد.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'خطا در ارسال ایمیل.',
      });
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-xl font-bold text-white">تنظیمات حساب و اعلان‌ها</h1>

      {statusMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
            statusMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="caspian-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#F4C96B]" />
            <span>ترجیحات دریافت اعلان‌ها (ویندوز، ایمیل و سامانه)</span>
          </h2>
          <span className="text-[11px] text-[#9AA4B2]">
            وضعیت مرورگر ویندوز:{' '}
            <strong className={desktopPerm === 'granted' ? 'text-emerald-400' : 'text-[#F4C96B]'}>
              {desktopPerm === 'granted' ? 'فعال' : desktopPerm === 'denied' ? 'مسدود' : 'نیاز به تأیید'}
            </strong>
          </span>
        </div>

        <div className="space-y-3 text-xs">
          {[
            { key: 'notifyDesktop', label: 'نمایش فوری اعلان‌ها روی دسکتاپ ویندوز (Windows Notification)' },
            { key: 'notifyEmail', label: `ارسال خودکار اعلان‌های مهم به ایمیل (${privateInfo?.email || firebaseUser?.email || ''})` },
            { key: 'notifyActivityWarnings', label: 'هشدارهای روزانه تکمیل فعالیت (حداقل ۳ ساعت)' },
            { key: 'notifyMeetings', label: 'اعلان جلسات جدید و یادآوری‌های پیش از جلسه' },
            { key: 'notifyAnnouncements', label: 'اطلاعیه‌های رسمی مدیریت و هشدارهای فوری' },
            { key: 'notifyChat', label: 'اعلان پیام‌های مهم کانال‌های داخلی' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between p-3 rounded-xl bg-[#070B12]/70 border border-white/10 cursor-pointer"
            >
              <span className="text-white">{item.label}</span>
              <input
                type="checkbox"
                checked={prefs[item.key as keyof typeof prefs]}
                onChange={(e) =>
                  setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                }
                className="rounded border-white/20 bg-[#070B12] text-[#F4C96B]"
              />
            </label>
          ))}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSavePrefs}
          className="px-5 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 transition"
        >
          {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات اعلان'}
        </button>
      </div>

      <form onSubmit={handleLinkPassword} className="caspian-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F4C96B]" />
            <span>
              {hasPasswordLinked
                ? 'تغییر رمز عبور مستقیم حساب'
                : 'تنظیم رمز عبور برای ورود مستقیم با ایمیل / نام کاربری'}
            </span>
          </h2>
          <span
            className={`text-[11px] font-medium ${
              hasPasswordLinked ? 'text-emerald-400' : 'text-[#9AA4B2]'
            }`}
          >
            {hasPasswordLinked ? 'ورود با رمز عبور فعال است' : 'متصل به حساب Google'}
          </span>
        </div>

        <p className="text-xs text-[#9AA4B2] leading-relaxed">
          {hasPasswordLinked
            ? 'می‌توانید رمز عبور فعلی خود را مستقیماً در اینجا تغییر دهید.'
            : 'پس از فعال بودن گزینه Email/Password در Firebase Console، می‌توانید یک رمز عبور دلخواه برای ورود با نام کاربری یا ایمیل خود ثبت کنید.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">رمز عبور جدید (حداقل ۸ کاراکتر)</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#9AA4B2] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={8}
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-[#070B12] border border-white/10 pr-9 pl-9 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA4B2] hover:text-white"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">تکرار رمز عبور جدید</label>
            <input
              type={showPass ? 'text' : 'password'}
              required
              minLength={8}
              dir="ltr"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#287BFF] text-white font-bold text-xs hover:brightness-110 disabled:opacity-60 transition"
          >
            <KeyRound className="w-4 h-4" />
            <span>
              {savingPassword
                ? 'در حال ثبت...'
                : hasPasswordLinked
                  ? 'بروزرسانی رمز عبور'
                  : 'ثبت رمز عبور برای حساب'}
            </span>
          </button>

          <button
            type="button"
            onClick={handlePasswordReset}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white transition"
          >
            ارسال ایمیل بازیابی رمز
          </button>
        </div>
      </form>
    </div>
  );
};
