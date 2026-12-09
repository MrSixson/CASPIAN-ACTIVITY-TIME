import React, { useEffect, useMemo, useState } from 'react';
import { Bell, BellRing, CheckCheck, Mail, Megaphone, Monitor, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import {
  fetchEmailNotificationStatus,
  markNotificationRead,
  sendTestSelfNotification,
} from '../../services/caspianService';
import type { AnnouncementPriority } from '../../types/caspian';
import {
  getDesktopNotificationPermission,
  requestWindowsNotificationPermission,
  type DesktopPermissionState,
} from '../../utils/desktopNotifications';
import { formatTehranDateTime } from '../../utils/tehranDate';
import { EmptyState } from '../../components/CaspianUI';

export const AnnouncementsView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | AnnouncementPriority>('ALL');

  const items = useMemo(() => {
    const list = data.announcements.filter((a) =>
      priorityFilter === 'ALL' ? true : a.priority === priorityFilter,
    );
    return list;
  }, [data.announcements, priorityFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">اطلاعیه‌های رسمی مدیریت</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            آرشیو دستورات، بخشنامه‌ها و اخبار فوری کادر کاسپین رول‌پلی
          </p>
        </div>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | AnnouncementPriority)}
          className="rounded-xl bg-[#0B1220] border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">همه اولویت‌ها</option>
          <option value="URGENT">فوری (URGENT)</option>
          <option value="IMPORTANT">مهم (IMPORTANT)</option>
          <option value="NORMAL">عادی (NORMAL)</option>
        </select>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="اطلاعیه‌ای ثبت نشده است"
          description="اطلاعیه‌های جدید مدیریت به محض انتشار در این صفحه قرار می‌گیرند."
        />
      ) : (
        <div className="space-y-4">
          {items.map((a) => {
            const dt = formatTehranDateTime(a.createdAt);
            return (
              <article key={a.id} className="caspian-surface rounded-2xl p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Megaphone
                      className={`w-4 h-4 ${
                        a.priority === 'URGENT'
                          ? 'text-red-400'
                          : a.priority === 'IMPORTANT'
                            ? 'text-[#F4C96B]'
                            : 'text-[#287BFF]'
                      }`}
                    />
                    <h2 className="text-base font-bold text-white">{a.title}</h2>
                  </div>
                  <div className="text-xs text-[#9AA4B2] flex items-center gap-2">
                    <span
                      className={`font-bold ${
                        a.priority === 'URGENT'
                          ? 'text-red-400'
                          : a.priority === 'IMPORTANT'
                            ? 'text-[#F4C96B]'
                            : 'text-[#9AA4B2]'
                      }`}
                    >
                      {a.priority}
                    </span>
                    <span>·</span>
                    <span className="font-mono-tabular">{dt.jalali} {dt.time}</span>
                  </div>
                </div>

                <p className="text-sm text-white/90 leading-relaxed whitespace-pre-wrap">
                  {a.description}
                </p>

                <div className="text-xs text-[#9AA4B2] pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <span>منتشرکننده: {a.authorName} · مخاطب: {a.targetAudience}</span>
                  {a.attachmentUrl && (
                    <a
                      href={a.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#287BFF] hover:text-[#F4C96B]"
                    >
                      مشاهده پیوست ({a.attachmentName || 'لینک'})
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const NotificationsView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, privateInfo } = useAuth();
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [desktopPerm, setDesktopPerm] = useState<DesktopPermissionState>(() =>
    getDesktopNotificationPermission(),
  );
  const [emailStatus, setEmailStatus] = useState<{
    configured: boolean;
    provider: 'smtp' | 'resend' | 'none';
  } | null>(null);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    void fetchEmailNotificationStatus().then(setEmailStatus);
  }, []);

  const items = useMemo(
    () =>
      data.notifications.filter((n) =>
        categoryFilter === 'ALL' ? true : n.category === categoryFilter,
      ),
    [data.notifications, categoryFilter],
  );

  const unreadCount = data.notifications.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    const unread = data.notifications.filter((n) => !n.isRead);
    await Promise.all(unread.map((n) => markNotificationRead(n.id)));
  };

  const handleEnableWindows = async () => {
    const res = await requestWindowsNotificationPermission();
    setDesktopPerm(res);
    if (res === 'granted') {
      setFeedback('اعلان‌های دسکتاپ ویندوز با موفقیت فعال شدند.');
    } else if (res === 'denied') {
      setFeedback('دسترسی اعلان در مرورگر مسدود شده است. از آیکون قفل کنار آدرس سایت، Notifications را روی Allow قرار دهید.');
    }
  };

  const handleTestChannels = async () => {
    if (!staffProfile) return;
    setTesting(true);
    setFeedback(null);
    try {
      if (desktopPerm === 'default') {
        const res = await requestWindowsNotificationPermission();
        setDesktopPerm(res);
      }
      const outcome = await sendTestSelfNotification(staffProfile);
      if (outcome.emailSent) {
        setFeedback('اعلان آزمایشی در سامانه، دسکتاپ ویندوز و ایمیل شما با موفقیت ارسال شد.');
      } else if (!outcome.emailConfigured) {
        setFeedback(
          'اعلان آزمایشی در سامانه و ویندوز ثبت شد. برای ارسال ایمیل واقعی، تنظیمات SMTP یا RESEND_API_KEY باید در Secrets سرور وارد شود.',
        );
      } else {
        setFeedback(
          `اعلان آزمایشی در سامانه و ویندوز ثبت شد اما ایمیل ارسال نشد${outcome.lastError ? `: ${outcome.lastError}` : ' (تنظیمات ارسال ایمیل را بررسی کنید).'}`
        );
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">مرکز اعلان‌ها</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            {unreadCount} اعلان خوانده‌نشده در تاریخچه حساب شما
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl bg-[#0B1220] border border-white/10 px-3 py-2 text-xs text-white"
          >
            <option value="ALL">همه دسته‌ها</option>
            <option value="activity">فعالیت و هشدارها</option>
            <option value="ticket">تیکت‌ها و رنک</option>
            <option value="meeting">جلسات</option>
            <option value="announcement">اطلاعیه‌ها</option>
            <option value="account">وضعیت حساب</option>
          </select>

          <button
            type="button"
            disabled={testing}
            onClick={handleTestChannels}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#287BFF]/20 hover:bg-[#287BFF]/30 border border-[#287BFF]/40 text-white font-semibold text-xs transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testing ? 'در حال ارسال...' : 'تست اعلان ویندوز و ایمیل'}</span>
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
            >
              <CheckCheck className="w-4 h-4" />
              <span>خواندن همه</span>
            </button>
          )}
        </div>
      </div>

      {/* Windows Desktop + Email Delivery Status Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="caspian-surface rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-[#287BFF]/15 text-[#287BFF] shrink-0">
              <Monitor className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">اعلان دسکتاپ ویندوز (Windows Toast)</div>
              <div className="text-[11px] text-[#9AA4B2] mt-0.5">
                {desktopPerm === 'granted'
                  ? 'فعال — اعلان‌های جدید مستقیم روی ویندوز نمایش داده می‌شوند.'
                  : desktopPerm === 'denied'
                    ? 'مسدود شده در مرورگر (نیاز به Allow در تنظیمات سایت).'
                    : desktopPerm === 'unsupported'
                      ? 'مرورگر فعلی از اعلان دسکتاپ پشتیبانی نمی‌کند.'
                      : 'هنوز فعال نشده — برای نمایش روی ویندوز اجازه بدهید.'}
              </div>
            </div>
          </div>
          {desktopPerm === 'default' && (
            <button
              type="button"
              onClick={handleEnableWindows}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>فعال‌سازی</span>
            </button>
          )}
        </div>

        <div className="caspian-surface rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-[#F4C96B]/15 text-[#F4C96B] shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">ارسال خودکار به ایمیل</div>
              <div className="text-[11px] text-[#9AA4B2] mt-0.5 truncate" title={privateInfo?.email || ''}>
                {privateInfo?.notifyEmail === false
                  ? 'ارسال ایمیل در تنظیمات حساب شما غیرفعال است.'
                  : emailStatus?.configured
                    ? `متصل (${emailStatus.provider.toUpperCase()}) · گیرنده: ${privateInfo?.email || 'ثبت‌شده'}`
                    : `آماده ارسال به ${privateInfo?.email || 'ایمیل حساب'} (در انتظار تنظیم SMTP / Resend در Secrets سرور)`}
              </div>
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#287BFF]/10 border border-[#287BFF]/30 text-xs text-white">
          {feedback}
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          title="اعلانی وجود ندارد"
          description="تمامی هشدارهای فعالیت، وضعیت تأیید گزارش‌ها، تیکت‌ها و دعوت‌نامه‌های جلسه در این بخش ثبت می‌شوند."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => {
            const dt = formatTehranDateTime(n.createdAt);
            return (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.isRead) markNotificationRead(n.id);
                }}
                className={`caspian-surface rounded-2xl p-4 flex items-start justify-between gap-4 cursor-pointer transition ${
                  n.isRead ? 'opacity-70' : 'border-[#F4C96B]/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-xl ${
                      n.isRead ? 'bg-white/5 text-[#9AA4B2]' : 'bg-[#F4C96B]/15 text-[#F4C96B]'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-white">{n.title}</div>
                    <p className="text-xs text-[#9AA4B2] leading-relaxed">{n.message}</p>
                  </div>
                </div>
                <div className="text-[11px] font-mono-tabular text-[#9AA4B2] shrink-0">
                  {dt.jalali} · {dt.time}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
