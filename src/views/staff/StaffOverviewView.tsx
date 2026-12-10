import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Award, CalendarDays, Clock, Megaphone, PlusCircle, ShieldCheck, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import {
  calculateWeeklyProgress,
  formatJalaliFull,
  formatMinutesToHoursText,
  getTehranTimeNow,
  getTehranTodayGregorian,
  getTehranWeekRange,
  toJalaliDate,
} from '../../utils/tehranDate';
import { ActivityStatusBadge } from '../../components/CaspianUI';

export const StaffOverviewView: React.FC<{
  data: CaspianDataState;
  onNavigate: (page: string) => void;
}> = ({ data, onNavigate }) => {
  const { staffProfile, currentRole, systemSettings } = useAuth();
  const dailyReq = systemSettings?.dailyRequiredMinutes ?? 180;
  const weeklyReq = systemSettings?.weeklyRequiredMinutes ?? 1260;

  const todayGregorian = getTehranTodayGregorian();
  const tehranTime = getTehranTimeNow();
  const weekRange = getTehranWeekRange();
  const currentMonthPrefix = todayGregorian.slice(0, 7);

  const myReports = useMemo(
    () => data.reports.filter((r) => r.userId === staffProfile?.uid),
    [data.reports, staffProfile?.uid],
  );

  const stats = useMemo(() => {
    const isCounted = (s: string) => s === 'APPROVED' || s === 'VERIFIED_BY_FOUNDER';
    const todayApproved = myReports
      .filter((r) => r.dateGregorian === todayGregorian && isCounted(r.status))
      .reduce((sum, r) => sum + r.durationMinutes, 0);

    const weeklyApproved = myReports
      .filter(
        (r) =>
          r.dateGregorian >= weekRange.weekStart &&
          r.dateGregorian <= weekRange.weekEnd &&
          isCounted(r.status),
      )
      .reduce((sum, r) => sum + r.durationMinutes, 0);

    const monthlyApproved = myReports
      .filter((r) => r.dateGregorian.startsWith(currentMonthPrefix) && isCounted(r.status))
      .reduce((sum, r) => sum + r.durationMinutes, 0);

    const founderVerifiedCount = myReports.filter((r) => r.status === 'VERIFIED_BY_FOUNDER').length;
    const pendingCount = myReports.filter(
      (r) => r.status === 'PENDING' || r.status === 'UNDER_REVIEW',
    ).length;

    return {
      todayApproved,
      weeklyApproved,
      monthlyApproved,
      founderVerifiedCount,
      pendingCount,
      weekly: calculateWeeklyProgress(weeklyApproved, weeklyReq),
      dailyPct: Math.min(100, Math.round((todayApproved / Math.max(1, dailyReq)) * 100)),
    };
  }, [myReports, todayGregorian, weekRange, currentMonthPrefix, weeklyReq, dailyReq]);

  const upcomingMeetings = useMemo(
    () =>
      data.meetings
        .filter((m) => m.status === 'SCHEDULED' && m.dateGregorian >= todayGregorian)
        .slice(0, 3),
    [data.meetings, todayGregorian],
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="caspian-surface rounded-2xl p-6 md:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA4B2]">
            <span>{formatJalaliFull(todayGregorian)}</span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono-tabular">
              {todayGregorian} · {tehranTime} IRST
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white">
            سلام، {staffProfile?.firstName} {staffProfile?.lastName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9AA4B2]">
            {staffProfile?.uid && (
              <span className="text-[#F4C96B] font-semibold">Site Founder</span>
            )}
            {staffProfile?.uid && <span aria-hidden="true">·</span>}
            <span>رنک سازمانی: <span className="text-white font-semibold">{currentRole?.nameFa || staffProfile?.rankId}</span></span>
            <span aria-hidden="true">·</span>
            <span>کد پرسنلی: <span className="font-mono-tabular text-white">{staffProfile?.staffCode}</span></span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('my_activity')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 transition whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" />
            <span>ثبت فعالیت جدید</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('activity_history')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white transition whitespace-nowrap"
          >
            <span>تاریخچه فعالیت‌ها</span>
          </button>
        </div>
      </motion.div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            title: 'فعالیت تأییدشده امروز',
            value: formatMinutesToHoursText(stats.todayApproved),
            sub: `حدنصاب روزانه: ${formatMinutesToHoursText(dailyReq)} (${stats.dailyPct}%)`,
            pct: stats.dailyPct,
            icon: Clock,
            accent: stats.dailyPct >= 100 ? 'text-emerald-400' : 'text-[#F4C96B]',
            bar: stats.dailyPct >= 100 ? 'bg-emerald-400' : 'bg-[#F4C96B]',
          },
          {
            title: 'عملکرد هفتگی (تاییدشده)',
            value: `${stats.weekly.approvedHours} ساعت`,
            sub: `موردنیاز: ${stats.weekly.requiredHours} ساعت · کسری: ${stats.weekly.missingHours} ساعت`,
            pct: stats.weekly.percentage,
            icon: TrendingUp,
            accent: stats.weekly.isSufficient ? 'text-emerald-400' : 'text-[#287BFF]',
            bar: stats.weekly.isSufficient ? 'bg-emerald-400' : 'bg-[#287BFF]',
          },
          {
            title: 'مجموع ساعات تاییدشده ماه',
            value: formatMinutesToHoursText(stats.monthlyApproved),
            sub: `کل ساعات تاییدشده پروفایل: ${formatMinutesToHoursText(staffProfile?.totalApprovedMinutes ?? 0)}`,
            icon: ShieldCheck,
            accent: 'text-white',
          },
          {
            title: 'نشان بنیان‌گذار و صف بررسی',
            value: `${stats.founderVerifiedCount} تأیید بنیان‌گذار`,
            sub: `${stats.pendingCount} گزارش در انتظار بررسی مدیریت`,
            icon: Award,
            accent: 'text-[#F4C96B]',
          },
        ].map((card, idx) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.06, duration: 0.35 }}
            className="caspian-surface caspian-card-hover rounded-2xl p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#9AA4B2]">{card.title}</span>
              <card.icon className={`w-4 h-4 ${card.accent}`} />
            </div>
            <div className={`text-xl font-bold tabular-nums ${card.accent}`}>{card.value}</div>
            {card.pct !== undefined && (
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full ${card.bar} transition-all duration-500`}
                  style={{ width: `${card.pct}%` }}
                />
              </div>
            )}
            <div className="text-[11px] text-[#9AA4B2] tabular-nums">{card.sub}</div>
          </motion.div>
        ))}
      </div>

      {/* Split Panel: Recent Activity + Upcoming Meetings & Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 caspian-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">آخرین گزارش‌های فعالیت شما</h2>
            <button
              type="button"
              onClick={() => onNavigate('activity_history')}
              className="text-xs text-[#287BFF] hover:text-[#F4C96B] transition"
            >
              مشاهده همه
            </button>
          </div>
          {myReports.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#9AA4B2] space-y-3">
              <p>هنوز گزارشی ثبت نکرده‌اید. اولین فعالیت روزانه خود را ثبت کنید.</p>
              <button
                type="button"
                onClick={() => onNavigate('my_activity')}
                className="px-4 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
              >
                ثبت اولین گزارش
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[#9AA4B2]">
                    <th className="py-2.5 font-medium">شناسه</th>
                    <th className="py-2.5 font-medium">تاریخ (شمسی / میلادی)</th>
                    <th className="py-2.5 font-medium">ساعت</th>
                    <th className="py-2.5 font-medium">مدت</th>
                    <th className="py-2.5 font-medium">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {myReports.slice(0, 6).map((r) => (
                    <tr key={r.id} className="hover:bg-white/[0.03] transition">
                      <td className="py-3 font-mono-tabular text-[#F4C96B]">{r.reportCode}</td>
                      <td className="py-3 tabular-nums text-white">
                        {r.dateJalali || toJalaliDate(r.dateGregorian)} ·{' '}
                        <span className="text-[#9AA4B2]">{r.dateGregorian}</span>
                      </td>
                      <td className="py-3 font-mono-tabular text-[#9AA4B2]" dir="ltr">
                        {r.startTime} - {r.endTime}
                      </td>
                      <td className="py-3 tabular-nums text-white">
                        {formatMinutesToHoursText(r.durationMinutes)}
                      </td>
                      <td className="py-3">
                        <ActivityStatusBadge status={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="caspian-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#287BFF]" />
                <span>جلسات پیش‌رو</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('meetings')}
                className="text-xs text-[#287BFF] hover:text-[#F4C96B]"
              >
                جزئیات
              </button>
            </div>
            {upcomingMeetings.length === 0 ? (
              <p className="text-xs text-[#9AA4B2] py-4">جلسه برنامه‌ریزی‌شده‌ای ثبت نشده است.</p>
            ) : (
              <div className="space-y-2.5">
                {upcomingMeetings.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-[#070B12]/70 border border-white/10 space-y-1"
                  >
                    <div className="text-xs font-semibold text-white">{m.title}</div>
                    <div className="text-[11px] text-[#9AA4B2] font-mono-tabular">
                      {m.dateJalali || toJalaliDate(m.dateGregorian)} · {m.timeTehran} (تهران) · {m.platform}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="caspian-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#F4C96B]" />
                <span>اطلاعیه‌های اخیر</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('announcements')}
                className="text-xs text-[#287BFF] hover:text-[#F4C96B]"
              >
                آرشیو
              </button>
            </div>
            {data.announcements.length === 0 ? (
              <p className="text-xs text-[#9AA4B2] py-4">اطلاعیه فعالی وجود ندارد.</p>
            ) : (
              <div className="space-y-2.5">
                {data.announcements.slice(0, 3).map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-xl bg-[#070B12]/70 border border-white/10 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">{a.title}</span>
                      <span
                        className={`text-[10px] font-bold ${
                          a.priority === 'URGENT'
                            ? 'text-red-400'
                            : a.priority === 'IMPORTANT'
                              ? 'text-[#F4C96B]'
                              : 'text-[#9AA4B2]'
                        }`}
                      >
                        {a.priority}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9AA4B2] line-clamp-2">{a.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
